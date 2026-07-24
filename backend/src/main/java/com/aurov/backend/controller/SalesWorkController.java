package com.aurov.backend.controller;

import com.aurov.backend.dto.UpdateSalesWorkReviewRequest;
import com.aurov.backend.response.ApiResponse;
import com.aurov.backend.service.SalesWorkService;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/sales-work")
public class SalesWorkController {
    private final SalesWorkService salesWorkService;

    public SalesWorkController(SalesWorkService salesWorkService) {
        this.salesWorkService = salesWorkService;
    }

    @GetMapping("/sales-executives")
    public ApiResponse<List<Map<String, Object>>> salesExecutives(@RequestHeader("Authorization") String authorization) {
        return ApiResponse.success("Team executives fetched successfully", salesWorkService.salesExecutives(authorization));
    }

    @PostMapping(value = "/assignments", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ApiResponse<Map<String, Object>> assignPdfWork(@RequestHeader("Authorization") String authorization,
                                                          @RequestParam(required = false) String executiveId,
                                                          @RequestParam(required = false) String executiveEmail,
                                                          @RequestParam(required = false) String executiveName,
                                                          @RequestParam String title,
                                                          @RequestParam(required = false) String description,
                                                          @RequestParam(required = false) String priority,
                                                          @RequestParam(required = false) String dueDate,
                                                          @RequestParam(required = false) String workDate,
                                                          @RequestPart("pdf") MultipartFile pdf) {
        return ApiResponse.success("PDF work assigned successfully", salesWorkService.assignPdfWork(
                authorization,
                executiveId,
                executiveEmail,
                executiveName,
                title,
                description,
                priority,
                dueDate,
                workDate,
                pdf
        ));
    }

    @GetMapping("/executives/{executiveKey}/details")
    public ApiResponse<Map<String, Object>> executiveDetails(@RequestHeader("Authorization") String authorization,
                                                             @PathVariable String executiveKey) {
        return ApiResponse.success("Executive details fetched successfully", salesWorkService.executiveDetails(authorization, executiveKey));
    }

    @GetMapping("/executives/{executiveKey}/performance")
    public ApiResponse<Map<String, Object>> executivePerformance(@RequestHeader("Authorization") String authorization,
                                                                 @PathVariable String executiveKey) {
        return ApiResponse.success("Executive performance fetched successfully", salesWorkService.executivePerformance(authorization, executiveKey));
    }

    @GetMapping("/assignments/my")
    public ApiResponse<List<Map<String, Object>>> myAssignments(@RequestHeader("Authorization") String authorization) {
        return ApiResponse.success("Assigned work fetched successfully", salesWorkService.myAssignments(authorization));
    }

    @GetMapping("/assignments/manager")
    public ApiResponse<List<Map<String, Object>>> managerAssignments(@RequestHeader("Authorization") String authorization) {
        return ApiResponse.success("Manager assigned work history fetched successfully", salesWorkService.managerAssignments(authorization));
    }

    @GetMapping("/assignments/{assignmentId}/pdf")
    public ResponseEntity<Resource> assignmentPdf(@RequestHeader("Authorization") String authorization, @PathVariable String assignmentId) {
        SalesWorkService.FileDownload file = salesWorkService.assignmentPdf(authorization, assignmentId);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(file.contentType()))
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + file.fileName().replace("\"", "") + "\"")
                .body(file.resource());
    }

    @PostMapping(value = "/submissions", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ApiResponse<Map<String, Object>> submitCompletedWork(@RequestHeader("Authorization") String authorization,
                                                                @RequestParam String assignmentId,
                                                                @RequestParam(required = false) String remarks,
                                                                @RequestParam(required = false) String workDate,
                                                                @RequestPart("pdf") MultipartFile pdf) {
        return ApiResponse.success("Completed work submitted successfully", salesWorkService.submitCompletedWork(
                authorization,
                assignmentId,
                remarks,
                workDate,
                pdf
        ));
    }

    @GetMapping("/submissions/my")
    public ApiResponse<List<Map<String, Object>>> mySubmissions(@RequestHeader("Authorization") String authorization) {
        return ApiResponse.success("Submission history fetched successfully", salesWorkService.mySubmissions(authorization));
    }

    @GetMapping("/submissions/manager")
    public ApiResponse<List<Map<String, Object>>> managerSubmissions(@RequestHeader("Authorization") String authorization) {
        return ApiResponse.success("Submitted work fetched successfully", salesWorkService.managerSubmissions(authorization));
    }

    @PatchMapping("/submissions/{submissionId}/review")
    public ApiResponse<Map<String, Object>> updateReview(@RequestHeader("Authorization") String authorization,
                                                         @PathVariable String submissionId,
                                                         @RequestBody UpdateSalesWorkReviewRequest request) {
        return ApiResponse.success("Submitted work review updated successfully", salesWorkService.updateReview(authorization, submissionId, request));
    }

    @GetMapping("/submissions/{submissionId}/pdf")
    public ResponseEntity<Resource> submissionPdf(@RequestHeader("Authorization") String authorization, @PathVariable String submissionId) {
        SalesWorkService.FileDownload file = salesWorkService.submissionPdf(authorization, submissionId);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(file.contentType()))
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + file.fileName().replace("\"", "") + "\"")
                .body(file.resource());
    }
}
