package com.aurov.backend.entity;

import com.aurov.backend.enums.UserRole;
import jakarta.persistence.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "app_notifications", indexes = {
        @Index(name = "idx_app_notifications_notification_id", columnList = "notification_id", unique = true),
        @Index(name = "idx_app_notifications_recipient_user", columnList = "recipient_user_id,created_at"),
        @Index(name = "idx_app_notifications_recipient_role", columnList = "recipient_role,created_at"),
        @Index(name = "idx_app_notifications_read", columnList = "read_at")
})
public class AppNotification {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(name = "notification_id", nullable = false, unique = true, length = 90)
    public String notificationId;

    @Column(name = "recipient_user_id")
    public Long recipientUserId;

    @Enumerated(EnumType.STRING)
    @Column(name = "recipient_role", length = 40)
    public UserRole recipientRole;

    @Column(nullable = false, length = 220)
    public String title;

    @Column(nullable = false, columnDefinition = "TEXT")
    public String message;

    @Column(length = 60)
    public String type;

    @Column(name = "reference_type", length = 80)
    public String referenceType;

    @Column(name = "reference_id", length = 100)
    public String referenceId;

    @Column(length = 120)
    public String route;

    @Column(name = "read_at")
    public LocalDateTime readAt;

    @Column(name = "created_at", nullable = false)
    public LocalDateTime createdAt;

    @PrePersist
    public void prePersist() {
        if (createdAt == null) createdAt = LocalDateTime.now();
    }
}
