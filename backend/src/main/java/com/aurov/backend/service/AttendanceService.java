package com.aurov.backend.service;

import com.aurov.backend.entity.AttendanceRecord;
import com.aurov.backend.entity.LeaveRequest;
import com.aurov.backend.entity.UserAccount;
import com.aurov.backend.enums.LeaveStatus;
import com.aurov.backend.enums.UserRole;
import com.aurov.backend.enums.UserStatus;
import com.aurov.backend.repository.AttendanceRecordRepository;
import com.aurov.backend.repository.LeaveRequestRepository;
import com.aurov.backend.repository.UserAccountRepository;
import org.springframework.stereotype.Service;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeFormatterBuilder;
import java.time.temporal.ChronoField;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class AttendanceService {
    private static final ZoneId IST = ZoneId.of("Asia/Kolkata");
    private static final LocalTime REGULAR_TIME = LocalTime.of(9, 30);
    private static final LocalTime BUFFER_TIME = LocalTime.of(9, 45);

    // Production rule: self check-in closes at 09:45 AM IST. HR/Operations can mark attendance manually.
    private static final boolean DEV_ALLOW_ANYTIME_CHECKIN = false;
    private static final DateTimeFormatter TIME_DISPLAY = DateTimeFormatter.ofPattern("hh:mm a", Locale.ENGLISH);
    private static final DateTimeFormatter TIME_PARSE = new DateTimeFormatterBuilder()
            .parseCaseInsensitive()
            .appendPattern("h[:mm][ ]a")
            .parseDefaulting(ChronoField.MINUTE_OF_HOUR, 0)
            .toFormatter(Locale.ENGLISH);

    private final AttendanceRecordRepository attendanceRepository;
    private final UserAccountRepository userRepository;
    private final LeaveRequestRepository leaveRepository;
    private final AuthService authService;

    public AttendanceService(AttendanceRecordRepository attendanceRepository,
                             UserAccountRepository userRepository,
                             LeaveRequestRepository leaveRepository,
                             AuthService authService) {
        this.attendanceRepository = attendanceRepository;
        this.userRepository = userRepository;
        this.leaveRepository = leaveRepository;
        this.authService = authService;
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listAttendance(String authorization, String date, String startDate, String endDate) {
        UserAccount current = authService.currentUserFromAuthorization(authorization);
        requireHrViewer(current);

        if (!blank(startDate) || !blank(endDate)) {
            LocalDate start = parseDate(startDate, todayIst());
            LocalDate end = parseDate(endDate, start);
            return attendanceRepository.findByAttendanceDateBetweenOrderByAttendanceDateDescEmployeeNameAsc(start, end)
                    .stream()
                    .map(this::recordMap)
                    .collect(Collectors.toList());
        }

        LocalDate targetDate = parseDate(date, todayIst());
        return fullDayRows(targetDate);
    }


    /**
     * Extra historical feature used by Operation Head/HR/MD. Existing today attendance APIs remain unchanged.
     */
    @Transactional
    public Map<String, Object> monthlyAttendance(String authorization, Integer year, Integer month) {
        UserAccount current = authService.currentUserFromAuthorization(authorization);
        requireHrViewer(current);

        YearMonth currentMonth = YearMonth.from(todayIst());
        int safeYear = year == null ? currentMonth.getYear() : year;
        int safeMonth = month == null ? currentMonth.getMonthValue() : month;
        YearMonth selected;
        try {
            selected = YearMonth.of(safeYear, safeMonth);
        } catch (Exception ex) {
            throw new IllegalArgumentException("Invalid attendance month.");
        }
        if (selected.isAfter(currentMonth)) {
            throw new IllegalArgumentException("Future attendance months are not available.");
        }

        LocalDate start = selected.atDay(1);
        LocalDate end = selected.equals(currentMonth) ? todayIst() : selected.atEndOfMonth();
        List<Map<String, Object>> days = new ArrayList<>();

        int workingDays = 0;
        int daysWithRecords = 0;
        int totalPresent = 0;
        int totalLate = 0;
        int totalAbsent = 0;
        int totalLeave = 0;

        for (LocalDate date = start; !date.isAfter(end); date = date.plusDays(1)) {
            boolean workingDay = isWorkingDay(date);
            if (workingDay) workingDays++;

            List<AttendanceRecord> stored = attendanceRepository.findByAttendanceDateOrderByEmployeeNameAsc(date);
            List<LeaveRequest> leaves = approvedLeavesForDate(date);
            boolean hasActivity = !stored.isEmpty() || !leaves.isEmpty();

            if (workingDay && hasActivity && date.isBefore(todayIst())) {
                finalizeDay(date, true);
                stored = attendanceRepository.findByAttendanceDateOrderByEmployeeNameAsc(date);
            } else if (workingDay && date.equals(todayIst()) && !LocalTime.now(IST).isBefore(BUFFER_TIME)) {
                finalizeDay(date, false);
                stored = attendanceRepository.findByAttendanceDateOrderByEmployeeNameAsc(date);
            }

            List<Map<String, Object>> rows = !workingDay && stored.isEmpty()
                    ? List.of()
                    : date.equals(todayIst())
                        ? enrichWithLeaveDetails(fullDayRows(date), leaves)
                        : enrichWithLeaveDetails(stored.stream().map(this::recordMap).collect(Collectors.toList()), leaves);
            Map<String, Integer> counts = attendanceCounts(rows);
            boolean dataAvailable = !stored.isEmpty() || date.equals(todayIst());
            if (dataAvailable) daysWithRecords++;

            totalPresent += counts.get("present");
            totalLate += counts.get("late");
            totalAbsent += counts.get("absent");
            totalLeave += counts.get("onLeave");

            Map<String, Object> day = new LinkedHashMap<>();
            day.put("date", date);
            day.put("dateKey", date.toString());
            day.put("dayName", date.getDayOfWeek().name());
            day.put("workingDay", workingDay);
            day.put("weeklyOff", !workingDay);
            day.put("dataAvailable", dataAvailable);
            day.put("finalized", dataAvailable && rows.stream().noneMatch(row -> {
                String status = clean(row.get("status"), "").toLowerCase(Locale.ROOT);
                return status.contains("not marked") || status.contains("check-in closed");
            }));
            day.put("counts", counts);
            days.add(day);
        }

        Collections.reverse(days);
        int attended = totalPresent + totalLate;
        int accountable = attended + totalAbsent;
        double attendanceRate = accountable == 0 ? 0.0 : Math.round((attended * 10000.0) / accountable) / 100.0;

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("workingDays", workingDays);
        summary.put("daysWithRecords", daysWithRecords);
        summary.put("present", totalPresent);
        summary.put("late", totalLate);
        summary.put("absent", totalAbsent);
        summary.put("onLeave", totalLeave);
        summary.put("attendanceRate", attendanceRate);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("year", selected.getYear());
        result.put("month", selected.getMonthValue());
        result.put("monthKey", selected.toString());
        result.put("monthLabel", selected.getMonth().name());
        result.put("startDate", start);
        result.put("endDate", end);
        result.put("summary", summary);
        result.put("days", days);
        return result;
    }

    @Transactional
    public Map<String, Object> dailyAttendanceHistory(String authorization, String dateValue) {
        UserAccount current = authService.currentUserFromAuthorization(authorization);
        requireHrViewer(current);
        LocalDate date = parseDate(dateValue, todayIst());
        if (date.isAfter(todayIst())) {
            throw new IllegalArgumentException("Future attendance dates are not available.");
        }

        List<AttendanceRecord> stored = attendanceRepository.findByAttendanceDateOrderByEmployeeNameAsc(date);
        List<LeaveRequest> leaves = approvedLeavesForDate(date);
        boolean hasActivity = !stored.isEmpty() || !leaves.isEmpty();
        if (isWorkingDay(date) && date.isBefore(todayIst()) && hasActivity) {
            finalizeDay(date, true);
            stored = attendanceRepository.findByAttendanceDateOrderByEmployeeNameAsc(date);
        } else if (isWorkingDay(date) && date.equals(todayIst()) && !LocalTime.now(IST).isBefore(BUFFER_TIME)) {
            finalizeDay(date, false);
            stored = attendanceRepository.findByAttendanceDateOrderByEmployeeNameAsc(date);
        }

        List<Map<String, Object>> rows = !isWorkingDay(date) && stored.isEmpty()
                ? List.of()
                : date.equals(todayIst())
                    ? enrichWithLeaveDetails(fullDayRows(date), leaves)
                    : enrichWithLeaveDetails(stored.stream().map(this::recordMap).collect(Collectors.toList()), leaves);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("date", date);
        result.put("dateKey", date.toString());
        result.put("dayName", date.getDayOfWeek().name());
        result.put("workingDay", isWorkingDay(date));
        result.put("weeklyOff", !isWorkingDay(date));
        result.put("dataAvailable", !stored.isEmpty() || date.equals(todayIst()));
        result.put("counts", attendanceCounts(rows));
        result.put("rows", rows);
        return result;
    }

    @Scheduled(
            fixedDelayString = "${app.attendance.finalize-ms:300000}",
            initialDelayString = "${app.attendance.finalize-initial-delay-ms:30000}"
    )
    @Transactional
    public void finalizeCurrentAttendanceDay() {
        LocalDate today = todayIst();
        LocalTime now = LocalTime.now(IST);
        if (isWorkingDay(today) && !now.isBefore(BUFFER_TIME)) {
            finalizeDay(today, false);
        }
    }

    private void finalizeDay(LocalDate date, boolean requireActivity) {
        if (date == null || date.isAfter(todayIst()) || !isWorkingDay(date)) return;

        List<AttendanceRecord> stored = attendanceRepository.findByAttendanceDateOrderByEmployeeNameAsc(date);
        List<LeaveRequest> leaves = approvedLeavesForDate(date);
        if (requireActivity && stored.isEmpty() && leaves.isEmpty()) return;

        Map<Long, AttendanceRecord> existing = stored.stream()
                .collect(Collectors.toMap(r -> r.employeeUserId, r -> r, (a, b) -> a, LinkedHashMap::new));
        Map<Long, LeaveRequest> leaveByEmployee = leaves.stream()
                .collect(Collectors.toMap(LeaveRequest::getRequesterUserId, leave -> leave, (a, b) -> a, LinkedHashMap::new));

        List<AttendanceRecord> updates = new ArrayList<>();
        for (UserAccount employee : eligibleEmployeesForDate(date)) {
            AttendanceRecord record = existing.get(employee.getId());
            LeaveRequest leave = leaveByEmployee.get(employee.getId());
            if (record == null) record = newRecordFor(employee, date);

            String status = clean(record.status, "Not Marked").toLowerCase(Locale.ROOT);
            boolean systemPending = status.contains("not marked") || status.contains("check-in closed")
                    || ("SYSTEM_FINALIZED".equals(record.source) && leave != null);
            if (!systemPending && record.id != null) continue;

            if (leave != null) {
                record.status = "On Leave";
                record.source = "SYSTEM_LEAVE";
                record.remarks = "Approved " + clean(leave.getLeaveType(), "leave") + " (" + clean(leave.getLeaveId(), "leave") + ").";
            } else {
                record.status = "Absent";
                record.source = "SYSTEM_FINALIZED";
                record.remarks = "Automatically finalized after the daily check-in window closed.";
            }
            record.manualUpdate = false;
            record.markedByUserId = null;
            record.markedByName = "System";
            updates.add(record);
        }
        if (!updates.isEmpty()) attendanceRepository.saveAll(updates);
    }

    private List<UserAccount> eligibleEmployeesForDate(LocalDate date) {
        return eligibleEmployees().stream()
                .filter(employee -> employee.getCreatedAt() == null || !employee.getCreatedAt().toLocalDate().isAfter(date))
                .collect(Collectors.toList());
    }

    private List<LeaveRequest> approvedLeavesForDate(LocalDate date) {
        return leaveRepository.findByStatusInOrderByCreatedAtDesc(List.of(LeaveStatus.APPROVED)).stream()
                .filter(leave -> leave.getFromDate() != null && leave.getToDate() != null)
                .filter(leave -> !date.isBefore(leave.getFromDate()) && !date.isAfter(leave.getToDate()))
                .collect(Collectors.toList());
    }

    private List<Map<String, Object>> enrichWithLeaveDetails(List<Map<String, Object>> rows, List<LeaveRequest> leaves) {
        Map<Long, LeaveRequest> leaveByEmployee = leaves.stream()
                .collect(Collectors.toMap(LeaveRequest::getRequesterUserId, leave -> leave, (a, b) -> a, LinkedHashMap::new));
        List<Map<String, Object>> result = new ArrayList<>();
        for (Map<String, Object> original : rows) {
            Map<String, Object> row = new LinkedHashMap<>(original);
            Long userId = longValue(row.get("employeeUserId"));
            LeaveRequest leave = userId == null ? null : leaveByEmployee.get(userId);
            if (leave != null) {
                row.put("leaveId", leave.getLeaveId());
                row.put("leaveType", leave.getLeaveType());
                row.put("leaveFromDate", leave.getFromDate());
                row.put("leaveToDate", leave.getToDate());
                row.put("leaveReason", leave.getReason());
                row.put("approvedBy", clean(leave.getReviewedByName(), leave.getApproverName()));
                String status = clean(row.get("status"), "").toLowerCase(Locale.ROOT);
                if (status.contains("not marked") || status.contains("check-in closed")) row.put("status", "On Leave");
            }
            result.add(row);
        }
        return result;
    }

    private Map<String, Integer> attendanceCounts(List<Map<String, Object>> rows) {
        int present = 0, late = 0, absent = 0, onLeave = 0, notMarked = 0;
        for (Map<String, Object> row : rows) {
            String status = clean(row.get("status"), "").toLowerCase(Locale.ROOT);
            if (status.contains("late")) late++;
            else if (status.contains("present")) present++;
            else if (status.contains("leave")) onLeave++;
            else if (status.contains("absent") || status.contains("check-in closed")) absent++;
            else notMarked++;
        }
        Map<String, Integer> counts = new LinkedHashMap<>();
        counts.put("total", rows.size());
        counts.put("present", present);
        counts.put("late", late);
        counts.put("absent", absent);
        counts.put("onLeave", onLeave);
        counts.put("notMarked", notMarked);
        return counts;
    }

    private boolean isWorkingDay(LocalDate date) {
        return date != null && date.getDayOfWeek() != DayOfWeek.SUNDAY;
    }

    private Long longValue(Object value) {
        if (value == null) return null;
        if (value instanceof Number number) return number.longValue();
        try { return Long.parseLong(String.valueOf(value)); }
        catch (Exception ex) { return null; }
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> myAttendance(String authorization) {
        UserAccount current = authService.currentUserFromAuthorization(authorization);
        if (current.getRole() == UserRole.CUSTOMER) {
            throw new IllegalArgumentException("Only employees can view attendance.");
        }
        return attendanceRepository.findByEmployeeUserIdOrderByAttendanceDateDesc(current.getId())
                .stream()
                .map(this::recordMap)
                .collect(Collectors.toList());
    }

    @Transactional
    public Map<String, Object> selfCheckIn(String authorization) {
        UserAccount current = authService.currentUserFromAuthorization(authorization);
        validateEmployeeForAttendance(current);

        LocalDate date = todayIst();
        LocalTime now = LocalTime.now(IST).withSecond(0).withNano(0);
        if (!DEV_ALLOW_ANYTIME_CHECKIN && now.isAfter(BUFFER_TIME)) {
            throw new IllegalArgumentException("Daily check-in is closed after 09:45 AM. Please contact HR for manual attendance.");
        }

        AttendanceRecord record = attendanceRepository
                .findByEmployeeUserIdAndAttendanceDate(current.getId(), date)
                .orElseGet(() -> newRecordFor(current, date));

        if (record.checkInTime == null) {
            record.checkInTime = now;
        }
        record.status = now.isAfter(REGULAR_TIME) ? "Late" : "Present";
        record.source = "SELF";
        record.manualUpdate = false;
        record.markedByUserId = current.getId();
        record.markedByName = current.getFullName();
        record.remarks = appendRemark(record.remarks, "Employee self check-in.", current.getFullName());
        return recordMap(attendanceRepository.save(record));
    }

    @Transactional
    public Map<String, Object> selfCheckOut(String authorization) {
        UserAccount current = authService.currentUserFromAuthorization(authorization);
        validateEmployeeForAttendance(current);

        LocalDate date = todayIst();
        AttendanceRecord record = attendanceRepository
                .findByEmployeeUserIdAndAttendanceDate(current.getId(), date)
                .orElseThrow(() -> new IllegalArgumentException("Check-in is required before check-out."));
        record.checkOutTime = LocalTime.now(IST).withSecond(0).withNano(0);
        record.remarks = appendRemark(record.remarks, "Employee self check-out.", current.getFullName());
        return recordMap(attendanceRepository.save(record));
    }

    @Transactional
    public Map<String, Object> manualMark(String authorization, Map<String, Object> payload) {
        UserAccount marker = authService.currentUserFromAuthorization(authorization);
        requireHrEditor(marker);

        UserAccount employee = resolveEmployee(payload);
        validateEmployeeForAttendance(employee);

        LocalDate date = parseDate(first(payload, "dateKey", "date", "attendanceDate"), todayIst());
        AttendanceRecord record = attendanceRepository
                .findByEmployeeUserIdAndAttendanceDate(employee.getId(), date)
                .orElseGet(() -> newRecordFor(employee, date));

        String status = clean(first(payload, "status", "attendanceStatus"), "Present");
        record.status = normalizeStatus(status);
        record.checkInTime = parseTime(first(payload, "checkIn", "inTime", "checkInTime"), defaultCheckIn(record.status));
        record.checkOutTime = parseTime(first(payload, "checkOut", "outTime", "checkOutTime"), record.checkOutTime);
        record.source = "HR_MANUAL";
        record.manualUpdate = true;
        record.markedByUserId = marker.getId();
        record.markedByName = marker.getFullName();
        record.remarks = appendRemark(record.remarks, clean(first(payload, "remarks", "notes", "reason"), "Manual HR attendance update."), marker.getFullName());
        return recordMap(attendanceRepository.save(record));
    }

    private List<Map<String, Object>> fullDayRows(LocalDate date) {
        Map<Long, AttendanceRecord> existing = attendanceRepository.findByAttendanceDateOrderByEmployeeNameAsc(date)
                .stream()
                .collect(Collectors.toMap(r -> r.employeeUserId, r -> r, (a, b) -> a, LinkedHashMap::new));

        List<UserAccount> employees = eligibleEmployees();
        List<Map<String, Object>> rows = new ArrayList<>();
        for (UserAccount employee : employees) {
            AttendanceRecord record = existing.get(employee.getId());
            if (record != null) rows.add(recordMap(record));
            else rows.add(emptyRow(employee, date));
        }
        return rows;
    }

    private List<UserAccount> eligibleEmployees() {
        List<UserRole> roles = Arrays.stream(UserRole.values())
                .filter(UserRole::isEmployeeRole)
                .filter(role -> role != UserRole.MANAGING_DIRECTOR)
                .collect(Collectors.toList());
        return userRepository.findByRoleInAndStatusOrderByCreatedAtDesc(roles, UserStatus.ACTIVE);
    }

    private AttendanceRecord newRecordFor(UserAccount employee, LocalDate date) {
        AttendanceRecord record = new AttendanceRecord();
        record.attendanceId = "ATT-" + date.toString().replace("-", "") + "-" + employee.getId();
        record.employeeUserId = employee.getId();
        record.employeeId = clean(employee.getEmployeeId(), String.valueOf(employee.getId()));
        record.employeeName = clean(employee.getFullName(), "Employee");
        record.employeeRole = employee.getRole().name();
        record.department = clean(employee.getDepartment(), roleDisplayName(employee.getRole()));
        record.attendanceDate = date;
        record.status = "Not Marked";
        record.source = "SYSTEM";
        return record;
    }

    private Map<String, Object> emptyRow(UserAccount employee, LocalDate date) {
        Map<String, Object> map = baseEmployeeMap(employee, date);
        map.put("id", "ATT-" + date.toString().replace("-", "") + "-" + employee.getId());
        map.put("attendanceId", map.get("id"));
        map.put("status", isCheckInOpen(date) ? "Not Marked" : "Check-in Closed");
        map.put("checkIn", "--");
        map.put("checkOut", "--");
        map.put("inTime", "--");
        map.put("outTime", "--");
        map.put("source", "SYSTEM");
        map.put("manualUpdate", false);
        map.put("checkInAllowed", isCheckInOpen(date));
        map.put("canManualEdit", true);
        map.put("regularTime", "09:30 AM");
        map.put("bufferTime", "09:45 AM");
        return map;
    }

    private Map<String, Object> recordMap(AttendanceRecord record) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", record.attendanceId);
        map.put("attendanceId", record.attendanceId);
        map.put("dbId", record.id);
        map.put("employeeUserId", record.employeeUserId);
        map.put("userId", record.employeeUserId);
        map.put("employeeId", record.employeeId);
        map.put("staffId", record.employeeId);
        map.put("employeeName", record.employeeName);
        map.put("name", record.employeeName);
        map.put("role", record.employeeRole);
        map.put("employeeRole", record.employeeRole);
        map.put("department", record.department);
        map.put("date", record.attendanceDate);
        map.put("dateKey", record.attendanceDate == null ? "" : record.attendanceDate.toString());
        map.put("attendanceDate", record.attendanceDate);
        map.put("status", clean(record.status, "Not Marked"));
        map.put("checkIn", record.checkInTime == null ? "--" : record.checkInTime.format(TIME_DISPLAY));
        map.put("checkOut", record.checkOutTime == null ? "--" : record.checkOutTime.format(TIME_DISPLAY));
        map.put("inTime", map.get("checkIn"));
        map.put("outTime", map.get("checkOut"));
        map.put("source", record.source);
        map.put("manualUpdate", record.manualUpdate);
        map.put("markedByUserId", record.markedByUserId);
        map.put("markedByName", record.markedByName);
        map.put("remarks", record.remarks);
        map.put("checkInAllowed", isCheckInOpen(record.attendanceDate));
        map.put("canManualEdit", true);
        map.put("regularTime", "09:30 AM");
        map.put("bufferTime", "09:45 AM");
        map.put("createdAt", record.createdAt);
        map.put("updatedAt", record.updatedAt);
        return map;
    }

    private Map<String, Object> baseEmployeeMap(UserAccount employee, LocalDate date) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("employeeUserId", employee.getId());
        map.put("userId", employee.getId());
        map.put("employeeId", clean(employee.getEmployeeId(), String.valueOf(employee.getId())));
        map.put("staffId", clean(employee.getEmployeeId(), String.valueOf(employee.getId())));
        map.put("employeeName", clean(employee.getFullName(), "Employee"));
        map.put("name", clean(employee.getFullName(), "Employee"));
        map.put("role", employee.getRole().name());
        map.put("employeeRole", employee.getRole().name());
        map.put("department", clean(employee.getDepartment(), roleDisplayName(employee.getRole())));
        map.put("date", date);
        map.put("dateKey", date.toString());
        map.put("attendanceDate", date);
        return map;
    }

    private UserAccount resolveEmployee(Map<String, Object> payload) {
        String raw = clean(first(payload, "employeeUserId", "userId", "employeeId", "staffId", "executiveId"), "");
        if (blank(raw)) throw new IllegalArgumentException("Employee is required for manual attendance.");
        if (raw.matches("\\d+")) {
            Optional<UserAccount> byId = userRepository.findById(Long.parseLong(raw));
            if (byId.isPresent()) return byId.get();
        }
        String target = raw.trim();
        return eligibleEmployees().stream()
                .filter(user -> target.equalsIgnoreCase(clean(user.getEmployeeId(), ""))
                        || target.equalsIgnoreCase(clean(user.getEmail(), ""))
                        || target.equalsIgnoreCase(String.valueOf(user.getId())))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Employee not found for attendance."));
    }

    private void validateEmployeeForAttendance(UserAccount user) {
        if (user == null || user.getRole() == null || !user.getRole().isEmployeeRole() || user.getRole() == UserRole.MANAGING_DIRECTOR) {
            throw new IllegalArgumentException("Attendance is enabled for employees except Managing Director only.");
        }
    }

    private void requireHrViewer(UserAccount user) {
        if (user.getRole() == UserRole.HR_ADMINISTRATION
                || user.getRole() == UserRole.OPERATION_HEAD
                || user.getRole() == UserRole.MANAGING_DIRECTOR) return;
        throw new AccessDeniedException("Only HR, Operations Head, or Managing Director can view all employee attendance.");
    }

    private void requireHrEditor(UserAccount user) {
        if (user.getRole() == UserRole.HR_ADMINISTRATION
                || user.getRole() == UserRole.OPERATION_HEAD
                || user.getRole() == UserRole.MANAGING_DIRECTOR) {
            return;
        }
        throw new AccessDeniedException("Only HR, Operations Head, or Managing Director can manually update attendance.");
    }

    private boolean isCheckInOpen(LocalDate date) {
        if (date == null) return false;
        LocalDate today = todayIst();
        if (date.isBefore(today)) return false;
        if (date.isAfter(today)) return true;
        if (DEV_ALLOW_ANYTIME_CHECKIN) return true;
        return !LocalTime.now(IST).isAfter(BUFFER_TIME);
    }

    private LocalDate todayIst() {
        return LocalDate.now(IST);
    }

    private LocalDate parseDate(Object value, LocalDate fallback) {
        try {
            String text = clean(value, "");
            if (blank(text)) return fallback;
            return LocalDate.parse(text.length() >= 10 ? text.substring(0, 10) : text);
        } catch (Exception ex) {
            return fallback;
        }
    }

    private LocalTime parseTime(Object value, LocalTime fallback) {
        try {
            String text = clean(value, "");
            if (blank(text) || text.equals("--")) return fallback;
            if (text.matches("\\d{1,2}:\\d{2}")) return LocalTime.parse(text).withSecond(0).withNano(0);
            return LocalTime.parse(text.toUpperCase(Locale.ROOT).replace(" ", ""), TIME_PARSE).withSecond(0).withNano(0);
        } catch (Exception ex) {
            return fallback;
        }
    }

    private LocalTime defaultCheckIn(String status) {
        String normalized = clean(status, "").toUpperCase(Locale.ROOT);
        if (normalized.contains("ABSENT") || normalized.contains("LEAVE")) return null;
        if (normalized.contains("LATE")) return LocalTime.of(9, 45);
        return LocalTime.of(9, 30);
    }

    private String normalizeStatus(String status) {
        String normalized = clean(status, "Present").toLowerCase(Locale.ROOT);
        if (normalized.contains("absent")) return "Absent";
        if (normalized.contains("leave")) return "On Leave";
        if (normalized.contains("late")) return "Late";
        if (normalized.contains("closed")) return "Check-in Closed";
        if (normalized.contains("not")) return "Not Marked";
        return "Present";
    }

    private String appendRemark(String oldRemarks, String remark, String by) {
        if (blank(remark)) return clean(oldRemarks, "");
        String line = "[" + LocalDateTime.now(IST) + " - " + clean(by, "System") + "] " + remark.trim();
        return blank(oldRemarks) ? line : oldRemarks + "\n" + line;
    }

    private Object first(Map<String, Object> payload, String... keys) {
        if (payload == null) return null;
        for (String key : keys) {
            if (payload.containsKey(key) && payload.get(key) != null) return payload.get(key);
        }
        return null;
    }

    private boolean blank(String value) {
        return value == null || value.trim().isEmpty() || value.trim().equalsIgnoreCase("null");
    }

    private String clean(Object value, String fallback) {
        if (value == null) return fallback;
        String text = String.valueOf(value).trim();
        return blank(text) ? fallback : text;
    }

    private String roleDisplayName(UserRole role) {
        if (role == null) return "Employee";
        return switch (role) {
            case OPERATION_HEAD -> "Operations Head";
            case SALES_EXECUTIVE -> "Sales Executive";
            case SALES_MANAGER -> "Sales Manager";
            case TELE_CALLER -> "Tele Caller";
            case TELE_CALLER_MANAGER -> "Tele Caller Manager";
            case MARKETING_EXECUTIVE -> "Marketing Executive";
            case MARKETING_MANAGER -> "Marketing Manager";
            case HR_ADMINISTRATION -> "HR & Administration";
            case ACCOUNTS_FINANCE -> "Accounts & Finance";
            case MANAGING_DIRECTOR -> "Managing Director";
            case CUSTOMER -> "Customer";
            case DEPARTMENT_MANAGER -> "Department Manager";
        };
    }
}
