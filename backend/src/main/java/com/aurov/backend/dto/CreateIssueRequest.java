package com.aurov.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class CreateIssueRequest {
    private String category;
    private String priority;
    private String target;
    private String sendTo;

    @NotBlank(message = "Issue title is required")
    @Size(max = 180, message = "Issue title must be below 180 characters")
    private String title;

    private String subject;

    @NotBlank(message = "Issue message is required")
    @Size(max = 5000, message = "Issue message must be below 5000 characters")
    private String message;

    private String description;
    private String bookingId;
    private String bookingTitle;

    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }

    public String getPriority() { return priority; }
    public void setPriority(String priority) { this.priority = priority; }

    public String getTarget() { return target; }
    public void setTarget(String target) { this.target = target; }

    public String getSendTo() { return sendTo; }
    public void setSendTo(String sendTo) { this.sendTo = sendTo; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getSubject() { return subject; }
    public void setSubject(String subject) { this.subject = subject; }

    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public String getBookingId() { return bookingId; }
    public void setBookingId(String bookingId) { this.bookingId = bookingId; }

    public String getBookingTitle() { return bookingTitle; }
    public void setBookingTitle(String bookingTitle) { this.bookingTitle = bookingTitle; }
}
