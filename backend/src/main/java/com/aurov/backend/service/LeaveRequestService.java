package com.aurov.backend.service;

import com.aurov.backend.dto.CreateLeaveRequest;
import com.aurov.backend.dto.UpdateLeaveStatusRequest;
import com.aurov.backend.entity.LeaveRequest;
import com.aurov.backend.entity.UserAccount;
import com.aurov.backend.enums.LeaveApproverType;
import com.aurov.backend.enums.LeaveStatus;
import com.aurov.backend.enums.UserRole;
import com.aurov.backend.repository.LeaveRequestRepository;
import com.aurov.backend.repository.UserAccountRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class LeaveRequestService {
    private final LeaveRequestRepository leaveRequestRepository;
    private final UserAccountRepository userAccountRepository;
    private final AuthService authService;
    private final NotificationService notificationService;

    public LeaveRequestService(LeaveRequestRepository leaveRequestRepository,
                               UserAccountRepository userAccountRepository,
                               AuthService authService,
                               NotificationService notificationService) {
        this.leaveRequestRepository = leaveRequestRepository;
        this.userAccountRepository = userAccountRepository;
        this.authService = authService;
        this.notificationService = notificationService;
    }

    @Transactional
    public Map<String, Object> applyLeave(String authorization, CreateLeaveRequest request) {
        UserAccount requester = currentUser(authorization);
        UserRole requesterRole = requester.getRole();

        if (requesterRole == UserRole.CUSTOMER) {
            throw new IllegalArgumentException("Customers cannot apply employee leave.");
        }
        if (requesterRole == UserRole.MANAGING_DIRECTOR) {
            throw new IllegalArgumentException("Managing Director is the head of the organization and does not require leave approval.");
        }
        if (requesterRole == UserRole.OPERATION_HEAD) {
            throw new IllegalArgumentException("Operation Head leave approval is not configured in this workflow.");
        }

        LocalDate fromDate = parseDate(firstNonBlank(request.getFromDate(), request.getStartDate()), "From date");
        LocalDate toDate = parseDate(firstNonBlank(request.getToDate(), request.getEndDate()), "To date");
        if (toDate.isBefore(fromDate)) {
            throw new IllegalArgumentException("To date must be same or after from date.");
        }

        ApprovalRoute route = approvalRouteFor(requester);
        LeaveRequest leave = new LeaveRequest();
        leave.setLeaveId("LEAVE-" + System.currentTimeMillis() + "-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        leave.setRequesterUserId(requester.getId());
        leave.setRequesterName(clean(requester.getFullName(), "Employee"));
        leave.setRequesterEmail(clean(requester.getEmail(), ""));
        leave.setRequesterMobile(clean(requester.getMobileNumber(), ""));
        leave.setEmployeeId(clean(requester.getEmployeeId(), ""));
        leave.setRequesterRole(requesterRole);
        leave.setApproverType(route.approverType);
        leave.setApproverRole(route.approverRole);
        leave.setApproverUserId(route.approverUserId);
        leave.setApproverName(route.approverName);
        leave.setLeaveType(clean(firstNonBlank(request.getLeaveType(), request.getType()), "Casual Leave"));
        leave.setFromDate(fromDate);
        leave.setToDate(toDate);
        leave.setTotalDays(ChronoUnit.DAYS.between(fromDate, toDate) + 1);
        leave.setReason(clean(firstNonBlank(request.getReason(), request.getMessage()), "Leave requested"));
        leave.setStatus(LeaveStatus.PENDING);
        leave.setHrVisible(false);

        LeaveRequest saved = leaveRequestRepository.save(leave);
        notificationService.notifyUser(
                route.approverUserId,
                "New leave request",
                clean(requester.getFullName(), "Employee") + " requested " + saved.getLeaveType() + " from " + fromDate + " to " + toDate + ".",
                "LEAVE",
                "LEAVE_REQUEST",
                saved.getLeaveId(),
                leaveApproverRoute(route.approverRole)
        );
        return toMap(saved);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> myLeaves(String authorization) {
        UserAccount user = currentUser(authorization);
        return leaveRequestRepository.findByRequesterUserIdOrderByCreatedAtDesc(user.getId())
                .stream()
                .map(this::toMap)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> managerLeaves(String authorization) {
        UserAccount manager = currentUser(authorization);
        UserRole role = manager.getRole();
        if (role != UserRole.SALES_MANAGER && role != UserRole.TELE_CALLER_MANAGER && role != UserRole.MARKETING_MANAGER) {
            throw new IllegalArgumentException("Only Sales, CRM and Marketing managers can view executive leave requests.");
        }

        return leaveRequestRepository.findByApproverTypeAndApproverRoleAndApproverUserIdOrderByCreatedAtDesc(
                        LeaveApproverType.MANAGER,
                        role,
                        manager.getId()
                )
                .stream()
                .filter(leave -> leave.getApproverType() == LeaveApproverType.MANAGER)
                .filter(leave -> Objects.equals(leave.getApproverUserId(), manager.getId()))
                .map(this::toMap)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> operationHeadLeaves(String authorization) {
        UserAccount operationHead = currentUser(authorization);
        if (operationHead.getRole() != UserRole.OPERATION_HEAD) {
            throw new IllegalArgumentException("Only Operations Head can view non-executive leave requests.");
        }

        return leaveRequestRepository.findByApproverTypeAndApproverRoleAndApproverUserIdOrderByCreatedAtDesc(
                        LeaveApproverType.OPERATION_HEAD,
                        UserRole.OPERATION_HEAD,
                        operationHead.getId()
                )
                .stream()
                .filter(leave -> leave.getApproverType() == LeaveApproverType.OPERATION_HEAD)
                .filter(leave -> Objects.equals(leave.getApproverUserId(), operationHead.getId()))
                .map(this::toMap)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> hrLeaves(String authorization) {
        UserAccount hr = currentUser(authorization);
        if (hr.getRole() != UserRole.HR_ADMINISTRATION && hr.getRole() != UserRole.OPERATION_HEAD) {
            throw new IllegalArgumentException("Only HR can view approved leave notifications.");
        }

        return leaveRequestRepository.findByHrVisibleTrueOrderByReviewedAtDesc()
                .stream()
                .filter(leave -> leave.getStatus() == LeaveStatus.APPROVED)
                .map(this::toMap)
                .collect(Collectors.toList());
    }

    @Transactional
    public Map<String, Object> updateLeaveStatus(String authorization, String leaveId, UpdateLeaveStatusRequest request) {
        UserAccount reviewer = currentUser(authorization);
        LeaveRequest leave = leaveRequestRepository.findByLeaveId(leaveId)
                .orElseThrow(() -> new IllegalArgumentException("Leave request not found"));

        requireCanReview(reviewer, leave);

        LeaveStatus nextStatus = LeaveStatus.fromAny(request.getStatus());
        leave.setStatus(nextStatus);
        leave.setReviewNote(clean(firstNonBlank(request.getNote(), request.getReply(), request.getManagerNote()), ""));
        leave.setReviewedByUserId(reviewer.getId());
        leave.setReviewedByName(clean(reviewer.getFullName(), "Reviewer"));
        leave.setReviewedByRole(reviewer.getRole());
        leave.setReviewedAt(LocalDateTime.now());
        leave.setHrVisible(nextStatus == LeaveStatus.APPROVED);

        LeaveRequest saved = leaveRequestRepository.save(leave);
        notificationService.notifyUser(
                saved.getRequesterUserId(),
                "Leave request " + nextStatus.name().toLowerCase(Locale.ROOT),
                "Your leave request from " + saved.getFromDate() + " to " + saved.getToDate() + " was " + nextStatus.name().toLowerCase(Locale.ROOT) + ".",
                "LEAVE",
                "LEAVE_REQUEST",
                saved.getLeaveId(),
                leaveRequesterRoute(saved.getRequesterRole())
        );
        if (nextStatus == LeaveStatus.APPROVED) {
            notificationService.notifyRole(
                    UserRole.HR_ADMINISTRATION,
                    "Approved employee leave",
                    clean(saved.getRequesterName(), "Employee") + " has approved leave from " + saved.getFromDate() + " to " + saved.getToDate() + ".",
                    "LEAVE",
                    "LEAVE_REQUEST",
                    saved.getLeaveId(),
                    "HRLeaveRequests"
            );
        }
        return toMap(saved);
    }

    private void requireCanReview(UserAccount reviewer, LeaveRequest leave) {
        if (reviewer.getRole() == UserRole.HR_ADMINISTRATION) {
            throw new IllegalArgumentException("HR can only view approved leave notifications. HR cannot approve or reject leaves.");
        }

        if (leave.getApproverType() == LeaveApproverType.MANAGER) {
            if (reviewer.getRole() != leave.getApproverRole() || !Objects.equals(reviewer.getId(), leave.getApproverUserId())) {
                throw new IllegalArgumentException("This leave request is assigned only to the selected manager.");
            }
            return;
        }

        if (leave.getApproverType() == LeaveApproverType.OPERATION_HEAD) {
            if (reviewer.getRole() != UserRole.OPERATION_HEAD || !Objects.equals(reviewer.getId(), leave.getApproverUserId())) {
                throw new IllegalArgumentException("This leave request is assigned only to Operations Head.");
            }
            return;
        }

        throw new IllegalArgumentException("You are not allowed to review this leave request.");
    }

    private ApprovalRoute approvalRouteFor(UserAccount requester) {
        UserRole requesterRole = requester.getRole();

        if (requesterRole == UserRole.SALES_EXECUTIVE) {
            return managerRoute(requester, UserRole.SALES_MANAGER);
        }
        if (requesterRole == UserRole.TELE_CALLER) {
            return managerRoute(requester, UserRole.TELE_CALLER_MANAGER);
        }
        if (requesterRole == UserRole.MARKETING_EXECUTIVE) {
            return managerRoute(requester, UserRole.MARKETING_MANAGER);
        }

        if (requesterRole == UserRole.SALES_MANAGER
                || requesterRole == UserRole.TELE_CALLER_MANAGER
                || requesterRole == UserRole.MARKETING_MANAGER
                || requesterRole == UserRole.HR_ADMINISTRATION
                || requesterRole == UserRole.ACCOUNTS_FINANCE) {
            return operationHeadRoute();
        }

        throw new IllegalArgumentException("Leave approval route is not configured for role: " + roleLabel(requesterRole));
    }

    private ApprovalRoute managerRoute(UserAccount requester, UserRole managerRole) {
        Long approverId = null;
        String approverName = roleLabel(managerRole);

        if (requester.getCreatedByUserId() != null) {
            UserAccount creator = userAccountRepository.findById(requester.getCreatedByUserId()).orElse(null);
            if (creator != null && creator.getRole() == managerRole) {
                approverId = creator.getId();
                approverName = clean(creator.getFullName(), approverName);
            }
        }

        if (approverId == null) {
            UserAccount firstManager = userAccountRepository.findFirstByRoleOrderByCreatedAtAsc(managerRole)
                    .orElseThrow(() -> new IllegalArgumentException(roleLabel(managerRole) + " account not found. Create/login fixed manager account first."));
            approverId = firstManager.getId();
            approverName = clean(firstManager.getFullName(), approverName);
        }

        return new ApprovalRoute(LeaveApproverType.MANAGER, managerRole, approverId, approverName);
    }

    private ApprovalRoute operationHeadRoute() {
        UserAccount operationHead = userAccountRepository.findFirstByRoleOrderByCreatedAtAsc(UserRole.OPERATION_HEAD)
                .orElseThrow(() -> new IllegalArgumentException("Operation Head account not found."));
        return new ApprovalRoute(LeaveApproverType.OPERATION_HEAD, UserRole.OPERATION_HEAD, operationHead.getId(), clean(operationHead.getFullName(), "Operations Head"));
    }

    private UserAccount currentUser(String authorization) {
        return authService.currentUserFromAuthorization(authorization);
    }

    private String leaveApproverRoute(UserRole role) {
        if (role == UserRole.SALES_MANAGER) return "SMLeaveRequests";
        if (role == UserRole.TELE_CALLER_MANAGER) return "TMLeaveRequests";
        if (role == UserRole.MARKETING_MANAGER) return "MMLeaveRequests";
        return "OperationsLeaveRequests";
    }

    private String leaveRequesterRoute(UserRole role) {
        if (role == UserRole.SALES_EXECUTIVE) return "SELeaveStatus";
        if (role == UserRole.TELE_CALLER) return "TELeaveStatus";
        if (role == UserRole.MARKETING_EXECUTIVE) return "MELeaveStatus";
        return "ApplyLeave";
    }

    private LocalDate parseDate(String value, String fieldLabel) {
        String text = clean(value, "");
        if (text.isEmpty()) {
            throw new IllegalArgumentException(fieldLabel + " is required.");
        }
        try {
            return LocalDate.parse(text);
        } catch (Exception ex) {
            throw new IllegalArgumentException(fieldLabel + " must be in YYYY-MM-DD format.");
        }
    }

    private Map<String, Object> toMap(LeaveRequest leave) {
        Map<String, Object> map = new LinkedHashMap<>();
        String requesterRoleLabel = roleLabel(leave.getRequesterRole());
        String approverRoleLabel = roleLabel(leave.getApproverRole());
        String createdAt = leave.getCreatedAt() == null ? null : leave.getCreatedAt().format(DateTimeFormatter.ISO_LOCAL_DATE_TIME);
        String reviewedAt = leave.getReviewedAt() == null ? null : leave.getReviewedAt().format(DateTimeFormatter.ISO_LOCAL_DATE_TIME);

        map.put("id", leave.getLeaveId());
        map.put("leaveId", leave.getLeaveId());
        map.put("requestId", leave.getLeaveId());
        map.put("leaveKey", leave.getLeaveId() + "|" + leave.getRequesterUserId());
        map.put("requesterUserId", leave.getRequesterUserId());
        map.put("employeeUserId", leave.getRequesterUserId());
        map.put("employeeId", leave.getEmployeeId());
        map.put("executiveId", leave.getEmployeeId());
        map.put("staffId", leave.getEmployeeId());
        map.put("requesterName", leave.getRequesterName());
        map.put("employeeName", leave.getRequesterName());
        map.put("executiveName", leave.getRequesterName());
        map.put("name", leave.getRequesterName());
        map.put("email", leave.getRequesterEmail());
        map.put("phone", leave.getRequesterMobile());
        map.put("requesterEmail", leave.getRequesterEmail());
        map.put("requesterMobile", leave.getRequesterMobile());
        map.put("requesterRole", requesterRoleLabel);
        map.put("employeeRole", requesterRoleLabel);
        map.put("executiveRole", requesterRoleLabel);
        map.put("role", requesterRoleLabel);
        map.put("approverType", leave.getApproverType().label());
        map.put("approverRole", approverRoleLabel);
        map.put("approverUserId", leave.getApproverUserId());
        map.put("approverName", leave.getApproverName());
        map.put("sendTo", leave.getApproverType() == LeaveApproverType.MANAGER ? "Manager" : "Operations Head");
        map.put("sentTo", map.get("sendTo"));
        map.put("to", map.get("sendTo"));
        map.put("leaveType", leave.getLeaveType());
        map.put("type", leave.getLeaveType());
        map.put("fromDate", leave.getFromDate() == null ? "" : leave.getFromDate().toString());
        map.put("startDate", map.get("fromDate"));
        map.put("toDate", leave.getToDate() == null ? "" : leave.getToDate().toString());
        map.put("endDate", map.get("toDate"));
        map.put("totalDays", leave.getTotalDays());
        map.put("days", leave.getTotalDays() + " day" + (leave.getTotalDays() == 1 ? "" : "s"));
        map.put("reason", leave.getReason());
        map.put("message", leave.getReason());
        map.put("status", leave.getStatus().label());
        map.put("managerNote", leave.getReviewNote());
        map.put("reviewNote", leave.getReviewNote());
        map.put("note", leave.getReviewNote());
        map.put("hrVisible", leave.isHrVisible());
        map.put("approvedBy", leave.getReviewedByName());
        map.put("approvedByRole", leave.getReviewedByRole() == null ? "" : roleLabel(leave.getReviewedByRole()));
        map.put("reviewedBy", leave.getReviewedByName());
        map.put("reviewedByRole", leave.getReviewedByRole() == null ? "" : roleLabel(leave.getReviewedByRole()));
        map.put("createdAt", createdAt);
        map.put("requestedAt", createdAt);
        map.put("updatedAt", leave.getUpdatedAt() == null ? null : leave.getUpdatedAt().format(DateTimeFormatter.ISO_LOCAL_DATE_TIME));
        map.put("reviewedAt", reviewedAt);
        map.put("approvedAt", reviewedAt);
        map.put("source", "backend_leave_request");
        return map;
    }

    private String roleLabel(UserRole role) {
        if (role == null) return "User";
        if (role == UserRole.TELE_CALLER) return "CRM Executive";
        if (role == UserRole.TELE_CALLER_MANAGER) return "CRM Manager";
        String lower = role.name().toLowerCase(Locale.ROOT).replace('_', ' ');
        String[] words = lower.split(" ");
        StringBuilder builder = new StringBuilder();
        for (String word : words) {
            if (word.isEmpty()) continue;
            if (builder.length() > 0) builder.append(' ');
            builder.append(Character.toUpperCase(word.charAt(0))).append(word.substring(1));
        }
        return builder.toString();
    }

    private String firstNonBlank(String... values) {
        if (values == null) return "";
        for (String value : values) {
            if (value != null && !value.trim().isEmpty()) {
                return value;
            }
        }
        return "";
    }

    private String clean(String value, String fallback) {
        if (value == null) return fallback;
        String text = value.trim();
        return text.isEmpty() ? fallback : text;
    }

    private static class ApprovalRoute {
        private final LeaveApproverType approverType;
        private final UserRole approverRole;
        private final Long approverUserId;
        private final String approverName;

        private ApprovalRoute(LeaveApproverType approverType, UserRole approverRole, Long approverUserId, String approverName) {
            this.approverType = approverType;
            this.approverRole = approverRole;
            this.approverUserId = approverUserId;
            this.approverName = approverName;
        }
    }
}
