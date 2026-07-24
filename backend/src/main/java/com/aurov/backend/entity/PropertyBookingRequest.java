package com.aurov.backend.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "property_booking_requests", indexes = {
        @Index(name = "idx_property_booking_requests_booking_id", columnList = "booking_id", unique = true),
        @Index(name = "idx_property_booking_requests_customer", columnList = "customer_user_id,customer_email"),
        @Index(name = "idx_property_booking_requests_status", columnList = "status")
})
public class PropertyBookingRequest {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Version
    @Column(name = "row_version", nullable = false)
    public Long version = 0L;

    @Column(name = "booking_id", nullable = false, unique = true, length = 90)
    public String bookingId;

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

    @Column(name = "total_property_value", precision = 14, scale = 2)
    public BigDecimal totalPropertyValue;

    @Column(name = "token_amount", precision = 14, scale = 2)
    public BigDecimal tokenAmount;

    @Column(name = "paid_amount", precision = 14, scale = 2)
    public BigDecimal paidAmount;

    @Column(name = "collected_amount", precision = 14, scale = 2)
    public BigDecimal collectedAmount;

    @Column(name = "operations_approved_at")
    public LocalDateTime operationsApprovedAt;

    @Column(name = "operations_approved_by", length = 160)
    public String operationsApprovedBy;

    @Column(name = "full_payment_paid_at")
    public LocalDateTime fullPaymentPaidAt;

    @Column(name = "payment_mode", length = 80)
    public String paymentMode;

    @Column(name = "reference_number", length = 160)
    public String referenceNumber;

    @Column(name = "payment_gateway", length = 80)
    public String paymentGateway;

    @Column(name = "razorpay_order_id", length = 160)
    public String razorpayOrderId;

    @Column(name = "razorpay_payment_id", length = 160)
    public String razorpayPaymentId;

    @Column(name = "razorpay_signature", length = 255)
    public String razorpaySignature;

    @Column(length = 60)
    public String status;

    @Column(name = "payment_status", length = 60)
    public String paymentStatus;

    @Column(name = "follow_up_status", length = 80)
    public String followUpStatus;

    @Column(name = "last_follow_up_by", length = 160)
    public String lastFollowUpBy;

    @Column(name = "reserved_until")
    public LocalDateTime reservedUntil;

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
