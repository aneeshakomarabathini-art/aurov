package com.aurov.backend.controller;

import com.aurov.backend.response.ApiResponse;
import com.aurov.backend.service.NotificationService;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {
    private final NotificationService notificationService;

    public NotificationController(NotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @GetMapping("/my")
    public ApiResponse<List<Map<String, Object>>> myNotifications(@RequestHeader("Authorization") String authorization) {
        return ApiResponse.success("Notifications fetched successfully", notificationService.myNotifications(authorization));
    }

    @GetMapping("/summary")
    public ApiResponse<Map<String, Object>> summary(@RequestHeader("Authorization") String authorization) {
        return ApiResponse.success("Notification summary fetched successfully", notificationService.mySummary(authorization));
    }

    @PatchMapping("/{notificationId}/read")
    public ApiResponse<Map<String, Object>> markRead(@RequestHeader("Authorization") String authorization,
                                                      @PathVariable String notificationId) {
        return ApiResponse.success("Notification marked as read", notificationService.markRead(authorization, notificationId));
    }

    @PatchMapping("/read-all")
    public ApiResponse<Map<String, Object>> markAllRead(@RequestHeader("Authorization") String authorization) {
        return ApiResponse.success("Notifications marked as read", notificationService.markAllRead(authorization));
    }

    @DeleteMapping("/{notificationId}")
    public ApiResponse<Map<String, Object>> delete(@RequestHeader("Authorization") String authorization,
                                                   @PathVariable String notificationId) {
        return ApiResponse.success("Notification updated", notificationService.deleteMyNotification(authorization, notificationId));
    }
}
