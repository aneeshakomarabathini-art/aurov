package com.aurov.backend.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "real_estate_units", uniqueConstraints = {
        @UniqueConstraint(name = "uk_real_estate_units_venture_number", columnNames = {"venture_id", "unit_number"})
}, indexes = {
        @Index(name = "idx_real_estate_units_unit_id", columnList = "unit_id", unique = true),
        @Index(name = "idx_real_estate_units_venture_id", columnList = "venture_id"),
        @Index(name = "idx_real_estate_units_status", columnList = "status")
})
public class RealEstateUnit {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(name = "unit_id", nullable = false, unique = true, length = 80)
    public String unitId;

    @Column(name = "venture_id", nullable = false, length = 80)
    public String ventureId;

    @Column(name = "venture_name", length = 180)
    public String ventureName;

    @Column(name = "unit_type", length = 60)
    public String unitType;

    @Column(name = "unit_number", length = 80)
    public String unitNumber;

    @Column(length = 80)
    public String area;

    @Column(length = 60)
    public String facing;

    @Column(length = 40)
    public String bhk;

    @Column(length = 40)
    public String floor;

    @Column(length = 80)
    public String tower;

    @Column(length = 40)
    public String bedrooms;

    @Column(precision = 14, scale = 2)
    public BigDecimal price;

    @Column(length = 40)
    public String status;

    @Column(name = "reserved_until")
    public LocalDateTime reservedUntil;

    @Column(name = "current_booking_id", length = 90)
    public String currentBookingId;

    @Column(name = "images_json", columnDefinition = "TEXT")
    public String imagesJson;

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
