package com.aurov.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class CreateLeaveRequest {
    private String leaveType;
    private String type;

    @NotBlank(message = "From date is required")
    private String fromDate;

    private String startDate;

    @NotBlank(message = "To date is required")
    private String toDate;

    private String endDate;

    @NotBlank(message = "Leave reason is required")
    @Size(max = 2000, message = "Leave reason must be below 2000 characters")
    private String reason;

    private String message;

    public String getLeaveType() { return leaveType; }
    public void setLeaveType(String leaveType) { this.leaveType = leaveType; }

    public String getType() { return type; }
    public void setType(String type) { this.type = type; }

    public String getFromDate() { return fromDate; }
    public void setFromDate(String fromDate) { this.fromDate = fromDate; }

    public String getStartDate() { return startDate; }
    public void setStartDate(String startDate) { this.startDate = startDate; }

    public String getToDate() { return toDate; }
    public void setToDate(String toDate) { this.toDate = toDate; }

    public String getEndDate() { return endDate; }
    public void setEndDate(String endDate) { this.endDate = endDate; }

    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }

    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }
}
