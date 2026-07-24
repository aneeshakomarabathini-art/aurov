package com.aurov.backend.repository;

import com.aurov.backend.entity.RealEstateVenture;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface RealEstateVentureRepository extends JpaRepository<RealEstateVenture, Long> {
    Optional<RealEstateVenture> findByVentureId(String ventureId);
    List<RealEstateVenture> findByStatusNotIgnoreCaseOrderByCreatedAtDesc(String status);
    List<RealEstateVenture> findAllByOrderByCreatedAtDesc();
}
