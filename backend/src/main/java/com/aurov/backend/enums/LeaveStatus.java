package com.aurov.backend.enums;

public enum LeaveStatus {
    PENDING,
    APPROVED,
    REJECTED,
    HOLD;

    public static LeaveStatus fromAny(String value) {
        if (value == null || value.trim().isEmpty()) {
            return PENDING;
        }

        String normalized = value.trim()
                .toUpperCase()
                .replaceAll("[^A-Z0-9]+", "_")
                .replaceAll("_+", "_")
                .replaceAll("^_|_$", "");

        if (normalized.equals("PENDING_MANAGER") || normalized.equals("PENDING_OPERATION_HEAD") || normalized.equals("PENDING_APPROVAL")) {
            normalized = "PENDING";
        }
        if (normalized.equals("ON_HOLD")) {
            normalized = "HOLD";
        }

        try {
            return LeaveStatus.valueOf(normalized);
        } catch (IllegalArgumentException ex) {
            throw new IllegalArgumentException("Invalid leave status: " + value);
        }
    }

    public String label() {
        switch (this) {
            case APPROVED:
                return "Approved";
            case REJECTED:
                return "Rejected";
            case HOLD:
                return "Hold";
            case PENDING:
            default:
                return "Pending";
        }
    }
}
