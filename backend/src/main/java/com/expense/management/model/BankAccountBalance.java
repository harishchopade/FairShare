package com.expense.management.model;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.AllArgsConstructor;
import java.math.BigDecimal;
import java.time.YearMonth;

@Entity
@Table(name = "bank_account_balance")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class BankAccountBalance {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne
    @JoinColumn(name = "bank_account_id", nullable = false)
    private BankAccount bankAccount;

    @Column(nullable = false)
    private BigDecimal balance;

    @Column(name = "record_month", nullable = false)
    private Integer month;

    @Column(name = "record_year", nullable = false)
    private Integer year;
}
