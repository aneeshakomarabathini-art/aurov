package com.aurov.backend.controller;
import com.aurov.backend.response.ApiResponse;import com.aurov.backend.service.AuditService;import org.springframework.web.bind.annotation.*;import java.util.*;
@RestController @RequestMapping("/api/audit-events") public class AuditController {private final AuditService service;public AuditController(AuditService service){this.service=service;}@GetMapping public ApiResponse<List<Map<String,Object>>> latest(@RequestHeader("Authorization") String authorization){return ApiResponse.success("Audit events fetched",service.latest(authorization));}}
