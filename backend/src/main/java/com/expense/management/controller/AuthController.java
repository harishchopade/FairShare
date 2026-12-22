package com.expense.management.controller;

import com.expense.management.dto.AuthResponse;
import com.expense.management.dto.LoginRequest;
import com.expense.management.dto.RegisterRequest;
import com.expense.management.dto.UserSummaryDto;
import com.expense.management.model.AppUser;
import com.expense.management.security.AuthRequestContext;
import com.expense.management.service.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
@CrossOrigin(origins = "*")
public class AuthController {
    @Autowired
    private AuthService authService;

    @PostMapping("/register")
    public AuthResponse register(@RequestBody RegisterRequest request) {
        return authService.register(request);
    }

    @PostMapping("/login")
    public AuthResponse login(@RequestBody LoginRequest request) {
        return authService.login(request);
    }

    @PostMapping("/logout")
    public Map<String, String> logout(HttpServletRequest request) {
        String token = AuthRequestContext.getCurrentToken(request);
        authService.logout(token);
        return Map.of("message", "Signed out successfully.");
    }

    @GetMapping("/me")
    public UserSummaryDto me(HttpServletRequest request) {
        AppUser currentUser = AuthRequestContext.getCurrentUser(request);
        return UserSummaryDto.fromEntity(currentUser);
    }
}
