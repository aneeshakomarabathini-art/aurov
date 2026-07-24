package com.aurov.backend.controller;

import com.aurov.backend.dto.CreateIssueReplyRequest;
import com.aurov.backend.dto.CreateIssueRequest;
import com.aurov.backend.dto.UpdateIssueStatusRequest;
import com.aurov.backend.response.ApiResponse;
import com.aurov.backend.service.IssueReportService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/issues")
public class IssueReportController {
    private final IssueReportService issueReportService;

    public IssueReportController(IssueReportService issueReportService) {
        this.issueReportService = issueReportService;
    }

    @PostMapping
    public ApiResponse<Map<String, Object>> createIssue(@RequestHeader("Authorization") String authorization,
                                                        @Valid @RequestBody CreateIssueRequest request) {
        return ApiResponse.success("Issue submitted successfully", issueReportService.createIssue(authorization, request));
    }

    @GetMapping("/my")
    public ApiResponse<List<Map<String, Object>>> myIssues(@RequestHeader("Authorization") String authorization) {
        return ApiResponse.success("My issues fetched successfully", issueReportService.myIssues(authorization));
    }

    @GetMapping("/manager")
    public ApiResponse<List<Map<String, Object>>> managerIssues(@RequestHeader("Authorization") String authorization) {
        return ApiResponse.success("Manager issue inbox fetched successfully", issueReportService.managerIssues(authorization));
    }

    @GetMapping("/operations-head")
    public ApiResponse<List<Map<String, Object>>> operationsHeadIssues(@RequestHeader("Authorization") String authorization) {
        return ApiResponse.success("Operations Head issue inbox fetched successfully", issueReportService.operationsHeadIssues(authorization));
    }

    // Backward-compatible endpoint for older app builds.
    @GetMapping("/admin")
    public ApiResponse<List<Map<String, Object>>> adminIssues(@RequestHeader("Authorization") String authorization) {
        return ApiResponse.success("Operations Head issue inbox fetched successfully", issueReportService.operationsHeadIssues(authorization));
    }

    @GetMapping("/hr")
    public ApiResponse<List<Map<String, Object>>> hrIssues(@RequestHeader("Authorization") String authorization) {
        return ApiResponse.success("HR support inbox fetched successfully", issueReportService.hrIssues(authorization));
    }

    @GetMapping("/{issueId}")
    public ApiResponse<Map<String, Object>> issueDetails(@RequestHeader("Authorization") String authorization,
                                                         @PathVariable String issueId) {
        return ApiResponse.success("Support ticket fetched successfully", issueReportService.issueDetails(authorization, issueId));
    }

    @GetMapping("/{issueId}/replies")
    public ApiResponse<List<Map<String, Object>>> issueReplies(@RequestHeader("Authorization") String authorization,
                                                               @PathVariable String issueId) {
        return ApiResponse.success("Issue replies fetched successfully", issueReportService.issueReplies(authorization, issueId));
    }

    @PostMapping("/{issueId}/replies")
    public ApiResponse<Map<String, Object>> createReply(@RequestHeader("Authorization") String authorization,
                                                        @PathVariable String issueId,
                                                        @Valid @RequestBody CreateIssueReplyRequest request) {
        return ApiResponse.success("Reply sent successfully", issueReportService.createReply(authorization, issueId, request));
    }

    @PatchMapping("/{issueId}/status")
    public ApiResponse<Map<String, Object>> updateStatus(@RequestHeader("Authorization") String authorization,
                                                         @PathVariable String issueId,
                                                         @Valid @RequestBody UpdateIssueStatusRequest request) {
        return ApiResponse.success("Issue updated successfully", issueReportService.updateStatus(authorization, issueId, request));
    }
}
