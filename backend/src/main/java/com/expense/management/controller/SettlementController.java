package com.expense.management.controller;

import com.expense.management.dto.PairwiseExpenseItemDto;
import com.expense.management.dto.SettlementRequest;
import com.expense.management.dto.SettlementResponse;
import com.expense.management.dto.SettlementSummaryResponse;
import com.expense.management.exception.ForbiddenException;
import com.expense.management.model.AppUser;
import com.expense.management.security.AuthRequestContext;
import com.expense.management.service.SettlementService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/settlements")
@CrossOrigin(origins = "*")
public class SettlementController {
    @Autowired
    private SettlementService settlementService;

    private void assertSameUser(Long pathUserId, AppUser currentUser) {
        if (!currentUser.getId().equals(pathUserId)) {
            throw new ForbiddenException("You can only view your own settlements.");
        }
    }

    @PostMapping
    public SettlementResponse createSettlement(
            HttpServletRequest httpRequest,
            @RequestBody SettlementRequest request
    ) {
        AppUser currentUser = AuthRequestContext.getCurrentUser(httpRequest);
        return settlementService.createSettlement(currentUser, request);
    }

    @GetMapping("/{userId}")
    public List<SettlementResponse> getSettlements(HttpServletRequest httpRequest, @PathVariable Long userId) {
        AppUser currentUser = AuthRequestContext.getCurrentUser(httpRequest);
        assertSameUser(userId, currentUser);
        return settlementService.getSettlements(currentUser.getId());
    }

    @GetMapping("/{userId}/summary")
    public SettlementSummaryResponse getSettlementSummary(
            HttpServletRequest httpRequest,
            @PathVariable Long userId
    ) {
        AppUser currentUser = AuthRequestContext.getCurrentUser(httpRequest);
        assertSameUser(userId, currentUser);
        return settlementService.getSettlementSummary(currentUser.getId());
    }

    @GetMapping("/{userId}/breakdown/{friendId}")
    public List<PairwiseExpenseItemDto> getPairwiseBreakdown(
            HttpServletRequest httpRequest,
            @PathVariable Long userId,
            @PathVariable Long friendId
    ) {
        AppUser currentUser = AuthRequestContext.getCurrentUser(httpRequest);
        assertSameUser(userId, currentUser);
        return settlementService.getPairwiseBreakdown(currentUser.getId(), friendId);
    }

    @DeleteMapping("/{id}")
    public void deleteSettlement(HttpServletRequest httpRequest, @PathVariable Long id) {
        AppUser currentUser = AuthRequestContext.getCurrentUser(httpRequest);
        settlementService.deleteSettlement(currentUser, id);
    }
}
