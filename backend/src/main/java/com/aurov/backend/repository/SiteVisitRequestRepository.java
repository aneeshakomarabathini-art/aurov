package com.aurov.backend.repository;

import com.aurov.backend.entity.SiteVisitRequest;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface SiteVisitRequestRepository extends JpaRepository<SiteVisitRequest, Long> {
    Optional<SiteVisitRequest> findByVisitId(String visitId);
    List<SiteVisitRequest> findAllByOrderByCreatedAtDesc();
    List<SiteVisitRequest> findByCustomerUserIdOrderByCreatedAtDesc(Long customerUserId);
    List<SiteVisitRequest> findByCustomerEmailIgnoreCaseOrderByCreatedAtDesc(String customerEmail);
}
