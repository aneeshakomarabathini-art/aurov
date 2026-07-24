package com.aurov.backend.enums;

public enum LeaveApproverType {
    MANAGER,
    OPERATION_HEAD;

    public String label() {
        return this == MANAGER ? "Manager" : "Operations Head";
    }
}
