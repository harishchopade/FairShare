package com.expense.management.security;

import com.expense.management.exception.UnauthorizedException;
import com.expense.management.model.AppUser;
import jakarta.servlet.http.HttpServletRequest;

public final class AuthRequestContext {
    public static final String AUTH_USER_ATTR = "authenticatedUser";
    public static final String AUTH_TOKEN_ATTR = "authenticatedToken";

    private AuthRequestContext() {}

    public static AppUser getCurrentUser(HttpServletRequest request) {
        Object user = request.getAttribute(AUTH_USER_ATTR);
        if (user instanceof AppUser appUser) {
            return appUser;
        }
        throw new UnauthorizedException("Please sign in to continue.");
    }

    public static String getCurrentToken(HttpServletRequest request) {
        Object token = request.getAttribute(AUTH_TOKEN_ATTR);
        return token instanceof String str ? str : null;
    }

    public static String extractBearerToken(HttpServletRequest request) {
        String header = request.getHeader("Authorization");
        if (header != null && header.startsWith("Bearer ")) {
            String token = header.substring(7).trim();
            return token.isEmpty() ? null : token;
        }
        return null;
    }
}
