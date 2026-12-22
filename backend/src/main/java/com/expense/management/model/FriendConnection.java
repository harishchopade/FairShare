package com.expense.management.model;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(
    name = "friend_connection",
    uniqueConstraints = @UniqueConstraint(columnNames = {"owner_id", "friend_id"})
)
@Data
@NoArgsConstructor
@AllArgsConstructor
public class FriendConnection {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "owner_id", nullable = false)
    private AppUser owner;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "friend_id", nullable = false)
    private AppUser friend;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;
}
