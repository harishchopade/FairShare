package com.expense.management.repository;

import com.expense.management.model.Expense;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@Repository
public interface ExpenseRepository extends JpaRepository<Expense, Long> {
    List<Expense> findByPaidById(Long paidById);

    @Query("""
        SELECT e FROM Expense e
        WHERE e.paidBy.id = :userId
           OR e.createdBy.id = :userId
           OR EXISTS (
               SELECT 1 FROM ExpenseShare s
               WHERE s.expense = e AND s.user.id = :userId
           )
        ORDER BY e.date DESC, e.id DESC
    """)
    List<Expense> findInvolvedByUserId(@Param("userId") Long userId);

    @Query("""
        SELECT e FROM Expense e
        WHERE e.date BETWEEN :startDate AND :endDate
          AND (
              e.paidBy.id = :userId
              OR e.createdBy.id = :userId
              OR EXISTS (
                  SELECT 1 FROM ExpenseShare s
                  WHERE s.expense = e AND s.user.id = :userId
              )
          )
    """)
    Page<Expense> findInvolvedByUserIdAndDateBetween(
            @Param("userId") Long userId,
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate,
            Pageable pageable
    );

    @Query("""
        SELECT COALESCE(SUM(e.amount), 0) FROM Expense e
        WHERE e.date BETWEEN :startDate AND :endDate
          AND (
              e.paidBy.id = :userId
              OR e.createdBy.id = :userId
              OR EXISTS (
                  SELECT 1 FROM ExpenseShare s
                  WHERE s.expense = e AND s.user.id = :userId
              )
          )
    """)
    BigDecimal sumAmountInvolvedByUserIdAndDateBetween(
            @Param("userId") Long userId,
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate
    );

    Page<Expense> findByDateBetween(LocalDate startDate, LocalDate endDate, Pageable pageable);

    @Query("SELECT COALESCE(SUM(e.amount), 0) FROM Expense e WHERE e.date BETWEEN :startDate AND :endDate")
    BigDecimal sumAmountByDateBetween(
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate
    );
}
