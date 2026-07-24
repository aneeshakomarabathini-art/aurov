package com.aurov.backend.controller;

import com.aurov.backend.response.ApiResponse;
import com.aurov.backend.service.RazorpayPaymentService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/payments/razorpay")
public class RazorpayPaymentController {
    private final RazorpayPaymentService service;

    public RazorpayPaymentController(RazorpayPaymentService service) {
        this.service = service;
    }

    @GetMapping("/config")
    public ApiResponse<Map<String, Object>> configStatus() {
        return ApiResponse.success("Razorpay configuration status fetched", service.configStatus());
    }

    @PostMapping("/orders")
    public ApiResponse<Map<String, Object>> createOrder(@RequestHeader("Authorization") String authorization,
                                                        @RequestBody Map<String, Object> payload,
                                                        HttpServletRequest request) {
        Map<String, Object> data = new LinkedHashMap<>(service.createOrder(authorization, payload));
        String orderId = String.valueOf(data.get("orderId"));
        data.put("checkoutUrl", publicBaseUrl(request) + "/api/payments/razorpay/checkout?orderId="
                + URLEncoder.encode(orderId, StandardCharsets.UTF_8));
        return ApiResponse.success("Razorpay test order created", data);
    }

    @PostMapping("/verify")
    public ApiResponse<Map<String, Object>> verifyPayment(@RequestBody Map<String, Object> payload) {
        return ApiResponse.success("Razorpay payment verified", service.verifyPayment(payload));
    }


    @GetMapping("/orders/{orderId}")
    public ApiResponse<Map<String, Object>> orderStatus(@RequestHeader("Authorization") String authorization,
                                                        @PathVariable String orderId) {
        return ApiResponse.success("Razorpay payment status fetched", service.orderStatus(authorization, orderId));
    }

    @GetMapping(value = "/checkout", produces = MediaType.TEXT_HTML_VALUE)
    public ResponseEntity<String> checkoutPage(@RequestParam String orderId) {
        return ResponseEntity.ok()
                .contentType(MediaType.TEXT_HTML)
                .body(service.buildCheckoutHtml(orderId));
    }

    private String publicBaseUrl(HttpServletRequest request) {
        String proto = request.getHeader("X-Forwarded-Proto");
        String host = request.getHeader("X-Forwarded-Host");
        if (host != null && !host.isBlank()) {
            return (proto == null || proto.isBlank() ? request.getScheme() : proto) + "://" + host;
        }

        int port = request.getServerPort();
        boolean defaultPort = ("http".equalsIgnoreCase(request.getScheme()) && port == 80)
                || ("https".equalsIgnoreCase(request.getScheme()) && port == 443);
        return request.getScheme() + "://" + request.getServerName() + (defaultPort ? "" : ":" + port);
    }
}
