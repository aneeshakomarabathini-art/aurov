package com.aurov.backend.controller;

import com.aurov.backend.response.ApiResponse;
import com.aurov.backend.service.AuthService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/users/me")
public class UserProfileController {
    private final AuthService authService;

    public UserProfileController(AuthService authService) {
        this.authService = authService;
    }

    @GetMapping
    public ApiResponse<Map<String, Object>> getMyProfile(@RequestHeader("Authorization") String authorization) {
        return ApiResponse.success("Profile fetched successfully", authService.myProfile(authorization));
    }

    @PatchMapping
    public ApiResponse<Map<String, Object>> updateMyProfile(@RequestHeader("Authorization") String authorization,
                                                             @RequestBody(required = false) Map<String, Object> payload) {
        return ApiResponse.success("Profile updated successfully", authService.updateMyProfile(authorization, payload));
    }
}
