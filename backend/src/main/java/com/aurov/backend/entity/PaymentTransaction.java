package com.aurov.backend.entity;

import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "payment_transactions", indexes = {
        @Index(name = "idx_payment_transactions_transaction_id", columnList = "transaction_id", unique = true),
        @Index(name = "idx_payment_transactions_booking", columnList = "booking_id,created_at"),
        @Index(name = "idx_payment_transactions_customer", columnList = "customer_user_id,created_at"),
        @Index(name = "idx_payment_transactions_status", columnList = "status,created_at"),
        @Index(name = "idx_payment_transactions_order_id", columnList = "external_order_id", unique = true),
        @Index(name = "idx_payment_transactions_payment_id", columnList = "external_payment_id", unique = true)
})
public class PaymentTransaction {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(name = "transaction_id", nullable = false, unique = true, length = 90)
    public String transactionId;

    @Column(name = "booking_id", nullable = false, length = 90)
    public String bookingId;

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

    @Column(nullable = false, precision = 14, scale = 2)
    public BigDecimal amount;

    @Column(nullable = false, length = 10)
    public String currency;

    @Column(length = 60)
    public String gateway;

    @Column(name = "payment_mode", length = 80)
    public String paymentMode;

    @Column(name = "external_order_id", unique = true, length = 160)
    public String externalOrderId;

    @Column(name = "external_payment_id", unique = true, length = 160)
    public String externalPaymentId;

    @Column(name = "gateway_signature", length = 255)
    public String gatewaySignature;

    @Column(nullable = false, length = 70)
    public String status;

    @Column(name = "failure_reason", columnDefinition = "TEXT")
    public String failureReason;

    @Column(name = "approved_by_user_id")
    public Long approvedByUserId;

    @Column(name = "approved_by_name", length = 160)
    public String approvedByName;

    @Column(name = "approved_at")
    public LocalDateTime approvedAt;

    @Column(name = "created_at", nullable = false)
    public LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    public LocalDateTime updatedAt;

    @Version
    @Column(nullable = false)
    public Long version;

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
