package com.expense.management.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.math.BigDecimal;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class SettlementSummaryResponse {
    private BigDecimal totalToReceive;
    private BigDecimal totalToPay;
    private BigDecimal netPosition;
    private int totalSettledCount;
    private BigDecimal totalSettledAmount;
    private List<FriendBalanceDto> balances;
}
