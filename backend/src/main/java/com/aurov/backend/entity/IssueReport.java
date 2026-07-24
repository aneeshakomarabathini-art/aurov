package com.aurov.backend.entity;

import com.aurov.backend.enums.IssueStatus;
import com.aurov.backend.enums.IssueTarget;
import com.aurov.backend.enums.UserRole;
import jakarta.persistence.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "issue_reports", indexes = {
        @Index(name = "idx_issue_reports_issue_id", columnList = "issue_id", unique = true),
        @Index(name = "idx_issue_reports_reporter", columnList = "reporter_user_id"),
        @Index(name = "idx_issue_reports_recipient", columnList = "recipient_user_id"),
        @Index(name = "idx_issue_reports_target", columnList = "target"),
        @Index(name = "idx_issue_reports_manager_role", columnList = "manager_role")
})
public class IssueReport {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "issue_id", nullable = false, unique = true, length = 60)
    private String issueId;

    @Column(name = "reporter_user_id", nullable = false)
    private Long reporterUserId;

    @Column(name = "reporter_name", nullable = false, length = 140)
    private String reporterName;

    @Column(name = "reporter_email", nullable = false, length = 160)
    private String reporterEmail;

    @Column(name = "reporter_mobile", length = 30)
    private String reporterMobile;

    @Column(name = "employee_id", length = 60)
    private String employeeId;

    @Enumerated(EnumType.STRING)
    @Column(name = "reporter_role", nullable = false, length = 50)
    private UserRole reporterRole;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private IssueTarget target;

    @Enumerated(EnumType.STRING)
    @Column(name = "manager_role", length = 50)
    private UserRole managerRole;

    @Column(name = "recipient_user_id")
    private Long recipientUserId;

    @Column(name = "reporter_unread_count", nullable = false, columnDefinition = "INT NOT NULL DEFAULT 0")
    private int reporterUnreadCount;

    @Column(name = "recipient_unread_count", nullable = false, columnDefinition = "INT NOT NULL DEFAULT 0")
    private int recipientUnreadCount;

    @Column(length = 120)
    private String category;

    @Column(length = 40)
    private String priority;

    @Column(nullable = false, length = 180)
    private String title;

    @Lob
    @Column(nullable = false, columnDefinition = "TEXT")
    private String message;

    @Column(name = "booking_id", length = 80)
    private String bookingId;

    @Column(name = "booking_title", length = 180)
    private String bookingTitle;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 40)
    private IssueStatus status;

    @Lob
    @Column(columnDefinition = "TEXT")
    private String reply;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    public void prePersist() {
        LocalDateTime now = LocalDateTime.now();
        createdAt = now;
        updatedAt = now;
        if (reporterUnreadCount < 0) reporterUnreadCount = 0;
        if (recipientUnreadCount < 0) recipientUnreadCount = 0;
    }

    @PreUpdate
    public void preUpdate() {
        updatedAt = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getIssueId() { return issueId; }
    public void setIssueId(String issueId) { this.issueId = issueId; }

    public Long getReporterUserId() { return reporterUserId; }
    public void setReporterUserId(Long reporterUserId) { this.reporterUserId = reporterUserId; }

    public String getReporterName() { return reporterName; }
    public void setReporterName(String reporterName) { this.reporterName = reporterName; }

    public String getReporterEmail() { return reporterEmail; }
    public void setReporterEmail(String reporterEmail) { this.reporterEmail = reporterEmail; }

    public String getReporterMobile() { return reporterMobile; }
    public void setReporterMobile(String reporterMobile) { this.reporterMobile = reporterMobile; }

    public String getEmployeeId() { return employeeId; }
    public void setEmployeeId(String employeeId) { this.employeeId = employeeId; }

    public UserRole getReporterRole() { return reporterRole; }
    public void setReporterRole(UserRole reporterRole) { this.reporterRole = reporterRole; }

    public IssueTarget getTarget() { return target; }
    public void setTarget(IssueTarget target) { this.target = target; }

    public UserRole getManagerRole() { return managerRole; }
    public void setManagerRole(UserRole managerRole) { this.managerRole = managerRole; }

    public Long getRecipientUserId() { return recipientUserId; }
    public void setRecipientUserId(Long recipientUserId) { this.recipientUserId = recipientUserId; }

    public int getReporterUnreadCount() { return reporterUnreadCount; }
    public void setReporterUnreadCount(int reporterUnreadCount) { this.reporterUnreadCount = Math.max(0, reporterUnreadCount); }

    public int getRecipientUnreadCount() { return recipientUnreadCount; }
    public void setRecipientUnreadCount(int recipientUnreadCount) { this.recipientUnreadCount = Math.max(0, recipientUnreadCount); }

    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }

    public String getPriority() { return priority; }
    public void setPriority(String priority) { this.priority = priority; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }

    public String getBookingId() { return bookingId; }
    public void setBookingId(String bookingId) { this.bookingId = bookingId; }

    public String getBookingTitle() { return bookingTitle; }
    public void setBookingTitle(String bookingTitle) { this.bookingTitle = bookingTitle; }

    public IssueStatus getStatus() { return status; }
    public void setStatus(IssueStatus status) { this.status = status; }

    public String getReply() { return reply; }
    public void setReply(String reply) { this.reply = reply; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}
