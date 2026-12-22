package com.expense.management.controller;

import com.expense.management.dto.ExpensePageResponse;
import com.expense.management.dto.ExpenseRequest;
import com.expense.management.dto.ExpenseResponse;
import com.expense.management.model.AppUser;
import com.expense.management.security.AuthRequestContext;
import com.expense.management.service.ExpenseService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/expenses")
@CrossOrigin(origins = "*")
public class ExpenseController {
    @Autowired
    private ExpenseService expenseService;

    @PostMapping
    public ExpenseResponse createExpense(HttpServletRequest httpRequest, @RequestBody ExpenseRequest request) {
        AppUser currentUser = AuthRequestContext.getCurrentUser(httpRequest);
        return expenseService.createExpense(currentUser, request);
    }

    @GetMapping
    public List<ExpenseResponse> getAllExpenses(HttpServletRequest httpRequest) {
        AppUser currentUser = AuthRequestContext.getCurrentUser(httpRequest);
        return expenseService.getInvolvedExpenses(currentUser);
    }

    @GetMapping("/{id}")
    public ExpenseResponse getExpenseById(HttpServletRequest httpRequest, @PathVariable Long id) {
        AppUser currentUser = AuthRequestContext.getCurrentUser(httpRequest);
        return expenseService.getExpenseById(currentUser, id);
    }

    @GetMapping("/history")
    public ExpensePageResponse getExpenseHistory(
            HttpServletRequest httpRequest,
            @RequestParam(required = false) Integer year,
            @RequestParam(required = false) Integer month,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size
    ) {
        AppUser currentUser = AuthRequestContext.getCurrentUser(httpRequest);
        LocalDate now = LocalDate.now();
        int targetYear = year != null ? year : now.getYear();
        int targetMonth = month != null ? month : now.getMonthValue();
        return expenseService.getExpensesByMonth(currentUser, targetYear, targetMonth, page, size);
    }

    @PutMapping("/{id}")
    public ExpenseResponse updateExpense(
            HttpServletRequest httpRequest,
            @PathVariable Long id,
            @RequestBody ExpenseRequest request
    ) {
        AppUser currentUser = AuthRequestContext.getCurrentUser(httpRequest);
        return expenseService.updateExpense(currentUser, id, request);
    }

    @DeleteMapping("/{id}")
    public void deleteExpense(HttpServletRequest httpRequest, @PathVariable Long id) {
        AppUser currentUser = AuthRequestContext.getCurrentUser(httpRequest);
        expenseService.deleteExpense(currentUser, id);
    }
}
