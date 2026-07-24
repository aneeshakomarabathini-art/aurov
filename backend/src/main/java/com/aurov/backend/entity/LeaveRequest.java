package com.aurov.backend.entity;

import com.aurov.backend.enums.LeaveApproverType;
import com.aurov.backend.enums.LeaveStatus;
import com.aurov.backend.enums.UserRole;
import jakarta.persistence.*;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "leave_requests", indexes = {
        @Index(name = "idx_leave_request_leave_id", columnList = "leave_id", unique = true),
        @Index(name = "idx_leave_request_requester", columnList = "requester_user_id"),
        @Index(name = "idx_leave_request_approver", columnList = "approver_user_id"),
        @Index(name = "idx_leave_request_status", columnList = "status")
})
public class LeaveRequest {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "leave_id", nullable = false, unique = true, length = 80)
    private String leaveId;

    @Column(name = "requester_user_id", nullable = false)
    private Long requesterUserId;

    @Column(name = "requester_name", nullable = false, length = 140)
    private String requesterName;

    @Column(name = "requester_email", length = 160)
    private String requesterEmail;

    @Column(name = "requester_mobile", length = 30)
    private String requesterMobile;

    @Column(name = "employee_id", length = 80)
    private String employeeId;

    @Enumerated(EnumType.STRING)
    @Column(name = "requester_role", nullable = false, length = 50)
    private UserRole requesterRole;

    @Enumerated(EnumType.STRING)
    @Column(name = "approver_type", nullable = false, length = 40)
    private LeaveApproverType approverType;

    @Enumerated(EnumType.STRING)
    @Column(name = "approver_role", nullable = false, length = 50)
    private UserRole approverRole;

    @Column(name = "approver_user_id")
    private Long approverUserId;

    @Column(name = "approver_name", length = 140)
    private String approverName;

    @Column(name = "leave_type", nullable = false, length = 80)
    private String leaveType;

    @Column(name = "from_date", nullable = false)
    private LocalDate fromDate;

    @Column(name = "to_date", nullable = false)
    private LocalDate toDate;

    @Column(name = "total_days", nullable = false)
    private long totalDays;

    @Column(name = "reason", nullable = false, length = 2000)
    private String reason;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private LeaveStatus status;

    @Column(name = "review_note", length = 2000)
    private String reviewNote;

    @Column(name = "hr_visible", nullable = false)
    private boolean hrVisible;

    @Column(name = "reviewed_by_user_id")
    private Long reviewedByUserId;

    @Column(name = "reviewed_by_name", length = 140)
    private String reviewedByName;

    @Enumerated(EnumType.STRING)
    @Column(name = "reviewed_by_role", length = 50)
    private UserRole reviewedByRole;

    @Column(name = "reviewed_at")
    private LocalDateTime reviewedAt;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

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

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getLeaveId() { return leaveId; }
    public void setLeaveId(String leaveId) { this.leaveId = leaveId; }

    public Long getRequesterUserId() { return requesterUserId; }
    public void setRequesterUserId(Long requesterUserId) { this.requesterUserId = requesterUserId; }

    public String getRequesterName() { return requesterName; }
    public void setRequesterName(String requesterName) { this.requesterName = requesterName; }

    public String getRequesterEmail() { return requesterEmail; }
    public void setRequesterEmail(String requesterEmail) { this.requesterEmail = requesterEmail; }

    public String getRequesterMobile() { return requesterMobile; }
    public void setRequesterMobile(String requesterMobile) { this.requesterMobile = requesterMobile; }

    public String getEmployeeId() { return employeeId; }
    public void setEmployeeId(String employeeId) { this.employeeId = employeeId; }

    public UserRole getRequesterRole() { return requesterRole; }
    public void setRequesterRole(UserRole requesterRole) { this.requesterRole = requesterRole; }

    public LeaveApproverType getApproverType() { return approverType; }
    public void setApproverType(LeaveApproverType approverType) { this.approverType = approverType; }

    public UserRole getApproverRole() { return approverRole; }
    public void setApproverRole(UserRole approverRole) { this.approverRole = approverRole; }

    public Long getApproverUserId() { return approverUserId; }
    public void setApproverUserId(Long approverUserId) { this.approverUserId = approverUserId; }

    public String getApproverName() { return approverName; }
    public void setApproverName(String approverName) { this.approverName = approverName; }

    public String getLeaveType() { return leaveType; }
    public void setLeaveType(String leaveType) { this.leaveType = leaveType; }

    public LocalDate getFromDate() { return fromDate; }
    public void setFromDate(LocalDate fromDate) { this.fromDate = fromDate; }

    public LocalDate getToDate() { return toDate; }
    public void setToDate(LocalDate toDate) { this.toDate = toDate; }

    public long getTotalDays() { return totalDays; }
    public void setTotalDays(long totalDays) { this.totalDays = totalDays; }

    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }

    public LeaveStatus getStatus() { return status; }
    public void setStatus(LeaveStatus status) { this.status = status; }

    public String getReviewNote() { return reviewNote; }
    public void setReviewNote(String reviewNote) { this.reviewNote = reviewNote; }

    public boolean isHrVisible() { return hrVisible; }
    public void setHrVisible(boolean hrVisible) { this.hrVisible = hrVisible; }

    public Long getReviewedByUserId() { return reviewedByUserId; }
    public void setReviewedByUserId(Long reviewedByUserId) { this.reviewedByUserId = reviewedByUserId; }

    public String getReviewedByName() { return reviewedByName; }
    public void setReviewedByName(String reviewedByName) { this.reviewedByName = reviewedByName; }

    public UserRole getReviewedByRole() { return reviewedByRole; }
    public void setReviewedByRole(UserRole reviewedByRole) { this.reviewedByRole = reviewedByRole; }

    public LocalDateTime getReviewedAt() { return reviewedAt; }
    public void setReviewedAt(LocalDateTime reviewedAt) { this.reviewedAt = reviewedAt; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}
