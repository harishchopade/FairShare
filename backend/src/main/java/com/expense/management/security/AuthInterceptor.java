package com.expense.management.security;

import com.expense.management.model.AppUser;
import com.expense.management.service.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

import java.io.IOException;
import java.util.Optional;

@Component
public class AuthInterceptor implements HandlerInterceptor {
    @Autowired
    private AuthService authService;

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) throws IOException {
        if ("OPTIONS".equalsIgnoreCase(request.getMethod())) {
            return true;
        }

        String path = request.getRequestURI();
        if (path.equals("/api/auth/login") || path.equals("/api/auth/register") || path.equals("/error")) {
            return true;
        }

        String token = AuthRequestContext.extractBearerToken(request);
        Optional<AppUser> userOpt = authService.authenticate(token);
        if (userOpt.isEmpty()) {
            response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
            response.setContentType("application/json");
            response.getWriter().write("{\"error\":\"Unauthorized\",\"message\":\"Please sign in to continue.\"}");
            return false;
        }

        request.setAttribute(AuthRequestContext.AUTH_USER_ATTR, userOpt.get());
        request.setAttribute(AuthRequestContext.AUTH_TOKEN_ATTR, token);
        return true;
    }
}
