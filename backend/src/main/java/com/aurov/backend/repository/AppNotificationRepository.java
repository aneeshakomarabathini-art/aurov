package com.aurov.backend.repository;

import com.aurov.backend.entity.AppNotification;
import com.aurov.backend.enums.UserRole;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface AppNotificationRepository extends JpaRepository<AppNotification, Long> {
    Optional<AppNotification> findByNotificationId(String notificationId);

    @Query("""
            SELECT n FROM AppNotification n
            WHERE n.recipientRole = :role
              AND (n.recipientUserId = :userId OR n.recipientUserId IS NULL)
            ORDER BY n.createdAt DESC
            """)
    List<AppNotification> findVisibleTo(@Param("userId") Long userId, @Param("role") UserRole role);

    @Query("""
            SELECT COUNT(n) FROM AppNotification n
            WHERE n.recipientRole = :role
              AND (n.recipientUserId = :userId OR n.recipientUserId IS NULL)
              AND n.readAt IS NULL
            """)
    long countUnread(@Param("userId") Long userId, @Param("role") UserRole role);

    @Modifying
    @Query("""
            UPDATE AppNotification n SET n.readAt = :readAt
            WHERE n.recipientRole = :role
              AND (n.recipientUserId = :userId OR n.recipientUserId IS NULL)
              AND n.readAt IS NULL
            """)
    int markAllRead(@Param("userId") Long userId, @Param("role") UserRole role, @Param("readAt") LocalDateTime readAt);
}
