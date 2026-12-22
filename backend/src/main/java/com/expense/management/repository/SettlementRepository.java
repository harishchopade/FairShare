package com.expense.management.repository;

import com.expense.management.model.Settlement;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;

@Repository
public interface SettlementRepository extends JpaRepository<Settlement, Long> {
    List<Settlement> findByPaidByIdOrPaidToId(Long paidById, Long paidToId);
    List<Settlement> findByPaidByIdOrPaidToIdOrderByDateDescIdDesc(Long paidById, Long paidToId);
}
