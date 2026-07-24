package com.aurov.backend.entity;

import jakarta.persistence.*;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "sales_work_assignments", indexes = {
        @Index(name = "idx_sales_work_assignment_id", columnList = "assignment_id", unique = true),
        @Index(name = "idx_sales_work_assignment_executive", columnList = "executive_user_id"),
        @Index(name = "idx_sales_work_assignment_manager", columnList = "manager_user_id"),
        @Index(name = "idx_sales_work_assignment_date", columnList = "work_date")
})
public class SalesWorkAssignment {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "assignment_id", nullable = false, unique = true, length = 80)
    private String assignmentId;

    @Column(name = "manager_user_id", nullable = false)
    private Long managerUserId;

    @Column(name = "manager_name", nullable = false, length = 140)
    private String managerName;

    @Column(name = "manager_email", nullable = false, length = 180)
    private String managerEmail;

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
    private String description;

    @Column(length = 40)
    private String priority;

    @Column(name = "due_date", length = 80)
    private String dueDate;

    @Column(name = "work_date", nullable = false)
    private LocalDate workDate;

    @Column(name = "pdf_file_name", nullable = false, length = 260)
    private String pdfFileName;

    @Column(name = "pdf_content_type", length = 120)
    private String pdfContentType;

    @Column(name = "pdf_size")
    private Long pdfSize;

    @Column(name = "pdf_storage_path", nullable = false, length = 1000)
    private String pdfStoragePath;

    @Column(nullable = false, length = 40)
    private String status;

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
    public String getAssignmentId() { return assignmentId; }
    public void setAssignmentId(String assignmentId) { this.assignmentId = assignmentId; }
    public Long getManagerUserId() { return managerUserId; }
    public void setManagerUserId(Long managerUserId) { this.managerUserId = managerUserId; }
    public String getManagerName() { return managerName; }
    public void setManagerName(String managerName) { this.managerName = managerName; }
    public String getManagerEmail() { return managerEmail; }
    public void setManagerEmail(String managerEmail) { this.managerEmail = managerEmail; }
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
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public String getPriority() { return priority; }
    public void setPriority(String priority) { this.priority = priority; }
    public String getDueDate() { return dueDate; }
    public void setDueDate(String dueDate) { this.dueDate = dueDate; }
    public LocalDate getWorkDate() { return workDate; }
    public void setWorkDate(LocalDate workDate) { this.workDate = workDate; }
    public String getPdfFileName() { return pdfFileName; }
    public void setPdfFileName(String pdfFileName) { this.pdfFileName = pdfFileName; }
    public String getPdfContentType() { return pdfContentType; }
    public void setPdfContentType(String pdfContentType) { this.pdfContentType = pdfContentType; }
    public Long getPdfSize() { return pdfSize; }
    public void setPdfSize(Long pdfSize) { this.pdfSize = pdfSize; }
    public String getPdfStoragePath() { return pdfStoragePath; }
    public void setPdfStoragePath(String pdfStoragePath) { this.pdfStoragePath = pdfStoragePath; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}
