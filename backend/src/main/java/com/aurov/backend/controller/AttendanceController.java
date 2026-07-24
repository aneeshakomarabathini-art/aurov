package com.aurov.backend.controller;

import com.aurov.backend.response.ApiResponse;
import com.aurov.backend.service.AttendanceService;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/hr/attendance")
public class AttendanceController {
    private final AttendanceService attendanceService;

    public AttendanceController(AttendanceService attendanceService) {
        this.attendanceService = attendanceService;
    }

    @GetMapping
    public ApiResponse<List<Map<String, Object>>> listAttendance(@RequestHeader("Authorization") String authorization,
                                                                 @RequestParam(required = false) String date,
                                                                 @RequestParam(required = false) String startDate,
                                                                 @RequestParam(required = false) String endDate) {
        return ApiResponse.success("Attendance fetched successfully", attendanceService.listAttendance(authorization, date, startDate, endDate));
    }

    @GetMapping("/today")
    public ApiResponse<List<Map<String, Object>>> todayAttendance(@RequestHeader("Authorization") String authorization) {
        return ApiResponse.success("Today attendance fetched successfully", attendanceService.listAttendance(authorization, null, null, null));
    }


    @GetMapping("/monthly")
    public ApiResponse<Map<String, Object>> monthlyAttendance(@RequestHeader("Authorization") String authorization,
                                                               @RequestParam(required = false) Integer year,
                                                               @RequestParam(required = false) Integer month) {
        return ApiResponse.success("Monthly attendance fetched successfully",
                attendanceService.monthlyAttendance(authorization, year, month));
    }

    @GetMapping("/history/day")
    public ApiResponse<Map<String, Object>> dailyAttendanceHistory(@RequestHeader("Authorization") String authorization,
                                                                    @RequestParam String date) {
        return ApiResponse.success("Daily attendance history fetched successfully",
                attendanceService.dailyAttendanceHistory(authorization, date));
    }

    @GetMapping("/my")
    public ApiResponse<List<Map<String, Object>>> myAttendance(@RequestHeader("Authorization") String authorization) {
        return ApiResponse.success("My attendance fetched successfully", attendanceService.myAttendance(authorization));
    }

    @PostMapping("/check-in")
    public ApiResponse<Map<String, Object>> checkIn(@RequestHeader("Authorization") String authorization) {
        return ApiResponse.success("Check-in saved successfully", attendanceService.selfCheckIn(authorization));
    }

    @PostMapping("/check-out")
    public ApiResponse<Map<String, Object>> checkOut(@RequestHeader("Authorization") String authorization) {
        return ApiResponse.success("Check-out saved successfully", attendanceService.selfCheckOut(authorization));
    }

    @PatchMapping("/manual")
    public ApiResponse<Map<String, Object>> manualMark(@RequestHeader("Authorization") String authorization,
                                                       @RequestBody(required = false) Map<String, Object> payload) {
        return ApiResponse.success("Attendance updated manually", attendanceService.manualMark(authorization, payload == null ? Map.of() : payload));
    }
}
