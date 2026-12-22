package com.expense.management.repository;

import com.expense.management.model.FriendConnection;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface FriendConnectionRepository extends JpaRepository<FriendConnection, Long> {
    List<FriendConnection> findByOwnerIdOrderByFriendNameAsc(Long ownerId);
    Optional<FriendConnection> findByOwnerIdAndFriendId(Long ownerId, Long friendId);
    boolean existsByOwnerIdAndFriendId(Long ownerId, Long friendId);
    void deleteByOwnerIdAndFriendId(Long ownerId, Long friendId);
}
