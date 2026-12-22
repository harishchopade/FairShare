package com.expense.management.dto;

import lombok.Data;
import java.math.BigDecimal;

@Data
public class DashboardResponse {
    private BigDecimal totalSpending;
    private BigDecimal personalSpending;
    private BigDecimal moneyOthersOweMe;
    private BigDecimal moneyIOweOthers;
}
