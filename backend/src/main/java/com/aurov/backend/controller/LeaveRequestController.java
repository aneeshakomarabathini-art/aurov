package com.aurov.backend.controller;

import com.aurov.backend.dto.CreateLeaveRequest;
import com.aurov.backend.dto.UpdateLeaveStatusRequest;
import com.aurov.backend.response.ApiResponse;
import com.aurov.backend.service.LeaveRequestService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/leaves")
public class LeaveRequestController {
    private final LeaveRequestService leaveRequestService;

    public LeaveRequestController(LeaveRequestService leaveRequestService) {
        this.leaveRequestService = leaveRequestService;
    }

    @PostMapping("/apply")
    public ApiResponse<Map<String, Object>> applyLeave(@RequestHeader("Authorization") String authorization,
                                                       @Valid @RequestBody CreateLeaveRequest request) {
        return ApiResponse.success("Leave request submitted successfully", leaveRequestService.applyLeave(authorization, request));
    }

    @GetMapping("/my")
    public ApiResponse<List<Map<String, Object>>> myLeaves(@RequestHeader("Authorization") String authorization) {
        return ApiResponse.success("My leave requests fetched successfully", leaveRequestService.myLeaves(authorization));
    }

    @GetMapping("/manager")
    public ApiResponse<List<Map<String, Object>>> managerLeaves(@RequestHeader("Authorization") String authorization) {
        return ApiResponse.success("Manager leave inbox fetched successfully", leaveRequestService.managerLeaves(authorization));
    }

    @GetMapping("/operation-head")
    public ApiResponse<List<Map<String, Object>>> operationHeadLeaves(@RequestHeader("Authorization") String authorization) {
        return ApiResponse.success("Operations Head leave inbox fetched successfully", leaveRequestService.operationHeadLeaves(authorization));
    }

    @GetMapping("/admin")
    public ApiResponse<List<Map<String, Object>>> adminLeaveApprovals(@RequestHeader("Authorization") String authorization) {
        return ApiResponse.success("Admin leave approval requests fetched successfully", leaveRequestService.operationHeadLeaves(authorization));
    }

    @GetMapping("/hr")
    public ApiResponse<List<Map<String, Object>>> hrLeaves(@RequestHeader("Authorization") String authorization) {
        return ApiResponse.success("HR approved leave notifications fetched successfully", leaveRequestService.hrLeaves(authorization));
    }

    @PatchMapping("/{leaveId}/status")
    public ApiResponse<Map<String, Object>> updateLeaveStatus(@RequestHeader("Authorization") String authorization,
                                                             @PathVariable String leaveId,
                                                             @Valid @RequestBody UpdateLeaveStatusRequest request) {
        return ApiResponse.success("Leave status updated successfully", leaveRequestService.updateLeaveStatus(authorization, leaveId, request));
    }
}
