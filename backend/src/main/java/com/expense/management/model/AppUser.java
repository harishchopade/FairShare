package com.expense.management.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(name = "app_user")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class AppUser {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String name;

    @Column(unique = true, nullable = false)
    private String email;

    @JsonIgnore
    @Column(name = "password_hash")
    private String passwordHash;

    @JsonProperty("isAuthorizedUser")
    @Column(name = "is_authorized_user", nullable = false, columnDefinition = "boolean not null default false")
    private boolean isAuthorizedUser = false;

    @Column(name = "registered_at")
    private LocalDateTime registeredAt;

    public AppUser(Long id, String name, String email) {
        this.id = id;
        this.name = name;
        this.email = email;
        this.isAuthorizedUser = false;
    }
}
