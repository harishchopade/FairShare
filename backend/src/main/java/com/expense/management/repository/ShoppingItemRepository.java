package com.expense.management.repository;

import com.expense.management.model.ShoppingItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ShoppingItemRepository extends JpaRepository<ShoppingItem, Long> {
    List<ShoppingItem> findByUserIdOrderByPurchasedAscCreatedAtDesc(Long userId);
    void deleteByUserIdAndPurchasedTrue(Long userId);
}
