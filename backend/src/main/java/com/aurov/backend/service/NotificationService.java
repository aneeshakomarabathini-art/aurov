package com.aurov.backend.service;

import com.aurov.backend.entity.AppNotification;
import com.aurov.backend.entity.UserAccount;
import com.aurov.backend.enums.UserRole;
import com.aurov.backend.repository.AppNotificationRepository;
import com.aurov.backend.repository.UserAccountRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

@Service
public class NotificationService {
    private final AppNotificationRepository repository;
    private final AuthService authService;
    private final UserAccountRepository userRepository;

    public NotificationService(AppNotificationRepository repository, AuthService authService, UserAccountRepository userRepository) {
        this.repository = repository;
        this.authService = authService;
        this.userRepository = userRepository;
    }

    @Transactional
    public void notifyUser(Long userId,
                           String title,
                           String message,
                           String type,
                           String referenceType,
                           String referenceId,
                           String route) {
        if (userId == null) return;
        UserAccount recipient = userRepository.findById(userId).orElse(null);
        if (recipient == null || recipient.getRole() == null) return;
        repository.save(build(userId, recipient.getRole(), title, message, type, referenceType, referenceId, route));
    }

    @Transactional
    public void notifyRole(UserRole role,
                           String title,
                           String message,
                           String type,
                           String referenceType,
                           String referenceId,
                           String route) {
        if (role == null) return;
        List<AppNotification> rows = userRepository.findByRoleInOrderByCreatedAtDesc(List.of(role)).stream()
                .map(user -> build(user.getId(), role, title, message, type, referenceType, referenceId, route))
                .toList();
        if (!rows.isEmpty()) repository.saveAll(rows);
    }

    @Transactional
    public void notifyRoles(Iterable<UserRole> roles,
                            String title,
                            String message,
                            String type,
                            String referenceType,
                            String referenceId,
                            String route) {
        if (roles == null) return;
        List<UserRole> roleList = new ArrayList<>();
        for (UserRole role : roles) if (role != null) roleList.add(role);
        if (roleList.isEmpty()) return;
        List<AppNotification> rows = userRepository.findByRoleInOrderByCreatedAtDesc(roleList).stream()
                .map(user -> build(user.getId(), user.getRole(), title, message, type, referenceType, referenceId, route))
                .toList();
        if (!rows.isEmpty()) repository.saveAll(rows);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> myNotifications(String authorization) {
        UserAccount user = authService.currentUserFromAuthorization(authorization);
        return repository.findVisibleTo(user.getId(), user.getRole()).stream().map(this::toMap).toList();
    }

    @Transactional(readOnly = true)
    public Map<String, Object> mySummary(String authorization) {
        UserAccount user = authService.currentUserFromAuthorization(authorization);
        long unread = repository.countUnread(user.getId(), user.getRole());
        return Map.of("unreadCount", unread);
    }

    @Transactional
    public Map<String, Object> markRead(String authorization, String notificationId) {
        UserAccount user = authService.currentUserFromAuthorization(authorization);
        AppNotification notification = repository.findByNotificationId(notificationId)
                .orElseThrow(() -> new IllegalArgumentException("Notification not found."));
        requireVisible(notification, user);
        if (notification.readAt == null) {
            notification.readAt = LocalDateTime.now();
            repository.save(notification);
        }
        return toMap(notification);
    }

    @Transactional
    public Map<String, Object> markAllRead(String authorization) {
        UserAccount user = authService.currentUserFromAuthorization(authorization);
        int updated = repository.markAllRead(user.getId(), user.getRole(), LocalDateTime.now());
        return Map.of("updated", updated);
    }

    @Transactional
    public Map<String, Object> deleteMyNotification(String authorization, String notificationId) {
        UserAccount user = authService.currentUserFromAuthorization(authorization);
        AppNotification notification = repository.findByNotificationId(notificationId)
                .orElseThrow(() -> new IllegalArgumentException("Notification not found."));
        requireVisible(notification, user);
        // Role notifications are shared. A user cannot delete a shared row for everyone.
        if (notification.recipientUserId == null) {
            if (notification.readAt == null) {
                notification.readAt = LocalDateTime.now();
                repository.save(notification);
            }
            return Map.of("notificationId", notificationId, "deleted", false, "read", true);
        }
        repository.delete(notification);
        return Map.of("notificationId", notificationId, "deleted", true);
    }

    private AppNotification build(Long userId,
                                  UserRole role,
                                  String title,
                                  String message,
                                  String type,
                                  String referenceType,
                                  String referenceId,
                                  String route) {
        AppNotification row = new AppNotification();
        row.notificationId = "NOTIF-" + System.currentTimeMillis() + "-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        row.recipientUserId = userId;
        row.recipientRole = role;
        row.title = clean(title, "Notification");
        row.message = clean(message, "You have a new update.");
        row.type = clean(type, "INFO").toUpperCase();
        row.referenceType = clean(referenceType, "");
        row.referenceId = clean(referenceId, "");
        row.route = clean(route, "");
        return row;
    }

    private void requireVisible(AppNotification notification, UserAccount user) {
        boolean roleMatch = notification.recipientRole != null && notification.recipientRole == user.getRole();
        boolean userMatch = notification.recipientUserId == null || Objects.equals(notification.recipientUserId, user.getId());
        if (!roleMatch || !userMatch) {
            throw new IllegalArgumentException("This notification belongs to another user or role.");
        }
    }

    private Map<String, Object> toMap(AppNotification row) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", row.notificationId);
        map.put("notificationId", row.notificationId);
        map.put("title", row.title);
        map.put("message", row.message);
        map.put("body", row.message);
        map.put("type", row.type);
        map.put("referenceType", row.referenceType);
        map.put("referenceId", row.referenceId);
        map.put("route", row.route);
        map.put("recipientUserId", row.recipientUserId);
        map.put("recipientRole", row.recipientRole == null ? "" : row.recipientRole.name());
        map.put("read", row.readAt != null);
        map.put("readAt", row.readAt);
        map.put("createdAt", row.createdAt);
        return map;
    }

    private String clean(String value, String fallback) {
        String text = value == null ? "" : value.trim();
        return text.isBlank() ? fallback : text;
    }
}
