package com.aurov.backend.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "saved_booking_documents",
        uniqueConstraints = {
                @UniqueConstraint(name = "uk_saved_booking_document_customer", columnNames = {"customer_user_id", "document_id"})
        },
        indexes = {
                @Index(name = "idx_saved_booking_documents_customer", columnList = "customer_user_id,customer_email"),
                @Index(name = "idx_saved_booking_documents_document", columnList = "document_id")
        })
public class SavedBookingDocument {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(name = "save_id", nullable = false, unique = true, length = 90)
    public String saveId;

    @Column(name = "customer_user_id", nullable = false)
    public Long customerUserId;

    @Column(name = "customer_email", length = 160)
    public String customerEmail;

    @Column(name = "document_id", nullable = false, length = 90)
    public String documentId;

    @Column(name = "booking_id", nullable = false, length = 90)
    public String bookingId;

    @Column(name = "saved_at", nullable = false)
    public LocalDateTime savedAt;

    @PrePersist
    public void prePersist() {
        if (savedAt == null) savedAt = LocalDateTime.now();
    }
}
