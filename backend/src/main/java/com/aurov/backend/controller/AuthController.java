package com.aurov.backend.controller;

import com.aurov.backend.dto.*;
import com.aurov.backend.response.ApiResponse;
import com.aurov.backend.service.AuthService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/customer/register")
    public ApiResponse<Map<String, Object>> registerCustomer(@Valid @RequestBody CustomerRegisterRequest request) {
        return ApiResponse.success("Customer registered. OTP sent to email.", authService.registerCustomer(request));
    }

    @PostMapping("/customer/verify-email")
    public ApiResponse<Map<String, Object>> verifyCustomerEmail(@Valid @RequestBody VerifyOtpRequest request) {
        return ApiResponse.success("Email verified successfully. Customer can login now.", authService.verifyCustomerEmail(request));
    }

    @PostMapping("/customer/resend-otp")
    public ApiResponse<Map<String, Object>> resendCustomerOtp(@Valid @RequestBody EmailRequest request) {
        return ApiResponse.success("OTP resent to customer email.", authService.resendCustomerOtp(request));
    }

    @PostMapping("/login")
    public ApiResponse<Map<String, Object>> login(@Valid @RequestBody LoginRequest request) {
        return ApiResponse.success("Login successful", authService.login(request));
    }

    @PostMapping("/forgot-password/send-otp")
    public ApiResponse<Map<String, Object>> forgotPasswordSendOtp(@Valid @RequestBody EmailRequest request) {
        return ApiResponse.success("Password reset OTP sent to email.", authService.sendForgotPasswordOtp(request));
    }

    @PostMapping("/forgot-password/reset")
    public ApiResponse<Map<String, Object>> resetPassword(@Valid @RequestBody ResetPasswordRequest request) {
        return ApiResponse.success("Password reset successfully", authService.resetPassword(request));
    }

    @PostMapping("/change-password")
    public ApiResponse<Map<String, Object>> changePassword(@RequestHeader("Authorization") String authorization, @Valid @RequestBody ChangePasswordRequest request) {
        return ApiResponse.success("Password changed successfully", authService.changePassword(authorization, request));
    }
}
