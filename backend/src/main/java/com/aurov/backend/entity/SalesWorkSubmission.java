package com.aurov.backend.entity;

import jakarta.persistence.*;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "sales_work_submissions", indexes = {
        @Index(name = "idx_sales_work_submission_id", columnList = "submission_id", unique = true),
        @Index(name = "idx_sales_work_submission_assignment", columnList = "assignment_id"),
        @Index(name = "idx_sales_work_submission_executive", columnList = "executive_user_id"),
        @Index(name = "idx_sales_work_submission_manager", columnList = "manager_user_id"),
        @Index(name = "idx_sales_work_submission_date", columnList = "work_date")
})
public class SalesWorkSubmission {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "submission_id", nullable = false, unique = true, length = 80)
    private String submissionId;

    @Column(name = "assignment_id", nullable = false, length = 80)
    private String assignmentId;

    @Column(name = "manager_user_id", nullable = false)
    private Long managerUserId;

    @Column(name = "manager_name", nullable = false, length = 140)
    private String managerName;

    @Column(name = "executive_user_id", nullable = false)
    private Long executiveUserId;

    @Column(name = "executive_employee_id", length = 80)
    private String executiveEmployeeId;

    @Column(name = "executive_name", nullable = false, length = 140)
    private String executiveName;

    @Column(name = "executive_email", nullable = false, length = 180)
    private String executiveEmail;

    @Column(nullable = false, length = 180)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String remarks;

    @Column(name = "work_date", nullable = false)
    private LocalDate workDate;

    @Column(name = "submitted_file_name", nullable = false, length = 260)
    private String submittedFileName;

    @Column(name = "submitted_content_type", length = 120)
    private String submittedContentType;

    @Column(name = "submitted_size")
    private Long submittedSize;

    @Column(name = "submitted_storage_path", nullable = false, length = 1000)
    private String submittedStoragePath;

    @Column(name = "assigned_pdf_name", length = 260)
    private String assignedPdfName;

    @Column(nullable = false, length = 60)
    private String status;

    @Column(name = "review_status", nullable = false, length = 60)
    private String reviewStatus;

    @Column(name = "review_note", columnDefinition = "TEXT")
    private String reviewNote;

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
    public String getSubmissionId() { return submissionId; }
    public void setSubmissionId(String submissionId) { this.submissionId = submissionId; }
    public String getAssignmentId() { return assignmentId; }
    public void setAssignmentId(String assignmentId) { this.assignmentId = assignmentId; }
    public Long getManagerUserId() { return managerUserId; }
    public void setManagerUserId(Long managerUserId) { this.managerUserId = managerUserId; }
    public String getManagerName() { return managerName; }
    public void setManagerName(String managerName) { this.managerName = managerName; }
    public Long getExecutiveUserId() { return executiveUserId; }
    public void setExecutiveUserId(Long executiveUserId) { this.executiveUserId = executiveUserId; }
    public String getExecutiveEmployeeId() { return executiveEmployeeId; }
    public void setExecutiveEmployeeId(String executiveEmployeeId) { this.executiveEmployeeId = executiveEmployeeId; }
    public String getExecutiveName() { return executiveName; }
    public void setExecutiveName(String executiveName) { this.executiveName = executiveName; }
    public String getExecutiveEmail() { return executiveEmail; }
    public void setExecutiveEmail(String executiveEmail) { this.executiveEmail = executiveEmail; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getRemarks() { return remarks; }
    public void setRemarks(String remarks) { this.remarks = remarks; }
    public LocalDate getWorkDate() { return workDate; }
    public void setWorkDate(LocalDate workDate) { this.workDate = workDate; }
    public String getSubmittedFileName() { return submittedFileName; }
    public void setSubmittedFileName(String submittedFileName) { this.submittedFileName = submittedFileName; }
    public String getSubmittedContentType() { return submittedContentType; }
    public void setSubmittedContentType(String submittedContentType) { this.submittedContentType = submittedContentType; }
    public Long getSubmittedSize() { return submittedSize; }
    public void setSubmittedSize(Long submittedSize) { this.submittedSize = submittedSize; }
    public String getSubmittedStoragePath() { return submittedStoragePath; }
    public void setSubmittedStoragePath(String submittedStoragePath) { this.submittedStoragePath = submittedStoragePath; }
    public String getAssignedPdfName() { return assignedPdfName; }
    public void setAssignedPdfName(String assignedPdfName) { this.assignedPdfName = assignedPdfName; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getReviewStatus() { return reviewStatus; }
    public void setReviewStatus(String reviewStatus) { this.reviewStatus = reviewStatus; }
    public String getReviewNote() { return reviewNote; }
    public void setReviewNote(String reviewNote) { this.reviewNote = reviewNote; }
    public LocalDateTime getReviewedAt() { return reviewedAt; }
    public void setReviewedAt(LocalDateTime reviewedAt) { this.reviewedAt = reviewedAt; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}
