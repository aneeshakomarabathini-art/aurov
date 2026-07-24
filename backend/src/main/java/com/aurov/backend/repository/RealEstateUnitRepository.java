package com.aurov.backend.repository;

import com.aurov.backend.entity.RealEstateUnit;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface RealEstateUnitRepository extends JpaRepository<RealEstateUnit, Long> {
    Optional<RealEstateUnit> findByUnitId(String unitId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT u FROM RealEstateUnit u WHERE u.unitId = :unitId")
    Optional<RealEstateUnit> findByUnitIdForUpdate(@Param("unitId") String unitId);

    boolean existsByVentureIdAndUnitNumberIgnoreCase(String ventureId, String unitNumber);
    boolean existsByVentureIdAndUnitNumberIgnoreCaseAndUnitIdNot(String ventureId, String unitNumber, String unitId);
    List<RealEstateUnit> findByVentureIdOrderByCreatedAtAsc(String ventureId);
    List<RealEstateUnit> findAllByOrderByCreatedAtDesc();
    List<RealEstateUnit> findByStatusIgnoreCaseAndReservedUntilBefore(String status, LocalDateTime before);
}
