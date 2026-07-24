package com.aurov.backend.repository;

import com.aurov.backend.entity.AttendanceRecord;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface AttendanceRecordRepository extends JpaRepository<AttendanceRecord, Long> {
    Optional<AttendanceRecord> findByAttendanceId(String attendanceId);
    Optional<AttendanceRecord> findByEmployeeUserIdAndAttendanceDate(Long employeeUserId, LocalDate attendanceDate);
    List<AttendanceRecord> findByAttendanceDateOrderByEmployeeNameAsc(LocalDate attendanceDate);
    List<AttendanceRecord> findByEmployeeUserIdOrderByAttendanceDateDesc(Long employeeUserId);
    List<AttendanceRecord> findByAttendanceDateBetweenOrderByAttendanceDateDescEmployeeNameAsc(LocalDate start, LocalDate end);
}
