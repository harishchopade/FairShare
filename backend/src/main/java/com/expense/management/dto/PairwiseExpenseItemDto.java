package com.expense.management.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.math.BigDecimal;
import java.time.LocalDate;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class PairwiseExpenseItemDto {
    private Long expenseId;
    private String description;
    private String category;
    private LocalDate date;
    private BigDecimal totalAmount;
    private Long paidById;
    private String paidByName;
    /**
     * Positive => friend owes me this amount from the expense.
     * Negative => I owe friend this amount from the expense.
     */
    private BigDecimal netImpact;
}
