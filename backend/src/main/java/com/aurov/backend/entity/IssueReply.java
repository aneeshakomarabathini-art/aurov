package com.aurov.backend.entity;

import com.aurov.backend.enums.IssueStatus;
import com.aurov.backend.enums.UserRole;
import jakarta.persistence.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "issue_replies", indexes = {
        @Index(name = "idx_issue_replies_reply_id", columnList = "reply_id", unique = true),
        @Index(name = "idx_issue_replies_issue_id", columnList = "issue_id"),
        @Index(name = "idx_issue_replies_sender", columnList = "sender_user_id")
})
public class IssueReply {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "reply_id", nullable = false, unique = true, length = 70)
    private String replyId;

    @Column(name = "issue_id", nullable = false, length = 60)
    private String issueId;

    @Column(name = "sender_user_id", nullable = false)
    private Long senderUserId;

    @Column(name = "sender_name", nullable = false, length = 140)
    private String senderName;

    @Column(name = "sender_email", length = 160)
    private String senderEmail;

    @Enumerated(EnumType.STRING)
    @Column(name = "sender_role", nullable = false, length = 50)
    private UserRole senderRole;

    @Lob
    @Column(nullable = false, columnDefinition = "TEXT")
    private String message;

    @Enumerated(EnumType.STRING)
    @Column(name = "status_snapshot", length = 40)
    private IssueStatus statusSnapshot;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @PrePersist
    public void prePersist() {
        if (createdAt == null) {
            createdAt = LocalDateTime.now();
        }
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getReplyId() { return replyId; }
    public void setReplyId(String replyId) { this.replyId = replyId; }

    public String getIssueId() { return issueId; }
    public void setIssueId(String issueId) { this.issueId = issueId; }

    public Long getSenderUserId() { return senderUserId; }
    public void setSenderUserId(Long senderUserId) { this.senderUserId = senderUserId; }

    public String getSenderName() { return senderName; }
    public void setSenderName(String senderName) { this.senderName = senderName; }

    public String getSenderEmail() { return senderEmail; }
    public void setSenderEmail(String senderEmail) { this.senderEmail = senderEmail; }

    public UserRole getSenderRole() { return senderRole; }
    public void setSenderRole(UserRole senderRole) { this.senderRole = senderRole; }

    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }

    public IssueStatus getStatusSnapshot() { return statusSnapshot; }
    public void setStatusSnapshot(IssueStatus statusSnapshot) { this.statusSnapshot = statusSnapshot; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
}
