package com.expense.management.dto;

import lombok.Data;
import java.math.BigDecimal;
import com.fasterxml.jackson.annotation.JsonProperty;

@Data
public class BankAccountRequest {
    private Long userId;
    private String name;
    private BigDecimal balance;
    
    @JsonProperty("default")
    private boolean isDefault;
}
