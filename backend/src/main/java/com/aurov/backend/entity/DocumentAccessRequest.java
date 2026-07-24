package com.aurov.backend.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "document_access_requests", indexes = {
        @Index(name = "idx_document_access_request_id", columnList = "request_id", unique = true),
        @Index(name = "idx_document_access_booking", columnList = "booking_id"),
        @Index(name = "idx_document_access_customer", columnList = "customer_user_id,customer_email")
})
public class DocumentAccessRequest {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(name = "request_id", nullable = false, unique = true, length = 90)
    public String requestId;

    @Column(name = "booking_id", length = 90)
    public String bookingId;

    @Column(name = "document_id", length = 90)
    public String documentId;

    @Column(name = "request_type", length = 30)
    public String requestType;

    @Column(name = "customer_user_id")
    public Long customerUserId;

    @Column(name = "customer_name", length = 160)
    public String customerName;

    @Column(name = "customer_email", length = 160)
    public String customerEmail;

    @Column(name = "venture_name", length = 180)
    public String ventureName;

    @Column(name = "unit_number", length = 80)
    public String unitNumber;

    @Column(name = "access_type", length = 80)
    public String accessType;

    @Column(length = 40)
    public String status;

    @Column(name = "approved_by", length = 160)
    public String approvedBy;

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
