package com.expense.management.service;

import com.expense.management.dto.ExpenseResponse;
import com.expense.management.dto.FriendBalanceDto;
import com.expense.management.dto.PairwiseExpenseItemDto;
import com.expense.management.dto.SettlementRequest;
import com.expense.management.dto.SettlementResponse;
import com.expense.management.dto.SettlementSummaryResponse;
import com.expense.management.dto.UserSummaryDto;
import com.expense.management.exception.ForbiddenException;
import com.expense.management.exception.InsufficientBalanceException;
import com.expense.management.model.AppUser;
import com.expense.management.model.BankAccount;
import com.expense.management.model.Expense;
import com.expense.management.model.ExpenseShare;
import com.expense.management.model.Settlement;
import com.expense.management.repository.AppUserRepository;
import com.expense.management.repository.BankAccountRepository;
import com.expense.management.repository.ExpenseRepository;
import com.expense.management.repository.ExpenseShareRepository;
import com.expense.management.repository.SettlementRepository;
import jakarta.transaction.Transactional;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
public class SettlementService {
    @Autowired
    private SettlementRepository settlementRepository;

    @Autowired
    private AppUserRepository userRepository;

    @Autowired
    private ExpenseRepository expenseRepository;

    @Autowired
    private ExpenseShareRepository shareRepository;

    @Autowired
    private BankAccountRepository bankAccountRepository;

    @Autowired
    private UserService userService;

    private String formatRupees(BigDecimal amount) {
        return amount.setScale(2, RoundingMode.HALF_UP).toPlainString() + "₹";
    }

    private BigDecimal scale2(BigDecimal val) {
        return (val != null ? val : BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
    }

    private SettlementResponse toResponse(Settlement s, Long viewerId) {
        ExpenseResponse.BankAccountSummaryDto bankDto = null;
        if (s.getBankAccount() != null && s.getBankAccount().getUser().getId().equals(viewerId)) {
            bankDto = new ExpenseResponse.BankAccountSummaryDto(
                    s.getBankAccount().getId(),
                    s.getBankAccount().getName(),
                    scale2(s.getBankAccount().getBalance())
            );
        }
        return new SettlementResponse(
                s.getId(),
                UserSummaryDto.fromEntity(s.getPaidBy()),
                UserSummaryDto.fromEntity(s.getPaidTo()),
                scale2(s.getAmount()),
                s.getDate(),
                bankDto,
                s.getNote()
        );
    }

    private BigDecimal computePairwiseNetBalance(Long userAId, Long userBId) {
        BigDecimal balance = BigDecimal.ZERO;

        List<Expense> paidByA = expenseRepository.findByPaidById(userAId);
        for (Expense e : paidByA) {
            if (e.getType() != Expense.ExpenseType.GROUP || e.getShares() == null) continue;
            for (ExpenseShare share : e.getShares()) {
                if (share.getUser().getId().equals(userBId)) {
                    balance = balance.add(share.getAmountOwed());
                }
            }
        }

        List<ExpenseShare> sharesForA = shareRepository.findByUserId(userAId);
        for (ExpenseShare share : sharesForA) {
            Expense e = share.getExpense();
            if (e.getType() == Expense.ExpenseType.GROUP && e.getPaidBy().getId().equals(userBId)) {
                balance = balance.subtract(share.getAmountOwed());
            }
        }

        List<Settlement> settlements = settlementRepository.findByPaidByIdOrPaidToId(userAId, userAId);
        for (Settlement s : settlements) {
            Long payer = s.getPaidBy().getId();
            Long payee = s.getPaidTo().getId();
            if (payer.equals(userBId) && payee.equals(userAId)) {
                balance = balance.subtract(s.getAmount());
            } else if (payer.equals(userAId) && payee.equals(userBId)) {
                balance = balance.add(s.getAmount());
            }
        }

        return scale2(balance);
    }

    @Transactional
    public SettlementResponse createSettlement(AppUser currentUser, SettlementRequest request) {
        if (request.getPaidById() == null || request.getPaidToId() == null) {
            throw new IllegalArgumentException("Both payer and recipient are required.");
        }
        if (request.getPaidById().equals(request.getPaidToId())) {
            throw new IllegalArgumentException("Payer and recipient cannot be the same person.");
        }
        if (!currentUser.getId().equals(request.getPaidById())
                && !currentUser.getId().equals(request.getPaidToId())) {
            throw new ForbiddenException("You can only record settlements involving yourself.");
        }
        if (request.getAmount() == null || request.getAmount().compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("Settlement amount must be greater than 0₹.");
        }
        if (request.getDate() == null) {
            throw new IllegalArgumentException("Settlement date is required.");
        }

        BigDecimal amount = scale2(request.getAmount());
        AppUser paidBy = userRepository.findById(request.getPaidById())
                .orElseThrow(() -> new IllegalArgumentException("Payer user not found."));
        AppUser paidTo = userRepository.findById(request.getPaidToId())
                .orElseThrow(() -> new IllegalArgumentException("Recipient user not found."));

        BigDecimal pendingFromPayer = computePairwiseNetBalance(paidTo.getId(), paidBy.getId());
        if (pendingFromPayer.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException(
                    paidBy.getName() + " does not currently owe anything to " + paidTo.getName() + "."
            );
        }
        if (amount.compareTo(pendingFromPayer) > 0) {
            throw new IllegalArgumentException(
                    "Settlement amount (" + formatRupees(amount) + ") exceeds the pending balance of " +
                    formatRupees(pendingFromPayer) + " between " + paidBy.getName() + " and " + paidTo.getName() + "."
            );
        }

        Settlement settlement = new Settlement();
        settlement.setPaidBy(paidBy);
        settlement.setPaidTo(paidTo);
        settlement.setAmount(amount);
        settlement.setDate(request.getDate());
        settlement.setNote(request.getNote() != null && !request.getNote().trim().isEmpty()
                ? request.getNote().trim()
                : null);

        if (request.getBankAccountId() != null) {
            BankAccount account = bankAccountRepository.findById(request.getBankAccountId())
                    .orElseThrow(() -> new IllegalArgumentException("Selected bank account not found."));
            Long ownerId = account.getUser().getId();
            if (!ownerId.equals(currentUser.getId())) {
                throw new ForbiddenException("You can only link your own bank account.");
            }
            BigDecimal currentBalance = scale2(account.getBalance());

            if (ownerId.equals(paidBy.getId())) {
                if (amount.compareTo(currentBalance) > 0) {
                    BigDecimal shortBy = amount.subtract(currentBalance);
                    throw new InsufficientBalanceException(
                            "Insufficient balance in " + account.getName() +
                            ". Available: " + formatRupees(currentBalance) +
                            ", Settlement: " + formatRupees(amount) +
                            " (short by " + formatRupees(shortBy) + ")."
                    );
                }
                account.setBalance(scale2(currentBalance.subtract(amount)));
                settlement.setBankAccount(bankAccountRepository.save(account));
            } else if (ownerId.equals(paidTo.getId())) {
                account.setBalance(scale2(currentBalance.add(amount)));
                settlement.setBankAccount(bankAccountRepository.save(account));
            }
        }

        return toResponse(settlementRepository.save(settlement), currentUser.getId());
    }

    @Transactional
    public void deleteSettlement(AppUser currentUser, Long id) {
        Settlement settlement = settlementRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Settlement not found."));

        if (!currentUser.getId().equals(settlement.getPaidBy().getId())
                && !currentUser.getId().equals(settlement.getPaidTo().getId())) {
            throw new ForbiddenException("You can only undo settlements involving yourself.");
        }

        BankAccount account = settlement.getBankAccount();
        if (account != null) {
            BigDecimal currentBalance = scale2(account.getBalance());
            BigDecimal amount = scale2(settlement.getAmount());
            Long ownerId = account.getUser().getId();

            if (ownerId.equals(settlement.getPaidBy().getId())) {
                account.setBalance(scale2(currentBalance.add(amount)));
                bankAccountRepository.save(account);
            } else if (ownerId.equals(settlement.getPaidTo().getId())) {
                if (amount.compareTo(currentBalance) > 0) {
                    throw new InsufficientBalanceException(
                            "Cannot undo settlement: " + account.getName() +
                            " only has " + formatRupees(currentBalance) +
                            ", which is less than the received settlement of " + formatRupees(amount) + "."
                    );
                }
                account.setBalance(scale2(currentBalance.subtract(amount)));
                bankAccountRepository.save(account);
            }
        }

        settlementRepository.delete(settlement);
    }

    public List<SettlementResponse> getSettlements(Long userId) {
        List<Settlement> list = settlementRepository.findByPaidByIdOrPaidToIdOrderByDateDescIdDesc(userId, userId);
        List<SettlementResponse> result = new ArrayList<>(list.size());
        for (Settlement s : list) {
            result.add(toResponse(s, userId));
        }
        return result;
    }

    public SettlementSummaryResponse getSettlementSummary(Long userId) {
        AppUser currentUser = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User not found."));

        List<Expense> paidExpenses = expenseRepository.findByPaidById(userId);
        List<ExpenseShare> myShares = shareRepository.findByUserId(userId);
        List<Settlement> settlements = settlementRepository.findByPaidByIdOrPaidToIdOrderByDateDescIdDesc(userId, userId);

        Map<Long, BigDecimal> owedToMeMap = new HashMap<>();
        Map<Long, BigDecimal> iOweMap = new HashMap<>();
        Map<Long, BigDecimal> settledToMeMap = new HashMap<>();
        Map<Long, BigDecimal> settledByMeMap = new HashMap<>();
        Set<Long> relevantFriendIds = new HashSet<>();

        // Include all friends in the user's own friends list
        for (UserSummaryDto f : userService.getFriendsForUser(currentUser)) {
            relevantFriendIds.add(f.getId());
        }

        for (Expense e : paidExpenses) {
            if (e.getType() != Expense.ExpenseType.GROUP || e.getShares() == null) continue;
            for (ExpenseShare share : e.getShares()) {
                Long friendId = share.getUser().getId();
                if (!friendId.equals(userId)) {
                    owedToMeMap.merge(friendId, share.getAmountOwed(), BigDecimal::add);
                    relevantFriendIds.add(friendId);
                }
            }
        }

        for (ExpenseShare share : myShares) {
            Expense e = share.getExpense();
            if (e.getType() == Expense.ExpenseType.GROUP && !e.getPaidBy().getId().equals(userId)) {
                Long friendId = e.getPaidBy().getId();
                iOweMap.merge(friendId, share.getAmountOwed(), BigDecimal::add);
                relevantFriendIds.add(friendId);
            }
        }

        BigDecimal totalSettledAmount = BigDecimal.ZERO;
        for (Settlement s : settlements) {
            totalSettledAmount = totalSettledAmount.add(s.getAmount());
            Long payer = s.getPaidBy().getId();
            Long payee = s.getPaidTo().getId();
            if (payee.equals(userId) && !payer.equals(userId)) {
                settledToMeMap.merge(payer, s.getAmount(), BigDecimal::add);
                relevantFriendIds.add(payer);
            } else if (payer.equals(userId) && !payee.equals(userId)) {
                settledByMeMap.merge(payee, s.getAmount(), BigDecimal::add);
                relevantFriendIds.add(payee);
            }
        }

        List<FriendBalanceDto> balances = new ArrayList<>();
        BigDecimal totalToReceive = BigDecimal.ZERO;
        BigDecimal totalToPay = BigDecimal.ZERO;

        List<AppUser> relevantUsers = relevantFriendIds.isEmpty()
                ? List.of()
                : userRepository.findAllById(relevantFriendIds);

        for (AppUser u : relevantUsers) {
            if (u.getId().equals(userId)) continue;
            BigDecimal owedToMe = scale2(owedToMeMap.get(u.getId()));
            BigDecimal iOwe = scale2(iOweMap.get(u.getId()));
            BigDecimal settledToMe = scale2(settledToMeMap.get(u.getId()));
            BigDecimal settledByMe = scale2(settledByMeMap.get(u.getId()));

            BigDecimal net = scale2(owedToMe.subtract(iOwe).add(settledByMe).subtract(settledToMe));
            String status;
            if (net.compareTo(BigDecimal.ZERO) > 0) {
                status = "THEY_OWE_ME";
                totalToReceive = totalToReceive.add(net);
            } else if (net.compareTo(BigDecimal.ZERO) < 0) {
                status = "I_OWE_THEM";
                totalToPay = totalToPay.add(net.abs());
            } else {
                status = "SETTLED";
            }

            balances.add(new FriendBalanceDto(
                    u.getId(),
                    u.getName(),
                    u.getEmail(),
                    owedToMe,
                    iOwe,
                    settledToMe,
                    settledByMe,
                    net,
                    status
            ));
        }

        balances.sort(Comparator
                .comparing((FriendBalanceDto b) -> b.getStatus().equals("SETTLED") ? 1 : 0)
                .thenComparing((FriendBalanceDto b) -> b.getNetBalance().abs(), Comparator.reverseOrder())
                .thenComparing(FriendBalanceDto::getFriendName, String.CASE_INSENSITIVE_ORDER));

        return new SettlementSummaryResponse(
                scale2(totalToReceive),
                scale2(totalToPay),
                scale2(totalToReceive.subtract(totalToPay)),
                settlements.size(),
                scale2(totalSettledAmount),
                balances
        );
    }

    public List<PairwiseExpenseItemDto> getPairwiseBreakdown(Long userId, Long friendId) {
        List<PairwiseExpenseItemDto> items = new ArrayList<>();

        List<Expense> paidByMe = expenseRepository.findByPaidById(userId);
        for (Expense e : paidByMe) {
            if (e.getType() != Expense.ExpenseType.GROUP || e.getShares() == null) continue;
            BigDecimal friendShare = BigDecimal.ZERO;
            for (ExpenseShare share : e.getShares()) {
                if (share.getUser().getId().equals(friendId)) {
                    friendShare = friendShare.add(share.getAmountOwed());
                }
            }
            if (friendShare.compareTo(BigDecimal.ZERO) > 0) {
                items.add(new PairwiseExpenseItemDto(
                        e.getId(),
                        e.getDescription(),
                        e.getCategory(),
                        e.getDate(),
                        scale2(e.getAmount()),
                        e.getPaidBy().getId(),
                        e.getPaidBy().getName(),
                        scale2(friendShare)
                ));
            }
        }

        List<ExpenseShare> sharesForMe = shareRepository.findByUserId(userId);
        for (ExpenseShare share : sharesForMe) {
            Expense e = share.getExpense();
            if (e.getType() == Expense.ExpenseType.GROUP && e.getPaidBy().getId().equals(friendId)) {
                items.add(new PairwiseExpenseItemDto(
                        e.getId(),
                        e.getDescription(),
                        e.getCategory(),
                        e.getDate(),
                        scale2(e.getAmount()),
                        e.getPaidBy().getId(),
                        e.getPaidBy().getName(),
                        scale2(share.getAmountOwed().negate())
                ));
            }
        }

        items.sort(Comparator
                .comparing(PairwiseExpenseItemDto::getDate, Comparator.reverseOrder())
                .thenComparing(PairwiseExpenseItemDto::getExpenseId, Comparator.reverseOrder()));

        return items;
    }
}
