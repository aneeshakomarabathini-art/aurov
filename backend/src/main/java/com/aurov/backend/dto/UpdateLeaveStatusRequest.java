package com.aurov.backend.dto;

import jakarta.validation.constraints.NotBlank;

public class UpdateLeaveStatusRequest {
    @NotBlank(message = "Status is required")
    private String status;

    private String note;
    private String reply;
    private String managerNote;

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getNote() { return note; }
    public void setNote(String note) { this.note = note; }

    public String getReply() { return reply; }
    public void setReply(String reply) { this.reply = reply; }

    public String getManagerNote() { return managerNote; }
    public void setManagerNote(String managerNote) { this.managerNote = managerNote; }
}
