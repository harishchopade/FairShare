package com.expense.management.controller;

import com.expense.management.dto.DashboardResponse;
import com.expense.management.exception.ForbiddenException;
import com.expense.management.model.AppUser;
import com.expense.management.security.AuthRequestContext;
import com.expense.management.service.DashboardService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/dashboard")
@CrossOrigin(origins = "*")
public class DashboardController {
    @Autowired
    private DashboardService dashboardService;

    @GetMapping("/{userId}")
    public DashboardResponse getDashboard(HttpServletRequest httpRequest, @PathVariable Long userId) {
        AppUser currentUser = AuthRequestContext.getCurrentUser(httpRequest);
        if (!currentUser.getId().equals(userId)) {
            throw new ForbiddenException("You can only view your own dashboard.");
        }
        return dashboardService.getDashboard(currentUser.getId());
    }
}
