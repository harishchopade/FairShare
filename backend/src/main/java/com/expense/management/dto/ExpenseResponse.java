package com.expense.management.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class ExpenseResponse {
    private Long id;
    private String description;
    private BigDecimal amount;
    private LocalDate date;
    private String category;
    private UserSummaryDto paidBy;
    private UserSummaryDto createdBy;
    private String type;
    private List<ExpenseItemDto> items;
    private List<ExpenseShareDto> shares;

    /**
     * Private fields — populated ONLY when viewer is paidBy or createdBy.
     * Returned as null for other participating roommates so private details are never leaked.
     */
    private BankAccountSummaryDto bankAccount;
    private String privateNote;

    /**
     * Authorization flags for UI controls.
     */
    private boolean canEdit;
    private boolean canDelete;
    private boolean canViewPrivate;

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class BankAccountSummaryDto {
        private Long id;
        private String name;
        private BigDecimal balance;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ExpenseItemDto {
        private Long id;
        private String name;
        private BigDecimal quantity;
        private BigDecimal unitPrice;
        private BigDecimal totalPrice;
        private List<UserSummaryDto> beneficiaries;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ExpenseShareDto {
        private Long id;
        private UserSummaryDto user;
        private BigDecimal amountOwed;
    }
}
