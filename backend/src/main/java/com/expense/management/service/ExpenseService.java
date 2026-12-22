package com.expense.management.service;

import com.expense.management.dto.ExpensePageResponse;
import com.expense.management.dto.ExpenseRequest;
import com.expense.management.dto.ExpenseResponse;
import com.expense.management.dto.UserSummaryDto;
import com.expense.management.exception.ForbiddenException;
import com.expense.management.exception.InsufficientBalanceException;
import com.expense.management.model.AppUser;
import com.expense.management.model.BankAccount;
import com.expense.management.model.Expense;
import com.expense.management.model.ExpenseItem;
import com.expense.management.model.ExpenseShare;
import com.expense.management.repository.AppUserRepository;
import com.expense.management.repository.BankAccountRepository;
import com.expense.management.repository.ExpenseRepository;
import jakarta.transaction.Transactional;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Service
public class ExpenseService {
    @Autowired
    private ExpenseRepository expenseRepository;

    @Autowired
    private AppUserRepository userRepository;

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

    private BigDecimal requirePositiveAmount(BigDecimal amount) {
        if (amount == null || amount.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("Expense amount must be greater than 0₹.");
        }
        return scale2(amount);
    }

    private boolean isOwner(Expense expense, Long userId) {
        if (expense == null || userId == null) return false;
        Long paidById = expense.getPaidBy() != null ? expense.getPaidBy().getId() : null;
        Long createdById = expense.getCreatedBy() != null ? expense.getCreatedBy().getId() : paidById;
        return userId.equals(paidById) || userId.equals(createdById);
    }

    private boolean isInvolved(Expense expense, Long userId) {
        if (isOwner(expense, userId)) return true;
        if (expense.getShares() != null) {
            for (ExpenseShare s : expense.getShares()) {
                if (s.getUser() != null && userId.equals(s.getUser().getId())) {
                    return true;
                }
            }
        }
        if (expense.getItems() != null) {
            for (ExpenseItem item : expense.getItems()) {
                if (item.getBeneficiaries() != null) {
                    for (AppUser b : item.getBeneficiaries()) {
                        if (userId.equals(b.getId())) {
                            return true;
                        }
                    }
                }
            }
        }
        return false;
    }

    public ExpenseResponse toResponse(Expense expense, Long viewerId) {
        boolean owner = isOwner(expense, viewerId);

        AppUser createdByEntity = expense.getCreatedBy() != null ? expense.getCreatedBy() : expense.getPaidBy();

        List<ExpenseResponse.ExpenseItemDto> itemDtos = new ArrayList<>();
        if (expense.getItems() != null) {
            for (ExpenseItem item : expense.getItems()) {
                List<UserSummaryDto> beneficiaries = new ArrayList<>();
                if (item.getBeneficiaries() != null) {
                    for (AppUser b : item.getBeneficiaries()) {
                        beneficiaries.add(UserSummaryDto.fromEntity(b));
                    }
                }
                itemDtos.add(new ExpenseResponse.ExpenseItemDto(
                        item.getId(),
                        item.getName(),
                        scale2(item.getQuantity()),
                        scale2(item.getUnitPrice()),
                        scale2(item.getTotalPrice()),
                        beneficiaries
                ));
            }
        }

        List<ExpenseResponse.ExpenseShareDto> shareDtos = new ArrayList<>();
        if (expense.getShares() != null) {
            for (ExpenseShare s : expense.getShares()) {
                shareDtos.add(new ExpenseResponse.ExpenseShareDto(
                        s.getId(),
                        UserSummaryDto.fromEntity(s.getUser()),
                        scale2(s.getAmountOwed())
                ));
            }
        }

        // Strict server-side privacy filtering:
        // Only the payer or creator receives bankAccount and privateNote.
        ExpenseResponse.BankAccountSummaryDto bankDto = null;
        String privateNote = null;
        if (owner) {
            if (expense.getBankAccount() != null) {
                BankAccount ba = expense.getBankAccount();
                bankDto = new ExpenseResponse.BankAccountSummaryDto(
                        ba.getId(),
                        ba.getName(),
                        scale2(ba.getBalance())
                );
            }
            privateNote = expense.getPrivateNote();
        }

        return new ExpenseResponse(
                expense.getId(),
                expense.getDescription(),
                scale2(expense.getAmount()),
                expense.getDate(),
                expense.getCategory(),
                UserSummaryDto.fromEntity(expense.getPaidBy()),
                UserSummaryDto.fromEntity(createdByEntity),
                expense.getType().name(),
                itemDtos,
                shareDtos,
                bankDto,
                privateNote,
                owner,
                owner,
                owner
        );
    }

    private BankAccount deductFromAccount(BankAccount account, BigDecimal amount) {
        BigDecimal currentBalance = scale2(account.getBalance());
        if (amount.compareTo(currentBalance) > 0) {
            BigDecimal shortBy = amount.subtract(currentBalance);
            throw new InsufficientBalanceException(
                    "Insufficient balance in " + account.getName() +
                    ". Available: " + formatRupees(currentBalance) +
                    ", Expense: " + formatRupees(amount) +
                    " (short by " + formatRupees(shortBy) + ")."
            );
        }
        account.setBalance(scale2(currentBalance.subtract(amount)));
        return bankAccountRepository.save(account);
    }

    private void refundToAccount(BankAccount account, BigDecimal amount) {
        if (account == null || amount == null) return;
        BigDecimal currentBalance = scale2(account.getBalance());
        account.setBalance(scale2(currentBalance.add(amount)));
        bankAccountRepository.save(account);
    }

    private List<ExpenseItem> buildItems(Expense expense, List<ExpenseRequest.ItemRequest> itemReqs, Set<AppUser> participants) {
        List<ExpenseItem> items = new ArrayList<>();
        if (itemReqs == null) return items;

        for (ExpenseRequest.ItemRequest req : itemReqs) {
            String itemName = req.getName() != null ? req.getName().trim() : "";
            if (itemName.isEmpty()) continue;

            BigDecimal qty = req.getQuantity() != null && req.getQuantity().compareTo(BigDecimal.ZERO) > 0
                    ? scale2(req.getQuantity())
                    : BigDecimal.ONE.setScale(2, RoundingMode.HALF_UP);

            BigDecimal unitPrice;
            BigDecimal totalPrice;
            if (req.getUnitPrice() != null && req.getUnitPrice().compareTo(BigDecimal.ZERO) >= 0) {
                unitPrice = scale2(req.getUnitPrice());
                totalPrice = req.getTotalPrice() != null && req.getTotalPrice().compareTo(BigDecimal.ZERO) > 0
                        ? scale2(req.getTotalPrice())
                        : scale2(qty.multiply(unitPrice));
            } else {
                totalPrice = scale2(req.getTotalPrice());
                unitPrice = qty.compareTo(BigDecimal.ZERO) > 0
                        ? totalPrice.divide(qty, 2, RoundingMode.HALF_UP)
                        : totalPrice;
            }

            List<AppUser> beneficiaries = new ArrayList<>();
            if (req.getBeneficiaryIds() != null) {
                Set<Long> seen = new HashSet<>();
                for (Long uid : req.getBeneficiaryIds()) {
                    if (uid == null || !seen.add(uid)) continue;
                    AppUser u = userRepository.findById(uid)
                            .orElseThrow(() -> new IllegalArgumentException("Beneficiary user not found: " + uid));
                    beneficiaries.add(u);
                    participants.add(u);
                }
            }

            ExpenseItem item = new ExpenseItem();
            item.setExpense(expense);
            item.setName(itemName);
            item.setQuantity(qty);
            item.setUnitPrice(unitPrice);
            item.setTotalPrice(totalPrice);
            item.setBeneficiaries(beneficiaries);
            items.add(item);
        }
        return items;
    }

    private String sanitizePrivateNote(String note) {
        if (note == null) return null;
        String trimmed = note.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private void autoLinkParticipants(AppUser creator, AppUser paidBy, Set<AppUser> participants) {
        participants.add(paidBy);
        for (AppUser p : participants) {
            userService.ensureConnection(creator, p);
            userService.ensureConnection(p, creator);
            userService.ensureConnection(paidBy, p);
            userService.ensureConnection(p, paidBy);
        }
    }

    @Transactional
    public ExpenseResponse createExpense(AppUser currentUser, ExpenseRequest request) {
        BigDecimal amount = requirePositiveAmount(request.getAmount());
        AppUser paidBy = userRepository.findById(request.getPaidById())
                .orElseThrow(() -> new IllegalArgumentException("Selected payer not found."));

        Expense expense = new Expense();
        expense.setDescription(request.getDescription());
        expense.setAmount(amount);
        expense.setDate(request.getDate());
        expense.setCategory(request.getCategory());
        expense.setPaidBy(paidBy);
        expense.setCreatedBy(currentUser);
        expense.setType(Expense.ExpenseType.valueOf(request.getType()));
        expense.setPrivateNote(sanitizePrivateNote(request.getPrivateNote()));

        if (request.getBankAccountId() != null) {
            if (!paidBy.getId().equals(currentUser.getId())) {
                throw new ForbiddenException("You can only link your own bank account when you paid for the expense.");
            }
            BankAccount bankAccount = bankAccountRepository.findById(request.getBankAccountId())
                    .orElseThrow(() -> new IllegalArgumentException("Selected bank account not found."));
            if (!bankAccount.getUser().getId().equals(currentUser.getId())) {
                throw new ForbiddenException("You do not have permission to use this bank account.");
            }
            bankAccount = deductFromAccount(bankAccount, amount);
            expense.setBankAccount(bankAccount);
        }

        Set<AppUser> participants = new HashSet<>();

        List<ExpenseShare> shares = new ArrayList<>();
        if (request.getShares() != null) {
            for (ExpenseRequest.ShareRequest shareReq : request.getShares()) {
                AppUser user = userRepository.findById(shareReq.getUserId())
                        .orElseThrow(() -> new IllegalArgumentException("Participant user not found."));
                ExpenseShare share = new ExpenseShare();
                share.setExpense(expense);
                share.setUser(user);
                share.setAmountOwed(scale2(shareReq.getAmountOwed()));
                shares.add(share);
                participants.add(user);
            }
        }
        expense.setShares(shares);

        List<ExpenseItem> items = buildItems(expense, request.getItems(), participants);
        expense.setItems(items);

        Expense saved = expenseRepository.save(expense);
        if (saved.getType() == Expense.ExpenseType.GROUP) {
            autoLinkParticipants(currentUser, paidBy, participants);
        }

        return toResponse(saved, currentUser.getId());
    }

    @Transactional
    public ExpenseResponse updateExpense(AppUser currentUser, Long id, ExpenseRequest request) {
        Expense expense = expenseRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Expense not found."));

        if (!isOwner(expense, currentUser.getId())) {
            throw new ForbiddenException("Only the person who paid or created this expense can edit it.");
        }

        BigDecimal newAmount = requirePositiveAmount(request.getAmount());
        AppUser paidBy = userRepository.findById(request.getPaidById())
                .orElseThrow(() -> new IllegalArgumentException("Selected payer not found."));

        BankAccount oldAccount = expense.getBankAccount();
        BigDecimal oldAmount = scale2(expense.getAmount());
        Long newAccountId = request.getBankAccountId();

        // Only allow attaching a new/different bank account if it belongs to the current user & payer
        if (newAccountId != null && (oldAccount == null || !oldAccount.getId().equals(newAccountId))) {
            if (!paidBy.getId().equals(currentUser.getId())) {
                throw new ForbiddenException("You can only link your own bank account when you are the payer.");
            }
        }

        // Adjust bank account balances atomically and reject if funds are insufficient
        if (oldAccount != null && newAccountId != null && oldAccount.getId().equals(newAccountId)) {
            BigDecimal currentBalance = scale2(oldAccount.getBalance());
            BigDecimal availableForEdit = currentBalance.add(oldAmount);
            if (newAmount.compareTo(availableForEdit) > 0) {
                BigDecimal shortBy = newAmount.subtract(availableForEdit);
                throw new InsufficientBalanceException(
                        "Insufficient balance in " + oldAccount.getName() +
                        ". Available for this expense: " + formatRupees(availableForEdit) +
                        ", Updated expense: " + formatRupees(newAmount) +
                        " (short by " + formatRupees(shortBy) + ")."
                );
            }
            oldAccount.setBalance(scale2(availableForEdit.subtract(newAmount)));
            expense.setBankAccount(bankAccountRepository.save(oldAccount));
        } else {
            BankAccount newAccount = null;
            if (newAccountId != null) {
                newAccount = bankAccountRepository.findById(newAccountId)
                        .orElseThrow(() -> new IllegalArgumentException("Selected bank account not found."));
                if (!newAccount.getUser().getId().equals(currentUser.getId())) {
                    throw new ForbiddenException("You do not have permission to use this bank account.");
                }
                BigDecimal newBalance = scale2(newAccount.getBalance());
                if (newAmount.compareTo(newBalance) > 0) {
                    BigDecimal shortBy = newAmount.subtract(newBalance);
                    throw new InsufficientBalanceException(
                            "Insufficient balance in " + newAccount.getName() +
                            ". Available: " + formatRupees(newBalance) +
                            ", Expense: " + formatRupees(newAmount) +
                            " (short by " + formatRupees(shortBy) + ")."
                    );
                }
            }

            if (oldAccount != null) {
                refundToAccount(oldAccount, oldAmount);
            }

            if (newAccount != null) {
                newAccount = deductFromAccount(newAccount, newAmount);
                expense.setBankAccount(newAccount);
            } else {
                expense.setBankAccount(null);
            }
        }

        expense.setDescription(request.getDescription());
        expense.setAmount(newAmount);
        expense.setDate(request.getDate());
        expense.setCategory(request.getCategory());
        expense.setPaidBy(paidBy);
        expense.setType(Expense.ExpenseType.valueOf(request.getType()));
        if (expense.getCreatedBy() == null) {
            expense.setCreatedBy(currentUser);
        }
        if (request.getPrivateNote() != null) {
            expense.setPrivateNote(sanitizePrivateNote(request.getPrivateNote()));
        }

        Set<AppUser> participants = new HashSet<>();

        if (request.getShares() != null) {
            expense.getShares().clear();
            for (ExpenseRequest.ShareRequest shareReq : request.getShares()) {
                AppUser user = userRepository.findById(shareReq.getUserId())
                        .orElseThrow(() -> new IllegalArgumentException("Participant user not found."));
                ExpenseShare share = new ExpenseShare();
                share.setExpense(expense);
                share.setUser(user);
                share.setAmountOwed(scale2(shareReq.getAmountOwed()));
                expense.getShares().add(share);
                participants.add(user);
            }
        }

        if (request.getItems() != null) {
            expense.getItems().clear();
            expense.getItems().addAll(buildItems(expense, request.getItems(), participants));
        }

        Expense saved = expenseRepository.save(expense);
        if (saved.getType() == Expense.ExpenseType.GROUP) {
            autoLinkParticipants(currentUser, paidBy, participants);
        }

        return toResponse(saved, currentUser.getId());
    }

    @Transactional
    public void deleteExpense(AppUser currentUser, Long id) {
        Expense expense = expenseRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Expense not found."));

        if (!isOwner(expense, currentUser.getId())) {
            throw new ForbiddenException("Only the person who paid or created this expense can delete it.");
        }

        if (expense.getBankAccount() != null) {
            refundToAccount(expense.getBankAccount(), expense.getAmount());
        }
        expenseRepository.delete(expense);
    }

    public ExpenseResponse getExpenseById(AppUser currentUser, Long id) {
        Expense expense = expenseRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Expense not found."));
        if (!isInvolved(expense, currentUser.getId())) {
            throw new ForbiddenException("You do not have permission to view this expense.");
        }
        return toResponse(expense, currentUser.getId());
    }

    public List<ExpenseResponse> getInvolvedExpenses(AppUser currentUser) {
        List<Expense> expenses = expenseRepository.findInvolvedByUserId(currentUser.getId());
        List<ExpenseResponse> responses = new ArrayList<>(expenses.size());
        for (Expense e : expenses) {
            responses.add(toResponse(e, currentUser.getId()));
        }
        return responses;
    }

    public ExpensePageResponse getExpensesByMonth(AppUser currentUser, int year, int month, int page, int size) {
        if (month < 1 || month > 12) {
            throw new IllegalArgumentException("Month must be between 1 and 12.");
        }
        if (year < 1970 || year > 2100) {
            throw new IllegalArgumentException("Year must be between 1970 and 2100.");
        }
        if (page < 0) {
            throw new IllegalArgumentException("Page index cannot be negative.");
        }
        if (size < 1 || size > 100) {
            throw new IllegalArgumentException("Page size must be between 1 and 100.");
        }

        YearMonth yearMonth = YearMonth.of(year, month);
        LocalDate startDate = yearMonth.atDay(1);
        LocalDate endDate = yearMonth.atEndOfMonth();

        Pageable pageable = PageRequest.of(
                page,
                size,
                Sort.by(Sort.Order.desc("date"), Sort.Order.desc("id"))
        );

        Page<Expense> resultPage = expenseRepository.findInvolvedByUserIdAndDateBetween(
                currentUser.getId(),
                startDate,
                endDate,
                pageable
        );
        BigDecimal totalAmount = expenseRepository.sumAmountInvolvedByUserIdAndDateBetween(
                currentUser.getId(),
                startDate,
                endDate
        );
        if (totalAmount == null) {
            totalAmount = BigDecimal.ZERO;
        }

        List<ExpenseResponse> content = new ArrayList<>(resultPage.getContent().size());
        for (Expense e : resultPage.getContent()) {
            content.add(toResponse(e, currentUser.getId()));
        }

        return new ExpensePageResponse(
                content,
                resultPage.getNumber(),
                resultPage.getSize(),
                resultPage.getTotalElements(),
                resultPage.getTotalPages(),
                resultPage.hasNext(),
                resultPage.hasPrevious(),
                scale2(totalAmount),
                year,
                month
        );
    }
}
