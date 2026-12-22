package com.expense.management.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class SettlementResponse {
    private Long id;
    private UserSummaryDto paidBy;
    private UserSummaryDto paidTo;
    private BigDecimal amount;
    private LocalDate date;
    /**
     * Private: only returned when the viewer owns this bank account.
     */
    private ExpenseResponse.BankAccountSummaryDto bankAccount;
    private String note;
}
