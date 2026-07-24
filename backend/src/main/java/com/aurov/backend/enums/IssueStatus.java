package com.aurov.backend.enums;

public enum IssueStatus {
    OPEN,
    IN_PROGRESS,
    REPLIED,
    RESOLVED,
    CLOSED;

    public static IssueStatus fromAny(String value) {
        if (value == null || value.trim().isEmpty()) {
            return OPEN;
        }

        String normalized = value.trim()
                .toUpperCase()
                .replaceAll("[^A-Z0-9]+", "_")
                .replaceAll("_+", "_")
                .replaceAll("^_|_$", "");

        if (normalized.equals("PROGRESS") || normalized.equals("WORKING") || normalized.equals("INPROGRESS")) {
            return IN_PROGRESS;
        }
        if (normalized.equals("REPLY")) {
            return REPLIED;
        }
        if (normalized.equals("DONE")) {
            return RESOLVED;
        }

        try {
            return IssueStatus.valueOf(normalized);
        } catch (IllegalArgumentException ex) {
            throw new IllegalArgumentException("Invalid issue status: " + value);
        }
    }

    public String label() {
        switch (this) {
            case IN_PROGRESS:
                return "In Progress";
            case REPLIED:
                return "Replied";
            case RESOLVED:
                return "Resolved";
            case CLOSED:
                return "Closed";
            case OPEN:
            default:
                return "Open";
        }
    }
}
