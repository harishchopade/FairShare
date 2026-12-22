package com.expense.management.controller;

import com.expense.management.dto.LinkFriendRequest;
import com.expense.management.dto.UserSummaryDto;
import com.expense.management.model.AppUser;
import com.expense.management.security.AuthRequestContext;
import com.expense.management.service.UserService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/users")
@CrossOrigin(origins = "*")
public class UserController {
    @Autowired
    private UserService userService;

    /**
     * Returns the logged-in user + their friends (used in expense dropdowns & split pickers).
     */
    @GetMapping
    public List<UserSummaryDto> getSelfAndFriends(HttpServletRequest request) {
        AppUser currentUser = AuthRequestContext.getCurrentUser(request);
        return userService.getSelfAndFriends(currentUser);
    }

    /**
     * Returns only the logged-in user's friends (both registered and manually added).
     */
    @GetMapping("/friends")
    public List<UserSummaryDto> getFriends(HttpServletRequest request) {
        AppUser currentUser = AuthRequestContext.getCurrentUser(request);
        return userService.getFriendsForUser(currentUser);
    }

    /**
     * Searches registered users (isAuthorizedUser = true) so users can add them as friends.
     */
    @GetMapping("/registered")
    public List<UserSummaryDto> getRegisteredUsers(
            HttpServletRequest request,
            @RequestParam(required = false) String query
    ) {
        AppUser currentUser = AuthRequestContext.getCurrentUser(request);
        return userService.searchRegisteredUsers(currentUser, query);
    }

    /**
     * Adds a manual friend by name/email (reusing existing user if email already exists).
     */
    @PostMapping
    public UserSummaryDto createOrLinkFriend(
            HttpServletRequest request,
            @RequestBody Map<String, String> payload
    ) {
        AppUser currentUser = AuthRequestContext.getCurrentUser(request);
        return userService.addOrLinkFriendByEmail(
                currentUser,
                payload.get("name"),
                payload.get("email")
        );
    }

    /**
     * Adds an existing registered user to the current user's friends list.
     */
    @PostMapping("/friends/link")
    public UserSummaryDto linkRegisteredFriend(
            HttpServletRequest request,
            @RequestBody LinkFriendRequest body
    ) {
        AppUser currentUser = AuthRequestContext.getCurrentUser(request);
        return userService.linkRegisteredFriend(currentUser, body.getFriendId());
    }

    /**
     * Removes a friend connection from the current user's friends list (history stays intact).
     */
    @DeleteMapping("/friends/{friendId}")
    public void removeFriend(HttpServletRequest request, @PathVariable Long friendId) {
        AppUser currentUser = AuthRequestContext.getCurrentUser(request);
        userService.removeFriend(currentUser, friendId);
    }
}
