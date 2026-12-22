package com.expense.management.service;

import com.expense.management.dto.UserSummaryDto;
import com.expense.management.model.AppUser;
import com.expense.management.model.Expense;
import com.expense.management.model.ExpenseShare;
import com.expense.management.model.FriendConnection;
import com.expense.management.model.Settlement;
import com.expense.management.repository.AppUserRepository;
import com.expense.management.repository.ExpenseRepository;
import com.expense.management.repository.ExpenseShareRepository;
import com.expense.management.repository.FriendConnectionRepository;
import com.expense.management.repository.SettlementRepository;
import jakarta.transaction.Transactional;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

@Service
public class UserService {
    @Autowired
    private AppUserRepository userRepository;

    @Autowired
    private FriendConnectionRepository friendConnectionRepository;

    @Autowired
    private ExpenseRepository expenseRepository;

    @Autowired
    private ExpenseShareRepository shareRepository;

    @Autowired
    private SettlementRepository settlementRepository;

    private String normalizeEmail(String email) {
        return email == null ? "" : email.trim().toLowerCase();
    }

    @Transactional
    public void ensureConnection(AppUser owner, AppUser friend) {
        if (owner == null || friend == null || owner.getId().equals(friend.getId())) {
            return;
        }
        if (!friendConnectionRepository.existsByOwnerIdAndFriendId(owner.getId(), friend.getId())) {
            FriendConnection conn = new FriendConnection();
            conn.setOwner(owner);
            conn.setFriend(friend);
            conn.setCreatedAt(LocalDateTime.now());
            friendConnectionRepository.save(conn);
        }
    }

    private Set<Long> findHistoricalParticipantIds(Long userId) {
        Set<Long> ids = new HashSet<>();
        for (Expense e : expenseRepository.findByPaidById(userId)) {
            if (e.getCreatedBy() != null && !e.getCreatedBy().getId().equals(userId)) {
                ids.add(e.getCreatedBy().getId());
            }
            if (e.getShares() != null) {
                for (ExpenseShare s : e.getShares()) {
                    if (s.getUser() != null && !s.getUser().getId().equals(userId)) {
                        ids.add(s.getUser().getId());
                    }
                }
            }
        }
        for (ExpenseShare s : shareRepository.findByUserId(userId)) {
            Expense e = s.getExpense();
            if (e != null && e.getPaidBy() != null && !e.getPaidBy().getId().equals(userId)) {
                ids.add(e.getPaidBy().getId());
            }
        }
        for (Settlement s : settlementRepository.findByPaidByIdOrPaidToId(userId, userId)) {
            if (s.getPaidBy() != null && !s.getPaidBy().getId().equals(userId)) {
                ids.add(s.getPaidBy().getId());
            }
            if (s.getPaidTo() != null && !s.getPaidTo().getId().equals(userId)) {
                ids.add(s.getPaidTo().getId());
            }
        }
        return ids;
    }

    /**
     * Returns all friends connected to the current user (registered & manually added),
     * plus gracefully links pre-existing historical expense participants on first fetch.
     */
    @Transactional
    public List<UserSummaryDto> getFriendsForUser(AppUser currentUser) {
        List<FriendConnection> connections = friendConnectionRepository.findByOwnerIdOrderByFriendNameAsc(currentUser.getId());
        if (connections.isEmpty()) {
            Set<Long> historicalIds = findHistoricalParticipantIds(currentUser.getId());
            if (!historicalIds.isEmpty()) {
                for (Long fid : historicalIds) {
                    userRepository.findById(fid).ifPresent(f -> ensureConnection(currentUser, f));
                }
                connections = friendConnectionRepository.findByOwnerIdOrderByFriendNameAsc(currentUser.getId());
            }
        }

        List<UserSummaryDto> result = new ArrayList<>();
        for (FriendConnection conn : connections) {
            result.add(UserSummaryDto.fromEntity(conn.getFriend(), true));
        }
        return result;
    }

    /**
     * Returns the current user followed by their friends — ideal for Paid By / Beneficiary dropdowns.
     */
    @Transactional
    public List<UserSummaryDto> getSelfAndFriends(AppUser currentUser) {
        Map<Long, UserSummaryDto> map = new LinkedHashMap<>();
        map.put(currentUser.getId(), UserSummaryDto.fromEntity(currentUser, false));
        for (UserSummaryDto friend : getFriendsForUser(currentUser)) {
            map.putIfAbsent(friend.getId(), friend);
        }
        return new ArrayList<>(map.values());
    }

    /**
     * Adds a friend manually by name & email.
     * Reuses existing registered or manually added user records with the same email (no duplicates).
     */
    @Transactional
    public UserSummaryDto addOrLinkFriendByEmail(AppUser currentUser, String rawName, String rawEmail) {
        String name = rawName != null ? rawName.trim() : "";
        String email = normalizeEmail(rawEmail);

        if (name.isEmpty()) {
            throw new IllegalArgumentException("Friend name is required.");
        }
        if (email.isEmpty() || !email.contains("@")) {
            throw new IllegalArgumentException("A valid email address is required.");
        }
        if (email.equalsIgnoreCase(currentUser.getEmail())) {
            throw new IllegalArgumentException("You cannot add yourself as a friend.");
        }

        Optional<AppUser> existingOpt = userRepository.findByEmailIgnoreCase(email);
        AppUser friend;
        if (existingOpt.isPresent()) {
            friend = existingOpt.get();
            // Do not overwrite a registered user's chosen name; keep their verified profile intact
        } else {
            friend = new AppUser();
            friend.setName(name);
            friend.setEmail(email);
            friend.setPasswordHash(null);
            friend.setAuthorizedUser(false);
            friend = userRepository.save(friend);
        }

        ensureConnection(currentUser, friend);
        return UserSummaryDto.fromEntity(friend, true);
    }

    /**
     * Links an already-registered user to the current user's friends list.
     */
    @Transactional
    public UserSummaryDto linkRegisteredFriend(AppUser currentUser, Long friendId) {
        if (friendId == null) {
            throw new IllegalArgumentException("Friend ID is required.");
        }
        if (currentUser.getId().equals(friendId)) {
            throw new IllegalArgumentException("You cannot add yourself as a friend.");
        }

        AppUser target = userRepository.findById(friendId)
                .orElseThrow(() -> new IllegalArgumentException("User not found."));

        ensureConnection(currentUser, target);
        return UserSummaryDto.fromEntity(target, true);
    }

    @Transactional
    public void removeFriend(AppUser currentUser, Long friendId) {
        friendConnectionRepository.deleteByOwnerIdAndFriendId(currentUser.getId(), friendId);
    }

    public List<UserSummaryDto> searchRegisteredUsers(AppUser currentUser, String query) {
        String q = query != null ? query.trim().toLowerCase() : "";
        List<AppUser> registered = userRepository.findByIsAuthorizedUserTrueOrderByNameAsc();
        List<FriendConnection> existing = friendConnectionRepository.findByOwnerIdOrderByFriendNameAsc(currentUser.getId());
        Set<Long> friendIds = new HashSet<>();
        for (FriendConnection c : existing) {
            friendIds.add(c.getFriend().getId());
        }

        List<UserSummaryDto> results = new ArrayList<>();
        for (AppUser u : registered) {
            if (u.getId().equals(currentUser.getId())) continue;
            if (!q.isEmpty()
                    && !u.getName().toLowerCase().contains(q)
                    && !u.getEmail().toLowerCase().contains(q)) {
                continue;
            }
            results.add(UserSummaryDto.fromEntity(u, friendIds.contains(u.getId())));
        }
        results.sort(Comparator.comparing(UserSummaryDto::getName, String.CASE_INSENSITIVE_ORDER));
        return results;
    }

    public List<AppUser> getAllUsers() {
        return userRepository.findAll();
    }
}
