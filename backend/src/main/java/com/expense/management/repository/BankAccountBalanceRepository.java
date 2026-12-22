package com.expense.management.repository;

import com.expense.management.model.BankAccountBalance;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface BankAccountBalanceRepository extends JpaRepository<BankAccountBalance, Long> {
    List<BankAccountBalance> findByBankAccount_UserId(Long userId);
    List<BankAccountBalance> findByBankAccountIdAndMonthAndYear(Long bankAccountId, Integer month, Integer year);
}
