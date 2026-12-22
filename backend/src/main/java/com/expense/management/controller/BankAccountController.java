package com.expense.management.controller;

import com.expense.management.dto.BankAccountRequest;
import com.expense.management.exception.ForbiddenException;
import com.expense.management.model.AppUser;
import com.expense.management.model.BankAccount;
import com.expense.management.model.Expense;
import com.expense.management.repository.BankAccountRepository;
import com.expense.management.repository.ExpenseRepository;
import com.expense.management.security.AuthRequestContext;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/bank-accounts")
@CrossOrigin(origins = "*")
public class BankAccountController {
    @Autowired
    private BankAccountRepository bankAccountRepository;

    @Autowired
    private ExpenseRepository expenseRepository;

    private void assertSameUser(Long pathUserId, AppUser currentUser) {
        if (!currentUser.getId().equals(pathUserId)) {
            throw new ForbiddenException("You can only access your own bank accounts.");
        }
    }

    private BankAccount getOwnedAccount(Long accountId, AppUser currentUser) {
        BankAccount account = bankAccountRepository.findById(accountId)
                .orElseThrow(() -> new IllegalArgumentException("Bank account not found."));
        if (!account.getUser().getId().equals(currentUser.getId())) {
            throw new ForbiddenException("You do not have permission to access this bank account.");
        }
        return account;
    }

    @GetMapping("/{userId}")
    public List<BankAccount> getAccounts(HttpServletRequest httpRequest, @PathVariable Long userId) {
        AppUser currentUser = AuthRequestContext.getCurrentUser(httpRequest);
        assertSameUser(userId, currentUser);
        return bankAccountRepository.findByUserId(currentUser.getId());
    }

    @PostMapping
    public BankAccount createAccount(HttpServletRequest httpRequest, @RequestBody BankAccountRequest request) {
        AppUser currentUser = AuthRequestContext.getCurrentUser(httpRequest);
        if (request.getBalance() == null || request.getBalance().compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException("Bank balance cannot be negative.");
        }
        BankAccount account = new BankAccount();
        account.setName(request.getName());
        account.setBalance(request.getBalance());
        account.setDefault(request.isDefault());
        account.setUser(currentUser);

        if (account.isDefault()) {
            List<BankAccount> existing = bankAccountRepository.findByUserId(currentUser.getId());
            for (BankAccount b : existing) {
                b.setDefault(false);
                bankAccountRepository.save(b);
            }
        }
        return bankAccountRepository.save(account);
    }

    @PutMapping("/{id}")
    public BankAccount updateAccount(
            HttpServletRequest httpRequest,
            @PathVariable Long id,
            @RequestBody BankAccountRequest request
    ) {
        AppUser currentUser = AuthRequestContext.getCurrentUser(httpRequest);
        if (request.getBalance() == null || request.getBalance().compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException("Bank balance cannot be negative.");
        }
        BankAccount account = getOwnedAccount(id, currentUser);
        account.setName(request.getName());
        account.setBalance(request.getBalance());
        return bankAccountRepository.save(account);
    }

    @DeleteMapping("/{id}")
    public void deleteAccount(HttpServletRequest httpRequest, @PathVariable Long id) {
        AppUser currentUser = AuthRequestContext.getCurrentUser(httpRequest);
        BankAccount account = getOwnedAccount(id, currentUser);
        bankAccountRepository.delete(account);
    }

    @PutMapping("/{id}/default")
    public BankAccount setDefault(HttpServletRequest httpRequest, @PathVariable Long id) {
        AppUser currentUser = AuthRequestContext.getCurrentUser(httpRequest);
        BankAccount account = getOwnedAccount(id, currentUser);

        List<BankAccount> existing = bankAccountRepository.findByUserId(currentUser.getId());
        for (BankAccount b : existing) {
            b.setDefault(false);
            bankAccountRepository.save(b);
        }

        account.setDefault(true);
        return bankAccountRepository.save(account);
    }

    @GetMapping("/{userId}/spending")
    public Map<String, BigDecimal> getSpending(HttpServletRequest httpRequest, @PathVariable Long userId) {
        AppUser currentUser = AuthRequestContext.getCurrentUser(httpRequest);
        assertSameUser(userId, currentUser);

        List<Expense> expenses = expenseRepository.findByPaidById(currentUser.getId());
        Map<String, BigDecimal> spending = new HashMap<>();
        for (Expense e : expenses) {
            if (e.getBankAccount() != null) {
                String name = e.getBankAccount().getName();
                spending.put(name, spending.getOrDefault(name, BigDecimal.ZERO).add(e.getAmount()));
            }
        }
        return spending;
    }
}
