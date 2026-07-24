package com.aurov.backend.enums;

public enum IssueTarget {
    MANAGER,
    ADMIN,
    HR;

    public static IssueTarget fromAny(String value, UserRole reporterRole) {
        if (reporterRole == UserRole.CUSTOMER) {
            return ADMIN;
        }

        if (value == null || value.trim().isEmpty()) {
            return MANAGER;
        }

        String normalized = value.trim()
                .toUpperCase()
                .replaceAll("[^A-Z0-9]+", "_")
                .replaceAll("_+", "_")
                .replaceAll("^_|_$", "");

        if (normalized.equals("TO_ADMIN") || normalized.equals("ADMIN") || normalized.equals("OPERATION_HEAD") || normalized.equals("OPERATIONS_HEAD")) {
            return ADMIN;
        }

        if (normalized.equals("TO_HR") || normalized.equals("HR") || normalized.equals("HUMAN_RESOURCES")
                || normalized.equals("HR_ADMIN") || normalized.equals("HR_ADMINISTRATION")) {
            return HR;
        }

        if (normalized.equals("TO_MANAGER") || normalized.equals("MANAGER") || normalized.equals("MY_MANAGER")) {
            return MANAGER;
        }

        throw new IllegalArgumentException("Invalid issue target: " + value);
    }
}
