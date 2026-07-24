package com.aurov.backend.controller;

import com.aurov.backend.response.ApiResponse;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class HealthController {
    private final JdbcTemplate jdbcTemplate;

    public HealthController(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @GetMapping("/health")
    public ApiResponse<Map<String, Object>> health() {
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("app", "aurov-backend");
        data.put("status", "running");
        data.put("module", "real-estate-operations");
        return ApiResponse.success("Backend is running", data);
    }

    @GetMapping("/db-check")
    public ApiResponse<Map<String, Object>> dbCheck() {
        Integer result = jdbcTemplate.queryForObject("SELECT 1", Integer.class);
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("mysql", result != null && result == 1 ? "connected" : "not_connected");
        return ApiResponse.success("MySQL connection successful", data);
    }
}
