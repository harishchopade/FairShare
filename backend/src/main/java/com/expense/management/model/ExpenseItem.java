package com.expense.management.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "expense_item")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class ExpenseItem {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "expense_id", nullable = false)
    @JsonIgnore
    private Expense expense;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false, precision = 10, scale = 2, columnDefinition = "numeric(10,2) not null default 1.00")
    private BigDecimal quantity = BigDecimal.ONE;

    @Column(name = "unit_price", nullable = false, precision = 10, scale = 2, columnDefinition = "numeric(10,2) not null default 0.00")
    private BigDecimal unitPrice = BigDecimal.ZERO;

    @Column(name = "total_price", nullable = false, precision = 10, scale = 2, columnDefinition = "numeric(10,2) not null default 0.00")
    private BigDecimal totalPrice = BigDecimal.ZERO;

    @ManyToMany(fetch = FetchType.EAGER)
    @JoinTable(
        name = "expense_item_beneficiary",
        joinColumns = @JoinColumn(name = "item_id"),
        inverseJoinColumns = @JoinColumn(name = "user_id")
    )
    private List<AppUser> beneficiaries = new ArrayList<>();
}
