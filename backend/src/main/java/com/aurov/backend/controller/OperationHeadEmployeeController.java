package com.aurov.backend.controller;

import com.aurov.backend.dto.CreateEmployeeRequest;
import com.aurov.backend.entity.UserAccount;
import com.aurov.backend.response.ApiResponse;
import com.aurov.backend.enums.UserRole;
import com.aurov.backend.service.AuthService;
import com.aurov.backend.service.JwtService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/operation-head/employees")
public class OperationHeadEmployeeController {
    private final AuthService authService;
    private final JwtService jwtService;

    public OperationHeadEmployeeController(AuthService authService, JwtService jwtService) {
        this.authService = authService;
        this.jwtService = jwtService;
    }

    @PostMapping
    public ApiResponse<Map<String, Object>> createEmployee(@RequestHeader("Authorization") String authorization,
                                                           @Valid @RequestBody CreateEmployeeRequest request) {
        UserAccount creator = authService.currentUserFromAuthorization(authorization);
        UserRole creatorRole = requireEmployeeCreateAccess(authorization);
        UserRole targetRole = UserRole.fromAny(request.getRole());
        validateCreatorCanCreateRole(creatorRole, targetRole);
        return ApiResponse.success("Employee created and credentials sent to email", authService.createEmployee(request, creator));
    }

    @GetMapping
    public ApiResponse<List<Map<String, Object>>> listEmployees(@RequestHeader("Authorization") String authorization) {
        UserRole creatorRole = requireEmployeeCreateAccess(authorization);
        if (creatorRole == UserRole.SALES_MANAGER) {
            return ApiResponse.success("Employees fetched successfully", authService.listEmployeesByRole(UserRole.SALES_EXECUTIVE));
        }
        if (creatorRole == UserRole.TELE_CALLER_MANAGER) {
            return ApiResponse.success("Employees fetched successfully", authService.listEmployeesByRole(UserRole.TELE_CALLER));
        }
        if (creatorRole == UserRole.MARKETING_MANAGER) {
            return ApiResponse.success("Employees fetched successfully", authService.listEmployeesByRole(UserRole.MARKETING_EXECUTIVE));
        }
        return ApiResponse.success("Employees fetched successfully", authService.listEmployees());
    }


    @PatchMapping("/{employeeId}")
    public ApiResponse<Map<String, Object>> updateEmployee(@RequestHeader("Authorization") String authorization,
                                                           @PathVariable String employeeId,
                                                           @RequestBody Map<String, Object> request) {
        UserRole actorRole = requireEmployeeCreateAccess(authorization);
        return ApiResponse.success("Employee updated successfully", authService.updateEmployee(employeeId, request, actorRole));
    }

    private UserRole requireEmployeeCreateAccess(String authorization) {
        String token = jwtService.extractBearerToken(authorization);
        Map<String, Object> claims = jwtService.validateAndGetClaims(token);
        Object roleClaim = claims.get("role");
        if (roleClaim == null) {
            throw new IllegalArgumentException("Login role missing. Please login again.");
        }

        UserRole role = UserRole.fromAny(roleClaim.toString());
        if (role != UserRole.OPERATION_HEAD
                && role != UserRole.MANAGING_DIRECTOR
                && role != UserRole.HR_ADMINISTRATION
                && role != UserRole.SALES_MANAGER
                && role != UserRole.TELE_CALLER_MANAGER
                && role != UserRole.MARKETING_MANAGER) {
            throw new IllegalArgumentException("Only Managing Director, Operations Head, HR, Sales Manager, CRM Manager, or Marketing Manager can manage employees");
        }
        return role;
    }

    private void validateCreatorCanCreateRole(UserRole creatorRole, UserRole targetRole) {
        if (creatorRole == UserRole.SALES_MANAGER && targetRole == UserRole.SALES_EXECUTIVE) {
            return;
        }
        if (creatorRole == UserRole.TELE_CALLER_MANAGER && targetRole == UserRole.TELE_CALLER) {
            return;
        }
        if (creatorRole == UserRole.MARKETING_MANAGER && targetRole == UserRole.MARKETING_EXECUTIVE) {
            return;
        }
        if ((creatorRole == UserRole.OPERATION_HEAD || creatorRole == UserRole.MANAGING_DIRECTOR)
                && targetRole.isEmployeeRole()
                && targetRole != UserRole.MANAGING_DIRECTOR
                && targetRole != UserRole.OPERATION_HEAD) {
            return;
        }

        if (creatorRole == UserRole.HR_ADMINISTRATION) {
            throw new IllegalArgumentException("HR can edit/deactivate employees, but cannot create new employees");
        }

        throw new IllegalArgumentException("You are not allowed to create this employee role");
    }
}
