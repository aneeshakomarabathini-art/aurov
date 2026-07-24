package com.aurov.backend.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "booking_documents", indexes = {
        @Index(name = "idx_booking_documents_document_id", columnList = "document_id", unique = true),
        @Index(name = "idx_booking_documents_booking_id", columnList = "booking_id"),
        @Index(name = "idx_booking_documents_customer", columnList = "customer_user_id,customer_email")
})
public class BookingDocument {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(name = "document_id", nullable = false, unique = true, length = 90)
    public String documentId;

    @Column(name = "booking_id", nullable = false, length = 90)
    public String bookingId;

    @Column(name = "customer_user_id")
    public Long customerUserId;

    @Column(name = "customer_name", length = 160)
    public String customerName;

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

    @Column(length = 220)
    public String title;

    @Column(name = "document_type", length = 40)
    public String documentType;

    @Column(length = 90)
    public String size;

    @Column(name = "file_name", length = 220)
    public String fileName;

    @Column(name = "document_url", columnDefinition = "TEXT")
    public String documentUrl;

    @Column(name = "preview_image", columnDefinition = "TEXT")
    public String previewImage;

    @Column(name = "stored_file_name", length = 255)
    public String storedFileName;

    @Column(name = "content_type", length = 120)
    public String contentType;

    @Column(name = "file_size_bytes")
    public Long fileSizeBytes;

    @Column(length = 40)
    public String permission;

    @Column(length = 40)
    public String status;

    @Column(name = "uploaded_by", length = 160)
    public String uploadedBy;

    @Column(columnDefinition = "TEXT")
    public String description;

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
