package com.expense.management.dto;

import lombok.Data;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@Data
public class ExpenseRequest {
    private String description;
    private BigDecimal amount;
    private LocalDate date;
    private String category;
    private Long paidById;
    private Long bankAccountId;
    private String type; // PERSONAL or GROUP
    private String privateNote;
    private List<ItemRequest> items;
    private List<ShareRequest> shares;

    @Data
    public static class ItemRequest {
        private String name;
        private BigDecimal quantity;
        private BigDecimal unitPrice;
        private BigDecimal totalPrice;
        private List<Long> beneficiaryIds;
    }

    @Data
    public static class ShareRequest {
        private Long userId;
        private BigDecimal amountOwed;
    }
}
