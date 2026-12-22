package com.expense.management.dto;

import lombok.Data;
import java.math.BigDecimal;
import java.time.LocalDate;

@Data
public class SettlementRequest {
    private Long paidById;
    private Long paidToId;
    private BigDecimal amount;
    private LocalDate date;
    private Long bankAccountId;
    private String note;
}
