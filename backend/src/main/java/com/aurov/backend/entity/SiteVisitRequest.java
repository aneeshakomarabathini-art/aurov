package com.aurov.backend.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "site_visit_requests", indexes = {
        @Index(name = "idx_site_visit_requests_visit_id", columnList = "visit_id", unique = true),
        @Index(name = "idx_site_visit_requests_customer", columnList = "customer_user_id,customer_email"),
        @Index(name = "idx_site_visit_requests_status", columnList = "status")
})
public class SiteVisitRequest {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(name = "visit_id", nullable = false, unique = true, length = 90)
    public String visitId;

    @Column(name = "customer_user_id")
    public Long customerUserId;

    @Column(name = "customer_name", length = 160)
    public String customerName;

    @Column(name = "customer_phone", length = 30)
    public String customerPhone;

    @Column(name = "customer_email", length = 160)
    public String customerEmail;

    @Column(name = "venture_id", length = 80)
    public String ventureId;

    @Column(name = "venture_name", length = 180)
    public String ventureName;

    @Column(name = "unit_id", length = 80)
    public String unitId;

    @Column(name = "unit_number", length = 80)
    public String unitNumber;

    @Column(name = "visit_date", length = 40)
    public String visitDate;

    @Column(name = "time_slot", length = 80)
    public String timeSlot;

    @Column(length = 40)
    public String status;

    @Column(name = "follow_up_status", length = 80)
    public String followUpStatus;

    @Column(name = "last_follow_up_by", length = 160)
    public String lastFollowUpBy;

    @Column(columnDefinition = "TEXT")
    public String notes;

    @Column(name = "created_at", nullable = false)
    public LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    public LocalDateTime updatedAt;

    @PrePersist
    public void prePersist() {
        LocalDateTime now = LocalDateTime.now();
        createdAt = now;
        updatedAt = now;
    }

    @PreUpdate
    public void preUpdate() {
        updatedAt = LocalDateTime.now();
    }
}
