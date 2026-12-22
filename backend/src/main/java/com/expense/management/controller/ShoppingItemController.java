package com.expense.management.controller;

import com.expense.management.dto.ShoppingItemRequest;
import com.expense.management.exception.ForbiddenException;
import com.expense.management.model.AppUser;
import com.expense.management.model.ShoppingItem;
import com.expense.management.model.ShoppingItem.Priority;
import com.expense.management.repository.ShoppingItemRepository;
import com.expense.management.security.AuthRequestContext;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.transaction.Transactional;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;

@RestController
@RequestMapping("/api/shopping-list")
@CrossOrigin(origins = "*")
public class ShoppingItemController {
    @Autowired
    private ShoppingItemRepository shoppingItemRepository;

    private String clean(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private Priority parsePriority(String raw, Priority fallback) {
        String cleaned = clean(raw);
        if (cleaned == null) return fallback;
        try {
            return Priority.valueOf(cleaned.toUpperCase());
        } catch (IllegalArgumentException ex) {
            throw new IllegalArgumentException("Priority must be HIGH, MEDIUM, or LOW.");
        }
    }

    private int priorityRank(Priority priority) {
        if (priority == null) return 1;
        return switch (priority) {
            case HIGH -> 0;
            case MEDIUM -> 1;
            case LOW -> 2;
        };
    }

    private ShoppingItem getOwnedItem(Long id, AppUser currentUser) {
        ShoppingItem item = shoppingItemRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Item not found."));
        if (!item.getUser().getId().equals(currentUser.getId())) {
            throw new ForbiddenException("You do not have permission to access this item.");
        }
        return item;
    }

    @GetMapping
    public List<ShoppingItem> getMyItems(
            HttpServletRequest httpRequest,
            @RequestParam(required = false) String priority
    ) {
        AppUser currentUser = AuthRequestContext.getCurrentUser(httpRequest);
        Priority filterPriority = parsePriority(priority, null);

        List<ShoppingItem> items = shoppingItemRepository
                .findByUserIdOrderByPurchasedAscCreatedAtDesc(currentUser.getId());

        if (filterPriority != null) {
            items = items.stream()
                    .filter(item -> (item.getPriority() != null ? item.getPriority() : Priority.MEDIUM) == filterPriority)
                    .toList();
        }

        return items.stream()
                .sorted(Comparator
                        .comparing(ShoppingItem::isPurchased)
                        .thenComparingInt(item -> priorityRank(item.getPriority()))
                        .thenComparing(ShoppingItem::getCreatedAt, Comparator.nullsLast(Comparator.reverseOrder())))
                .toList();
    }

    @PostMapping
    public ShoppingItem createItem(
            HttpServletRequest httpRequest,
            @RequestBody ShoppingItemRequest request
    ) {
        AppUser currentUser = AuthRequestContext.getCurrentUser(httpRequest);
        String name = clean(request.getName());
        if (name == null) {
            throw new IllegalArgumentException("Item name is required.");
        }

        boolean purchased = Boolean.TRUE.equals(request.getPurchased());
        LocalDateTime now = LocalDateTime.now();

        ShoppingItem item = new ShoppingItem();
        item.setUser(currentUser);
        item.setName(name);
        item.setQuantity(clean(request.getQuantity()));
        item.setCategory(clean(request.getCategory()));
        item.setNote(clean(request.getNote()));
        item.setPriority(parsePriority(request.getPriority(), Priority.MEDIUM));
        item.setPurchased(purchased);
        item.setCreatedAt(now);
        item.setPurchasedAt(purchased ? now : null);
        return shoppingItemRepository.save(item);
    }

    @PutMapping("/{id}")
    public ShoppingItem updateItem(
            HttpServletRequest httpRequest,
            @PathVariable Long id,
            @RequestBody ShoppingItemRequest request
    ) {
        AppUser currentUser = AuthRequestContext.getCurrentUser(httpRequest);
        ShoppingItem item = getOwnedItem(id, currentUser);

        String name = clean(request.getName());
        if (name == null) {
            throw new IllegalArgumentException("Item name is required.");
        }

        item.setName(name);
        item.setQuantity(clean(request.getQuantity()));
        item.setCategory(clean(request.getCategory()));
        item.setNote(clean(request.getNote()));
        if (request.getPriority() != null) {
            item.setPriority(parsePriority(request.getPriority(), item.getPriority()));
        }
        if (request.getPurchased() != null) {
            boolean newPurchased = request.getPurchased();
            if (newPurchased && !item.isPurchased()) {
                item.setPurchasedAt(LocalDateTime.now());
            } else if (!newPurchased && item.isPurchased()) {
                item.setPurchasedAt(null);
            }
            item.setPurchased(newPurchased);
        }
        return shoppingItemRepository.save(item);
    }

    @PutMapping("/{id}/toggle")
    public ShoppingItem toggleItem(HttpServletRequest httpRequest, @PathVariable Long id) {
        AppUser currentUser = AuthRequestContext.getCurrentUser(httpRequest);
        ShoppingItem item = getOwnedItem(id, currentUser);
        boolean nextPurchased = !item.isPurchased();
        item.setPurchased(nextPurchased);
        item.setPurchasedAt(nextPurchased ? LocalDateTime.now() : null);
        return shoppingItemRepository.save(item);
    }

    @DeleteMapping("/{id}")
    public void deleteItem(HttpServletRequest httpRequest, @PathVariable Long id) {
        AppUser currentUser = AuthRequestContext.getCurrentUser(httpRequest);
        ShoppingItem item = getOwnedItem(id, currentUser);
        shoppingItemRepository.delete(item);
    }

    @Transactional
    @DeleteMapping("/purchased")
    public void clearPurchased(HttpServletRequest httpRequest) {
        AppUser currentUser = AuthRequestContext.getCurrentUser(httpRequest);
        shoppingItemRepository.deleteByUserIdAndPurchasedTrue(currentUser.getId());
    }
}
