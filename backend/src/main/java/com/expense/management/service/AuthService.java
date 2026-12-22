package com.expense.management.service;

import com.expense.management.dto.AuthResponse;
import com.expense.management.dto.LoginRequest;
import com.expense.management.dto.RegisterRequest;
import com.expense.management.dto.UserSummaryDto;
import com.expense.management.exception.UnauthorizedException;
import com.expense.management.model.AppUser;
import com.expense.management.model.AuthSession;
import com.expense.management.repository.AppUserRepository;
import com.expense.management.repository.AuthSessionRepository;
import com.expense.management.security.PasswordUtil;
import jakarta.transaction.Transactional;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.Optional;

@Service
public class AuthService {
    private static final int SESSION_DAYS = 30;

    @Autowired
    private AppUserRepository userRepository;

    @Autowired
    private AuthSessionRepository sessionRepository;

    private String normalizeEmail(String email) {
        return email == null ? "" : email.trim().toLowerCase();
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String name = request.getName() != null ? request.getName().trim() : "";
        String email = normalizeEmail(request.getEmail());
        String password = request.getPassword() != null ? request.getPassword() : "";

        if (name.isEmpty()) {
            throw new IllegalArgumentException("Full name is required.");
        }
        if (email.isEmpty() || !email.contains("@")) {
            throw new IllegalArgumentException("A valid email address is required.");
        }
        if (password.length() < 6) {
            throw new IllegalArgumentException("Password must be at least 6 characters long.");
        }

        boolean linkedExisting = false;
        Optional<AppUser> existingOpt = userRepository.findByEmailIgnoreCase(email);
        AppUser user;

        if (existingOpt.isPresent()) {
            user = existingOpt.get();
            if (user.isAuthorizedUser()) {
                throw new IllegalArgumentException(
                        "An account with this email is already registered. Please sign in instead."
                );
            }
            // Link the newly registered user to the existing manually added friend record
            // preserving all past expenses, shares, bank accounts, and settlements!
            user.setName(name);
            user.setEmail(email);
            user.setPasswordHash(PasswordUtil.hashPassword(password));
            user.setAuthorizedUser(true);
            user.setRegisteredAt(LocalDateTime.now());
            user = userRepository.save(user);
            linkedExisting = true;
        } else {
            user = new AppUser();
            user.setName(name);
            user.setEmail(email);
            user.setPasswordHash(PasswordUtil.hashPassword(password));
            user.setAuthorizedUser(true);
            user.setRegisteredAt(LocalDateTime.now());
            user = userRepository.save(user);
        }

        String rawToken = createSession(user);
        return new AuthResponse(rawToken, UserSummaryDto.fromEntity(user), linkedExisting);
    }

    @Transactional
    public AuthResponse login(LoginRequest request) {
        String email = normalizeEmail(request.getEmail());
        String password = request.getPassword() != null ? request.getPassword() : "";

        if (email.isEmpty() || password.isEmpty()) {
            throw new UnauthorizedException("Email and password are required.");
        }

        AppUser user = userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new UnauthorizedException("Invalid email or password."));

        if (!user.isAuthorizedUser()) {
            throw new UnauthorizedException(
                    "This email was added as a friend before registering. Please create an account with this email to activate your login and view your shared expenses."
            );
        }

        if (!PasswordUtil.verifyPassword(password, user.getPasswordHash())) {
            throw new UnauthorizedException("Invalid email or password.");
        }

        sessionRepository.deleteByExpiresAtBefore(LocalDateTime.now());
        String rawToken = createSession(user);
        return new AuthResponse(rawToken, UserSummaryDto.fromEntity(user), false);
    }

    @Transactional
    public void logout(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) return;
        String tokenHash = PasswordUtil.sha256Hex(rawToken);
        sessionRepository.deleteByTokenHash(tokenHash);
    }

    public Optional<AppUser> authenticate(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            return Optional.empty();
        }
        String tokenHash = PasswordUtil.sha256Hex(rawToken);
        return sessionRepository.findByTokenHash(tokenHash)
                .filter(session -> session.getExpiresAt().isAfter(LocalDateTime.now()))
                .map(AuthSession::getUser)
                .filter(AppUser::isAuthorizedUser);
    }

    private String createSession(AppUser user) {
        String rawToken = PasswordUtil.generateToken();
        String tokenHash = PasswordUtil.sha256Hex(rawToken);
        LocalDateTime now = LocalDateTime.now();

        AuthSession session = new AuthSession();
        session.setTokenHash(tokenHash);
        session.setUser(user);
        session.setCreatedAt(now);
        session.setExpiresAt(now.plusDays(SESSION_DAYS));
        sessionRepository.save(session);
        return rawToken;
    }
}
