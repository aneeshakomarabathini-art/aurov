package com.aurov.backend.dto;

import jakarta.validation.constraints.NotBlank;

public class UpdateIssueStatusRequest {
    @NotBlank(message = "Status is required")
    private String status;

    private String reply;
    private String note;

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getReply() { return reply; }
    public void setReply(String reply) { this.reply = reply; }

    public String getNote() { return note; }
    public void setNote(String note) { this.note = note; }
}
