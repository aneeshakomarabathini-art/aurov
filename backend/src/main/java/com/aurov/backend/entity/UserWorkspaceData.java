package com.aurov.backend.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "user_workspace_data",
        uniqueConstraints = @UniqueConstraint(name = "uk_workspace_user_key", columnNames = {"user_id", "storage_key"}),
        indexes = {
                @Index(name = "idx_workspace_user_updated", columnList = "user_id,updated_at"),
                @Index(name = "idx_workspace_key", columnList = "storage_key")
        })
public class UserWorkspaceData {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) public Long id;
    @Column(name = "user_id", nullable = false) public Long userId;
    @Column(name = "user_role", nullable = false, length = 60) public String userRole;
    @Column(name = "storage_key", nullable = false, length = 190) public String storageKey;
    @Lob @Column(name = "storage_value", nullable = false, columnDefinition = "LONGTEXT") public String storageValue;
    @Column(name = "created_at", nullable = false) public LocalDateTime createdAt;
    @Column(name = "updated_at", nullable = false) public LocalDateTime updatedAt;
    @Version @Column(nullable = false) public Long version;
    @PrePersist public void prePersist() { LocalDateTime now=LocalDateTime.now(); createdAt=now; updatedAt=now; }
    @PreUpdate public void preUpdate() { updatedAt=LocalDateTime.now(); }
}
