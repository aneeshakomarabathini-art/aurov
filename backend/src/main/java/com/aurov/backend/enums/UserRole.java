package com.aurov.backend.enums;

public enum UserRole {
    CUSTOMER,
    OPERATION_HEAD,
    SALES_EXECUTIVE,
    SALES_MANAGER,
    TELE_CALLER,
    TELE_CALLER_MANAGER,
    MARKETING_EXECUTIVE,
    MARKETING_MANAGER,
    HR_ADMINISTRATION,
    ACCOUNTS_FINANCE,
    /** Legacy only: removed from app flow. Kept so old DB rows can be cleaned safely. */
    DEPARTMENT_MANAGER,
    MANAGING_DIRECTOR;

    public static UserRole fromAny(String value) {
        if (value == null || value.trim().isEmpty()) {
            throw new IllegalArgumentException("Role is required");
        }

        String normalized = value.trim()
                .toUpperCase()
                .replace("&", " AND ")
                .replaceAll("[^A-Z0-9]+", "_")
                .replaceAll("_+", "_")
                .replaceAll("^_|_$", "");

        if (normalized.equals("TELECALLER")) normalized = "TELE_CALLER";
        if (normalized.equals("TELECALLER_MANAGER")) normalized = "TELE_CALLER_MANAGER";
        if (normalized.equals("CRM_EXECUTIVE")) normalized = "TELE_CALLER";
        if (normalized.equals("CRM_MANAGER")) normalized = "TELE_CALLER_MANAGER";
        if (normalized.equals("HR_AND_ADMINISTRATION")) normalized = "HR_ADMINISTRATION";
        if (normalized.equals("HR_ADMIN")) normalized = "HR_ADMINISTRATION";
        if (normalized.equals("HR_EXECUTIVE")) normalized = "HR_ADMINISTRATION";
        if (normalized.equals("HR_MANAGER")) normalized = "HR_ADMINISTRATION";
        if (normalized.equals("ACCOUNTS_AND_FINANCE")) normalized = "ACCOUNTS_FINANCE";
        if (normalized.equals("ACCOUNT_AND_FINANCE")) normalized = "ACCOUNTS_FINANCE";
        if (normalized.equals("ACCOUNT_FINANCE")) normalized = "ACCOUNTS_FINANCE";
        if (normalized.equals("ACCOUNTS_EXECUTIVE")) normalized = "ACCOUNTS_FINANCE";
        if (normalized.equals("ACCOUNT_EXECUTIVE")) normalized = "ACCOUNTS_FINANCE";
        if (normalized.equals("MD")) normalized = "MANAGING_DIRECTOR";

        if (normalized.equals("DEPARTMENT_MANAGER")) {
            throw new IllegalArgumentException("Department Manager role has been removed");
        }

        try {
            return UserRole.valueOf(normalized);
        } catch (IllegalArgumentException ex) {
            throw new IllegalArgumentException("Invalid role: " + value);
        }
    }

    /**
     * Staff/admin accounts that must appear in Operations Head / Managing Director
     * employee-management screens. CUSTOMER and legacy DEPARTMENT_MANAGER are not
     * shown or created from the staff employee flow.
     */
    public boolean isEmployeeRole() {
        return this != CUSTOMER && this != DEPARTMENT_MANAGER;
    }
}
