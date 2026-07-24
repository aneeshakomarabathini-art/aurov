package com.aurov.backend.repository;

import com.aurov.backend.entity.SalesWorkSubmission;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface SalesWorkSubmissionRepository extends JpaRepository<SalesWorkSubmission, Long> {
    Optional<SalesWorkSubmission> findBySubmissionId(String submissionId);
    List<SalesWorkSubmission> findByAssignmentIdOrderByCreatedAtDesc(String assignmentId);
    List<SalesWorkSubmission> findByExecutiveUserIdOrderByCreatedAtDesc(Long executiveUserId);
    List<SalesWorkSubmission> findByManagerUserIdOrderByCreatedAtDesc(Long managerUserId);
    List<SalesWorkSubmission> findByManagerUserIdAndExecutiveUserIdOrderByCreatedAtDesc(Long managerUserId, Long executiveUserId);
}
