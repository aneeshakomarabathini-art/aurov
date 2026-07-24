package com.aurov.backend.repository;

import com.aurov.backend.entity.LeaveRequest;
import com.aurov.backend.enums.LeaveApproverType;
import com.aurov.backend.enums.LeaveStatus;
import com.aurov.backend.enums.UserRole;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface LeaveRequestRepository extends JpaRepository<LeaveRequest, Long> {
    Optional<LeaveRequest> findByLeaveId(String leaveId);
    List<LeaveRequest> findByRequesterUserIdOrderByCreatedAtDesc(Long requesterUserId);
    List<LeaveRequest> findByApproverTypeAndApproverRoleAndApproverUserIdOrderByCreatedAtDesc(LeaveApproverType approverType, UserRole approverRole, Long approverUserId);
    List<LeaveRequest> findByApproverTypeAndApproverRoleOrderByCreatedAtDesc(LeaveApproverType approverType, UserRole approverRole);
    List<LeaveRequest> findByHrVisibleTrueOrderByReviewedAtDesc();
    List<LeaveRequest> findByStatusInOrderByCreatedAtDesc(Collection<LeaveStatus> statuses);
}
