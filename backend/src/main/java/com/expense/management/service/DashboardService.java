package com.expense.management.service;

import com.expense.management.dto.DashboardResponse;
import com.expense.management.dto.SettlementSummaryResponse;
import com.expense.management.model.Expense;
import com.expense.management.repository.ExpenseRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

@Service
public class DashboardService {
    @Autowired
    private ExpenseRepository expenseRepository;

    @Autowired
    private SettlementService settlementService;

    public DashboardResponse getDashboard(Long userId) {
        List<Expense> paidExpenses = expenseRepository.findByPaidById(userId);

        BigDecimal totalSpending = BigDecimal.ZERO;
        BigDecimal personalSpending = BigDecimal.ZERO;

        for (Expense e : paidExpenses) {
            if (e.getType() == Expense.ExpenseType.PERSONAL) {
                personalSpending = personalSpending.add(e.getAmount());
            }
            totalSpending = totalSpending.add(e.getAmount());
        }

        // Use the exact same per-friend netted calculation as Settlements so KPIs always match
        SettlementSummaryResponse summary = settlementService.getSettlementSummary(userId);

        DashboardResponse response = new DashboardResponse();
        response.setTotalSpending(totalSpending.setScale(2, RoundingMode.HALF_UP));
        response.setPersonalSpending(personalSpending.setScale(2, RoundingMode.HALF_UP));
        response.setMoneyOthersOweMe(summary.getTotalToReceive());
        response.setMoneyIOweOthers(summary.getTotalToPay());
        return response;
    }
}
