package com.aurov.backend.repository;

import com.aurov.backend.entity.IssueReport;
import com.aurov.backend.enums.IssueTarget;
import com.aurov.backend.enums.UserRole;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface IssueReportRepository extends JpaRepository<IssueReport, Long> {
    Optional<IssueReport> findByIssueId(String issueId);
    List<IssueReport> findByReporterUserIdOrderByUpdatedAtDesc(Long reporterUserId);
    List<IssueReport> findByTargetOrderByUpdatedAtDesc(IssueTarget target);
    List<IssueReport> findByTargetAndManagerRoleOrderByUpdatedAtDesc(IssueTarget target, UserRole managerRole);
    List<IssueReport> findByTargetAndManagerRoleAndRecipientUserIdOrderByUpdatedAtDesc(IssueTarget target, UserRole managerRole, Long recipientUserId);
}
