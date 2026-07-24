package com.aurov.backend.repository;

import com.aurov.backend.entity.SalesWorkAssignment;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface SalesWorkAssignmentRepository extends JpaRepository<SalesWorkAssignment, Long> {
    Optional<SalesWorkAssignment> findByAssignmentId(String assignmentId);
    List<SalesWorkAssignment> findByExecutiveUserIdOrderByCreatedAtDesc(Long executiveUserId);
    List<SalesWorkAssignment> findByManagerUserIdOrderByCreatedAtDesc(Long managerUserId);
    List<SalesWorkAssignment> findByManagerUserIdAndExecutiveUserIdOrderByCreatedAtDesc(Long managerUserId, Long executiveUserId);
}
