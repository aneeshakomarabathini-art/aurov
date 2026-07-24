package com.aurov.backend.entity;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

@Entity
@Table(name = "attendance_records", indexes = {
        @Index(name = "idx_attendance_employee_date", columnList = "employee_user_id,attendance_date", unique = true),
        @Index(name = "idx_attendance_date", columnList = "attendance_date"),
        @Index(name = "idx_attendance_status", columnList = "status")
})
public class AttendanceRecord {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(name = "attendance_id", nullable = false, unique = true, length = 90)
    public String attendanceId;

    @Column(name = "employee_user_id", nullable = false)
    public Long employeeUserId;

    @Column(name = "employee_id", length = 80)
    public String employeeId;

    @Column(name = "employee_name", length = 160)
    public String employeeName;

    @Column(name = "employee_role", length = 80)
    public String employeeRole;

    @Column(length = 120)
    public String department;

    @Column(name = "attendance_date", nullable = false)
    public LocalDate attendanceDate;

    @Column(name = "check_in_time")
    public LocalTime checkInTime;

    @Column(name = "check_out_time")
    public LocalTime checkOutTime;

    @Column(length = 60)
    public String status;

    @Column(name = "source", length = 40)
    public String source;

    @Column(name = "manual_update", nullable = false)
    public boolean manualUpdate;

    @Column(name = "marked_by_user_id")
    public Long markedByUserId;

    @Column(name = "marked_by_name", length = 160)
    public String markedByName;

    @Column(columnDefinition = "TEXT")
    public String remarks;

    @Column(name = "created_at", nullable = false)
    public LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    public LocalDateTime updatedAt;

    @PrePersist
    public void prePersist() {
        LocalDateTime now = LocalDateTime.now();
        createdAt = now;
        updatedAt = now;
    }

    @PreUpdate
    public void preUpdate() {
        updatedAt = LocalDateTime.now();
    }
}
