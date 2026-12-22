package com.expense.management.dto;

import lombok.Data;

@Data
public class ShoppingItemRequest {
    private String name;
    private String quantity;
    private String category;
    private String note;
    private String priority; // HIGH, MEDIUM, LOW
    private Boolean purchased;
}
