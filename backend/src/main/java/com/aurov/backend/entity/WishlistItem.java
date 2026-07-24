package com.aurov.backend.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "wishlist_items", indexes = {
        @Index(name = "idx_wishlist_customer", columnList = "customer_user_id,customer_email"),
        @Index(name = "idx_wishlist_unit", columnList = "unit_id")
})
public class WishlistItem {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(name = "wishlist_id", nullable = false, unique = true, length = 90)
    public String wishlistId;

    @Column(name = "customer_user_id")
    public Long customerUserId;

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

    @Column(name = "created_at", nullable = false)
    public LocalDateTime createdAt;

    @PrePersist
    public void prePersist() {
        createdAt = LocalDateTime.now();
    }
}
