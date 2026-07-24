package com.aurov.backend.service;

import com.aurov.backend.dto.CreateIssueReplyRequest;
import com.aurov.backend.dto.CreateIssueRequest;
import com.aurov.backend.dto.UpdateIssueStatusRequest;
import com.aurov.backend.entity.IssueReply;
import com.aurov.backend.entity.IssueReport;
import com.aurov.backend.entity.UserAccount;
import com.aurov.backend.enums.IssueStatus;
import com.aurov.backend.enums.IssueTarget;
import com.aurov.backend.enums.UserRole;
import com.aurov.backend.repository.IssueReplyRepository;
import com.aurov.backend.repository.IssueReportRepository;
import com.aurov.backend.repository.UserAccountRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class IssueReportService {
    private final IssueReportRepository issueReportRepository;
    private final IssueReplyRepository issueReplyRepository;
    private final UserAccountRepository userAccountRepository;
    private final AuthService authService;
    private final NotificationService notificationService;

    public IssueReportService(IssueReportRepository issueReportRepository,
                              IssueReplyRepository issueReplyRepository,
                              UserAccountRepository userAccountRepository,
                              AuthService authService,
                              NotificationService notificationService) {
        this.issueReportRepository = issueReportRepository;
        this.issueReplyRepository = issueReplyRepository;
        this.userAccountRepository = userAccountRepository;
        this.authService = authService;
        this.notificationService = notificationService;
    }

    @Transactional
    public Map<String, Object> createIssue(String authorization, CreateIssueRequest request) {
        UserAccount reporter = currentUser(authorization);
        UserRole reporterRole = reporter.getRole();
        String targetText = firstNonBlank(request.getTarget(), request.getSendTo());
        IssueTarget target = IssueTarget.fromAny(targetText, reporterRole);

        if (reporterRole == UserRole.CUSTOMER) {
            target = IssueTarget.ADMIN;
        }

        if (target == IssueTarget.HR && reporterRole == UserRole.HR_ADMINISTRATION) {
            throw new IllegalArgumentException("HR support inbox is for requests raised by other employees.");
        }

        if (target == IssueTarget.MANAGER && managerFor(reporterRole) == UserRole.OPERATION_HEAD) {
            throw new IllegalArgumentException("Only sales, CRM and marketing executives can report issues to their manager. Please send this issue to Operations Head or HR.");
        }

        IssueReport issue = new IssueReport();
        issue.setIssueId("ISSUE-" + System.currentTimeMillis() + "-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        issue.setReporterUserId(reporter.getId());
        issue.setReporterName(clean(reporter.getFullName(), "User"));
        issue.setReporterEmail(clean(reporter.getEmail(), ""));
        issue.setReporterMobile(clean(reporter.getMobileNumber(), ""));
        issue.setEmployeeId(clean(reporter.getEmployeeId(), ""));
        issue.setReporterRole(reporterRole);
        issue.setTarget(target);

        UserRole managerRole = target == IssueTarget.MANAGER ? managerFor(reporterRole) : null;
        issue.setManagerRole(managerRole);
        issue.setRecipientUserId(resolveRecipientUserId(reporter, target, managerRole));
        issue.setCategory(clean(request.getCategory(), target == IssueTarget.HR ? "HR Support" : "General"));
        issue.setPriority(normalizePriority(request.getPriority()));
        issue.setTitle(clean(firstNonBlank(request.getTitle(), request.getSubject()), "Support request"));
        issue.setMessage(clean(firstNonBlank(request.getMessage(), request.getDescription()), "No issue details provided."));
        issue.setBookingId(clean(request.getBookingId(), ""));
        issue.setBookingTitle(clean(request.getBookingTitle(), ""));
        issue.setStatus(IssueStatus.OPEN);
        issue.setReporterUnreadCount(0);
        issue.setRecipientUnreadCount(1);

        IssueReport saved = issueReportRepository.save(issue);
        notifyIssueRecipient(saved, "New " + targetLabel(saved.getTarget()) + " request",
                clean(saved.getReporterName(), "Employee") + ": " + clean(saved.getTitle(), "Support request"));
        return toMapForUser(saved, reporter);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> myIssues(String authorization) {
        UserAccount user = currentUser(authorization);
        return issueReportRepository.findByReporterUserIdOrderByUpdatedAtDesc(user.getId())
                .stream()
                .map(issue -> toMapForUser(issue, user))
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> managerIssues(String authorization) {
        UserAccount manager = currentUser(authorization);
        UserRole role = manager.getRole();

        if (role != UserRole.SALES_MANAGER
                && role != UserRole.TELE_CALLER_MANAGER
                && role != UserRole.MARKETING_MANAGER) {
            throw new IllegalArgumentException("Only the assigned manager can view this manager issue inbox");
        }

        return issueReportRepository.findByTargetAndManagerRoleOrderByUpdatedAtDesc(IssueTarget.MANAGER, role)
                .stream()
                .filter(issue -> issueBelongsToManagerInbox(role, manager.getId(), issue))
                .map(issue -> toMapForUser(issue, manager))
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> operationsHeadIssues(String authorization) {
        UserAccount operationsHead = currentUser(authorization);
        if (operationsHead.getRole() != UserRole.OPERATION_HEAD) {
            throw new IllegalArgumentException("Only Operations Head can view the Operations Head issue inbox");
        }

        return issueReportRepository.findByTargetOrderByUpdatedAtDesc(IssueTarget.ADMIN)
                .stream()
                .map(issue -> toMapForUser(issue, operationsHead))
                .collect(Collectors.toList());
    }

    // Backward-compatible service name for older callers.
    public List<Map<String, Object>> adminIssues(String authorization) {
        return operationsHeadIssues(authorization);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> hrIssues(String authorization) {
        UserAccount hr = currentUser(authorization);
        if (hr.getRole() != UserRole.HR_ADMINISTRATION) {
            throw new IllegalArgumentException("Only HR can view the HR support inbox");
        }

        return issueReportRepository.findByTargetOrderByUpdatedAtDesc(IssueTarget.HR)
                .stream()
                .map(issue -> toMapForUser(issue, hr))
                .collect(Collectors.toList());
    }

    @Transactional
    public Map<String, Object> issueDetails(String authorization, String issueId) {
        UserAccount user = currentUser(authorization);
        IssueReport issue = issueReportRepository.findByIssueId(issueId)
                .orElseThrow(() -> new IllegalArgumentException("Support ticket not found"));
        requireCanViewIssue(user, issue);
        markReadForViewer(issue, user);
        return toMapForUser(issueReportRepository.save(issue), user);
    }

    @Transactional
    public Map<String, Object> updateStatus(String authorization, String issueId, UpdateIssueStatusRequest request) {
        UserAccount reviewer = currentUser(authorization);
        IssueReport issue = issueReportRepository.findByIssueId(issueId)
                .orElseThrow(() -> new IllegalArgumentException("Support ticket not found"));

        requireCanReview(reviewer, reviewer.getRole(), issue);

        IssueStatus currentStatus = issue.getStatus();
        IssueStatus status = IssueStatus.fromAny(request.getStatus());
        String replyText = firstNonBlank(request.getReply(), request.getNote());

        if (isTerminal(currentStatus)) {
            throw new IllegalArgumentException("This ticket is already resolved or closed.");
        }

        issue.setStatus(status);
        issue.setRecipientUnreadCount(0);
        issue.setReporterUnreadCount(issue.getReporterUnreadCount() + 1);
        if (!replyText.trim().isEmpty()) {
            issue.setReply(clean(replyText, issue.getReply()));
            issueReplyRepository.save(buildReply(issue, reviewer, replyText, status));
        }

        IssueReport saved = issueReportRepository.save(issue);
        notificationService.notifyUser(
                saved.getReporterUserId(),
                targetLabel(saved.getTarget()) + " support ticket updated",
                clean(saved.getTitle(), "Support ticket") + " is now " + status.label() + ".",
                "SUPPORT",
                "HR_SUPPORT_TICKET",
                saved.getIssueId(),
                issueReporterRoute(saved.getReporterRole())
        );
        return toMapForUser(saved, reviewer);
    }

    @Transactional
    public List<Map<String, Object>> issueReplies(String authorization, String issueId) {
        UserAccount user = currentUser(authorization);
        IssueReport issue = issueReportRepository.findByIssueId(issueId)
                .orElseThrow(() -> new IllegalArgumentException("Support ticket not found"));

        requireCanViewIssue(user, issue);
        markReadForViewer(issue, user);
        issueReportRepository.save(issue);

        return issueReplyRepository.findByIssueIdOrderByCreatedAtAsc(issue.getIssueId())
                .stream()
                .map(this::toReplyMap)
                .collect(Collectors.toList());
    }

    @Transactional
    public Map<String, Object> createReply(String authorization, String issueId, CreateIssueReplyRequest request) {
        UserAccount sender = currentUser(authorization);
        IssueReport issue = issueReportRepository.findByIssueId(issueId)
                .orElseThrow(() -> new IllegalArgumentException("Support ticket not found"));

        requireCanViewIssue(sender, issue);

        if (isTerminal(issue.getStatus())) {
            throw new IllegalArgumentException("This ticket is resolved or closed. Create a new ticket for additional help.");
        }

        boolean senderIsReporter = Objects.equals(sender.getId(), issue.getReporterUserId());
        if (!senderIsReporter) {
            requireCanReview(sender, sender.getRole(), issue);
        }

        String replyText = clean(firstNonBlank(request.getMessage(), request.getReply(), request.getNote()), "");
        if (replyText.isEmpty()) {
            throw new IllegalArgumentException("Reply message is required");
        }

        IssueStatus status;
        if (request.getStatus() == null || request.getStatus().trim().isEmpty()) {
            status = senderIsReporter ? IssueStatus.OPEN : IssueStatus.REPLIED;
        } else {
            status = IssueStatus.fromAny(request.getStatus());
        }

        issue.setStatus(status);
        if (senderIsReporter) {
            issue.setReporterUnreadCount(0);
            issue.setRecipientUnreadCount(issue.getRecipientUnreadCount() + 1);
        } else {
            issue.setReply(replyText);
            issue.setRecipientUnreadCount(0);
            issue.setReporterUnreadCount(issue.getReporterUnreadCount() + 1);
        }

        issueReplyRepository.save(buildReply(issue, sender, replyText, status));
        IssueReport saved = issueReportRepository.save(issue);
        if (senderIsReporter) {
            notifyIssueRecipient(saved, "New reply on " + targetLabel(saved.getTarget()) + " support ticket",
                    clean(sender.getFullName(), "Employee") + " replied to " + clean(saved.getTitle(), "a support ticket") + ".");
        } else {
            notificationService.notifyUser(
                    saved.getReporterUserId(),
                    targetLabel(saved.getTarget()) + " replied to your support ticket",
                    clean(sender.getFullName(), "Support team") + " replied to " + clean(saved.getTitle(), "your support ticket") + ".",
                    "SUPPORT",
                    "HR_SUPPORT_TICKET",
                    saved.getIssueId(),
                    issueReporterRoute(saved.getReporterRole())
            );
        }
        return toMapForUser(saved, sender);
    }

    private boolean isTerminal(IssueStatus status) {
        return status == IssueStatus.RESOLVED || status == IssueStatus.CLOSED;
    }

    private UserAccount currentUser(String authorization) {
        return authService.currentUserFromAuthorization(authorization);
    }

    private void notifyIssueRecipient(IssueReport issue, String title, String message) {
        if (issue.getTarget() == IssueTarget.HR) {
            notificationService.notifyRole(UserRole.HR_ADMINISTRATION, title, message,
                    "SUPPORT", "HR_SUPPORT_TICKET", issue.getIssueId(), "HRSupport");
            return;
        }
        if (issue.getTarget() == IssueTarget.MANAGER && issue.getRecipientUserId() != null) {
            notificationService.notifyUser(issue.getRecipientUserId(), title, message,
                    "ISSUE", "ISSUE_REPORT", issue.getIssueId(), issueManagerRoute(issue.getManagerRole()));
            return;
        }
        notificationService.notifyRole(UserRole.OPERATION_HEAD, title, message,
                "ISSUE", "ISSUE_REPORT", issue.getIssueId(), "OperationsReportsCenter");
    }

    private String issueManagerRoute(UserRole role) {
        if (role == UserRole.SALES_MANAGER) return "SMExecutiveIssues";
        if (role == UserRole.TELE_CALLER_MANAGER) return "TMExecutiveIssues";
        if (role == UserRole.MARKETING_MANAGER) return "MMExecutiveIssues";
        return "OperationsIssues";
    }

    private String issueReporterRoute(UserRole role) {
        if (role == UserRole.SALES_MANAGER) return "SMSupport";
        if (role == UserRole.TELE_CALLER_MANAGER) return "TMSupport";
        if (role == UserRole.MARKETING_MANAGER) return "MarketingManagerSupport";
        if (role == UserRole.OPERATION_HEAD || role == UserRole.MANAGING_DIRECTOR) return "OperationsHRSupport";
        if (role == UserRole.ACCOUNTS_FINANCE) return "FinanceSupport";
        if (role == UserRole.SALES_EXECUTIVE) return "SEIssueStatus";
        if (role == UserRole.TELE_CALLER) return "TEIssueStatus";
        if (role == UserRole.MARKETING_EXECUTIVE) return "MEIssueStatus";
        if (role == UserRole.CUSTOMER) return "SupportScreen";
        return "Notifications";
    }

    private void requireCanViewIssue(UserAccount user, IssueReport issue) {
        if (Objects.equals(user.getId(), issue.getReporterUserId())) {
            return;
        }
        requireCanReview(user, user.getRole(), issue);
    }

    private IssueReply buildReply(IssueReport issue, UserAccount sender, String message, IssueStatus status) {
        IssueReply reply = new IssueReply();
        reply.setReplyId("REPLY-" + System.currentTimeMillis() + "-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        reply.setIssueId(issue.getIssueId());
        reply.setSenderUserId(sender.getId());
        reply.setSenderName(clean(sender.getFullName(), "User"));
        reply.setSenderEmail(clean(sender.getEmail(), ""));
        reply.setSenderRole(sender.getRole());
        reply.setMessage(clean(message, ""));
        reply.setStatusSnapshot(status);
        return reply;
    }

    private void requireCanReview(UserAccount reviewer, UserRole reviewerRole, IssueReport issue) {
        if (issue.getTarget() == IssueTarget.HR) {
            if (reviewerRole == UserRole.HR_ADMINISTRATION) {
                return;
            }
            throw new IllegalArgumentException("This support ticket is assigned only to HR");
        }

        if (issue.getTarget() == IssueTarget.ADMIN) {
            if (reviewerRole == UserRole.OPERATION_HEAD) {
                return;
            }
            throw new IllegalArgumentException("This issue was sent only to Operations Head");
        }

        if (issue.getTarget() == IssueTarget.MANAGER && reviewerRole == issue.getManagerRole()) {
            Long recipientUserId = issue.getRecipientUserId();
            if (recipientUserId != null && reviewer != null && Objects.equals(recipientUserId, reviewer.getId())) {
                return;
            }
            throw new IllegalArgumentException("This issue was sent only to the selected manager profile");
        }

        throw new IllegalArgumentException("You are not allowed to access this support ticket");
    }

    private Long resolveRecipientUserId(UserAccount reporter, IssueTarget target, UserRole managerRole) {
        if (target == IssueTarget.HR) {
            return userAccountRepository.findFirstByRoleOrderByCreatedAtAsc(UserRole.HR_ADMINISTRATION)
                    .map(UserAccount::getId)
                    .orElse(null);
        }

        if (target == IssueTarget.ADMIN) {
            return userAccountRepository.findFirstByRoleOrderByCreatedAtAsc(UserRole.OPERATION_HEAD)
                    .map(UserAccount::getId)
                    .orElse(null);
        }

        if (target != IssueTarget.MANAGER || managerRole == null || reporter == null) {
            return null;
        }

        Long creatorUserId = reporter.getCreatedByUserId();
        if (creatorUserId != null) {
            UserAccount creator = userAccountRepository.findById(creatorUserId).orElse(null);
            if (creator != null && creator.getRole() == managerRole) {
                return creator.getId();
            }
        }

        return userAccountRepository.findFirstByRoleOrderByCreatedAtAsc(managerRole)
                .map(UserAccount::getId)
                .orElse(null);
    }

    private UserRole managerFor(UserRole reporterRole) {
        if (reporterRole == UserRole.SALES_EXECUTIVE) return UserRole.SALES_MANAGER;
        if (reporterRole == UserRole.TELE_CALLER) return UserRole.TELE_CALLER_MANAGER;
        if (reporterRole == UserRole.MARKETING_EXECUTIVE) return UserRole.MARKETING_MANAGER;
        return UserRole.OPERATION_HEAD;
    }

    private boolean issueBelongsToManagerInbox(UserRole managerRole, Long managerUserId, IssueReport issue) {
        if (issue == null || issue.getTarget() != IssueTarget.MANAGER) return false;
        if (issue.getReporterRole() == UserRole.CUSTOMER) return false;
        if (issue.getRecipientUserId() != null
                && (managerUserId == null || !Objects.equals(issue.getRecipientUserId(), managerUserId))) return false;
        if (managerRole == UserRole.SALES_MANAGER) return issue.getReporterRole() == UserRole.SALES_EXECUTIVE;
        if (managerRole == UserRole.TELE_CALLER_MANAGER) return issue.getReporterRole() == UserRole.TELE_CALLER;
        if (managerRole == UserRole.MARKETING_MANAGER) return issue.getReporterRole() == UserRole.MARKETING_EXECUTIVE;
        return false;
    }

    private void markReadForViewer(IssueReport issue, UserAccount user) {
        if (Objects.equals(user.getId(), issue.getReporterUserId())) {
            issue.setReporterUnreadCount(0);
        } else {
            issue.setRecipientUnreadCount(0);
        }
    }

    private Map<String, Object> toReplyMap(IssueReply reply) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", reply.getReplyId());
        map.put("replyId", reply.getReplyId());
        map.put("issueId", reply.getIssueId());
        map.put("senderUserId", reply.getSenderUserId());
        map.put("senderName", reply.getSenderName());
        map.put("senderEmail", reply.getSenderEmail());
        map.put("senderRole", roleLabel(reply.getSenderRole()));
        map.put("message", reply.getMessage());
        map.put("reply", reply.getMessage());
        map.put("note", reply.getMessage());
        map.put("status", reply.getStatusSnapshot() == null ? "" : reply.getStatusSnapshot().label());
        map.put("createdAt", reply.getCreatedAt() == null ? null : reply.getCreatedAt().format(DateTimeFormatter.ISO_LOCAL_DATE_TIME));
        return map;
    }

    private Map<String, Object> toMapForUser(IssueReport issue, UserAccount viewer) {
        Map<String, Object> map = toMap(issue);
        boolean reporter = viewer != null && Objects.equals(viewer.getId(), issue.getReporterUserId());
        map.put("unreadCount", reporter ? issue.getReporterUnreadCount() : issue.getRecipientUnreadCount());
        map.put("viewerIsReporter", reporter);
        map.put("canReply", !isTerminal(issue.getStatus()));
        map.put("canManage", !reporter && viewer != null && canReview(viewer, issue));
        return map;
    }

    private boolean canReview(UserAccount reviewer, IssueReport issue) {
        try {
            requireCanReview(reviewer, reviewer.getRole(), issue);
            return true;
        } catch (IllegalArgumentException ex) {
            return false;
        }
    }

    private Map<String, Object> toMap(IssueReport issue) {
        Map<String, Object> map = new LinkedHashMap<>();
        String roleLabel = roleLabel(issue.getReporterRole());
        String targetLabel = targetLabel(issue.getTarget());

        map.put("id", issue.getIssueId());
        map.put("issueId", issue.getIssueId());
        map.put("ticketId", issue.getIssueId());
        map.put("issueKey", issue.getIssueId() + "|" + issue.getReporterUserId());
        map.put("reporterUserId", issue.getReporterUserId());
        map.put("reportedById", issue.getReporterUserId());
        map.put("senderId", issue.getReporterUserId());
        map.put("employeeId", issue.getEmployeeId());
        map.put("executiveId", issue.getEmployeeId());
        map.put("customerId", issue.getReporterRole() == UserRole.CUSTOMER ? issue.getReporterUserId() : null);
        map.put("reporterName", issue.getReporterName());
        map.put("reportedBy", issue.getReporterName());
        map.put("senderName", issue.getReporterName());
        map.put("employeeName", issue.getReporterName());
        map.put("executiveName", issue.getReporterName());
        map.put("customerName", issue.getReporterName());
        map.put("reporterEmail", issue.getReporterEmail());
        map.put("email", issue.getReporterEmail());
        map.put("phone", issue.getReporterMobile());
        map.put("reporterMobile", issue.getReporterMobile());
        map.put("role", roleLabel);
        map.put("reporterRole", roleLabel);
        map.put("reportedByRole", roleLabel);
        map.put("senderRole", roleLabel);
        map.put("employeeRole", roleLabel);
        map.put("executiveRole", roleLabel);
        map.put("target", targetLabel);
        map.put("sendTo", targetLabel);
        map.put("sentTo", targetLabel);
        map.put("to", targetLabel);
        map.put("managerRole", issue.getManagerRole() == null ? "" : roleLabel(issue.getManagerRole()));
        map.put("recipientUserId", issue.getRecipientUserId());
        map.put("managerUserId", issue.getRecipientUserId());
        map.put("receiverUserId", issue.getRecipientUserId());
        map.put("category", issue.getCategory());
        map.put("type", issue.getCategory());
        map.put("priority", issue.getPriority());
        map.put("title", issue.getTitle());
        map.put("subject", issue.getTitle());
        map.put("issueTitle", issue.getTitle());
        map.put("message", issue.getMessage());
        map.put("description", issue.getMessage());
        map.put("issue", issue.getMessage());
        map.put("details", issue.getMessage());
        map.put("bookingId", issue.getBookingId());
        map.put("bookingTitle", issue.getBookingTitle());
        map.put("status", issue.getStatus().label());
        map.put("adminStatus", issue.getStatus().label());
        map.put("managerNote", issue.getReply());
        map.put("reply", issue.getReply());
        map.put("reporterUnreadCount", issue.getReporterUnreadCount());
        map.put("recipientUnreadCount", issue.getRecipientUnreadCount());
        map.put("createdAt", issue.getCreatedAt() == null ? null : issue.getCreatedAt().format(DateTimeFormatter.ISO_LOCAL_DATE_TIME));
        map.put("reportedAt", issue.getCreatedAt() == null ? null : issue.getCreatedAt().format(DateTimeFormatter.ISO_LOCAL_DATE_TIME));
        map.put("updatedAt", issue.getUpdatedAt() == null ? null : issue.getUpdatedAt().format(DateTimeFormatter.ISO_LOCAL_DATE_TIME));

        List<Map<String, Object>> replies = issueReplyRepository.findByIssueIdOrderByCreatedAtAsc(issue.getIssueId())
                .stream()
                .map(this::toReplyMap)
                .collect(Collectors.toList());
        map.put("replies", replies);
        map.put("replyCount", replies.size());
        if (!replies.isEmpty()) {
            Map<String, Object> latestReply = replies.get(replies.size() - 1);
            map.put("latestReply", latestReply);
            map.put("latestReplyMessage", latestReply.get("message"));
            map.put("latestReplyBy", latestReply.get("senderName"));
            map.put("latestReplyRole", latestReply.get("senderRole"));
        }

        map.put("source", issue.getTarget() == IssueTarget.HR ? "backend_hr_support" : "backend_issue_report");
        return map;
    }

    private String targetLabel(IssueTarget target) {
        if (target == IssueTarget.HR) return "HR";
        if (target == IssueTarget.ADMIN) return "Operations Head";
        return "Manager";
    }

    private String roleLabel(UserRole role) {
        if (role == null) return "User";
        String lower = role.name().toLowerCase(Locale.ROOT).replace('_', ' ');
        String[] words = lower.split(" ");
        StringBuilder builder = new StringBuilder();
        for (String word : words) {
            if (word.isEmpty()) continue;
            if (builder.length() > 0) builder.append(' ');
            builder.append(Character.toUpperCase(word.charAt(0))).append(word.substring(1));
        }
        if (role == UserRole.TELE_CALLER) return "CRM Executive";
        if (role == UserRole.TELE_CALLER_MANAGER) return "CRM Manager";
        if (role == UserRole.HR_ADMINISTRATION) return "HR & Administration";
        return builder.toString();
    }

    private String normalizePriority(String value) {
        String priority = clean(value, "Medium");
        if (priority.equalsIgnoreCase("Normal")) return "Medium";
        if (priority.equalsIgnoreCase("Urgent")) return "High";
        if (!priority.equalsIgnoreCase("Low") && !priority.equalsIgnoreCase("Medium") && !priority.equalsIgnoreCase("High")) {
            return "Medium";
        }
        return Character.toUpperCase(priority.charAt(0)) + priority.substring(1).toLowerCase(Locale.ROOT);
    }

    private String firstNonBlank(String... values) {
        if (values == null) return "";
        for (String value : values) {
            if (value != null && !value.trim().isEmpty()) return value;
        }
        return "";
    }

    private String clean(String value, String fallback) {
        if (value == null) return fallback;
        String text = value.trim();
        return text.isEmpty() ? fallback : text;
    }
}
