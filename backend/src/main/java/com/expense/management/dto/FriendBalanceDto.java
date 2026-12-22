package com.expense.management.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.math.BigDecimal;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class FriendBalanceDto {
    private Long friendId;
    private String friendName;
    private String friendEmail;
    private BigDecimal owedToMeFromExpenses;
    private BigDecimal iOweFromExpenses;
    private BigDecimal settledToMe;
    private BigDecimal settledByMe;
    /**
     * Positive => friend owes me.
     * Negative => I owe friend.
     * Zero => settled up.
     */
    private BigDecimal netBalance;
    /**
     * THEY_OWE_ME, I_OWE_THEM, or SETTLED
     */
    private String status;
}
