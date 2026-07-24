package com.aurov.backend.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "real_estate_ventures", indexes = {
        @Index(name = "idx_real_estate_ventures_venture_id", columnList = "venture_id", unique = true),
        @Index(name = "idx_real_estate_ventures_status", columnList = "status")
})
public class RealEstateVenture {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(name = "venture_id", nullable = false, unique = true, length = 80)
    public String ventureId;

    @Column(nullable = false, length = 160)
    public String name;

    @Column(length = 160)
    public String title;

    @Column(length = 80)
    public String type;

    @Column(length = 80)
    public String category;

    @Column(name = "layout_view", length = 80)
    public String layoutView;

    @Column(length = 240)
    public String location;

    @Column(length = 120)
    public String rera;

    @Column(length = 40)
    public String status;

    @Column(columnDefinition = "TEXT")
    public String description;

    @Column(name = "layout_image", length = 1200)
    public String layoutImage;

    @Column(name = "images_json", columnDefinition = "TEXT")
    public String imagesJson;

    @Column(name = "created_by_user_id")
    public Long createdByUserId;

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
