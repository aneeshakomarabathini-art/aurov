package com.aurov.backend.service;

import com.aurov.backend.dto.UpdateSalesWorkReviewRequest;
import com.aurov.backend.entity.SalesWorkAssignment;
import com.aurov.backend.entity.SalesWorkSubmission;
import com.aurov.backend.entity.UserAccount;
import com.aurov.backend.enums.UserRole;
import com.aurov.backend.repository.SalesWorkAssignmentRepository;
import com.aurov.backend.repository.SalesWorkSubmissionRepository;
import com.aurov.backend.repository.UserAccountRepository;
import com.aurov.backend.util.EmailNormalizer;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.core.io.UrlResource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.net.MalformedURLException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class SalesWorkService {
    private final SalesWorkAssignmentRepository assignmentRepository;
    private final SalesWorkSubmissionRepository submissionRepository;
    private final UserAccountRepository userAccountRepository;
    private final AuthService authService;
    private final NotificationService notificationService;
    private final Path uploadRoot;

    public SalesWorkService(SalesWorkAssignmentRepository assignmentRepository,
                            SalesWorkSubmissionRepository submissionRepository,
                            UserAccountRepository userAccountRepository,
                            AuthService authService,
                            NotificationService notificationService,
                            @Value("${app.upload-dir:uploads}") String uploadDir) {
        this.assignmentRepository = assignmentRepository;
        this.submissionRepository = submissionRepository;
        this.userAccountRepository = userAccountRepository;
        this.authService = authService;
        this.notificationService = notificationService;
        this.uploadRoot = Paths.get(uploadDir).toAbsolutePath().normalize();
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> salesExecutives(String authorization) {
        UserAccount manager = currentUser(authorization);
        UserRole executiveRole = executiveRoleForManager(manager.getRole());

        return userAccountRepository.findByRoleInOrderByCreatedAtDesc(List.of(executiveRole))
                .stream()
                .filter(user -> user.getCreatedByUserId() == null || Objects.equals(user.getCreatedByUserId(), manager.getId()))
                .map(this::employeeMap)
                .collect(Collectors.toList());
    }

    @Transactional
    public Map<String, Object> assignPdfWork(String authorization,
                                             String executiveId,
                                             String executiveEmail,
                                             String executiveName,
                                             String title,
                                             String description,
                                             String priority,
                                             String dueDate,
                                             String workDate,
                                             MultipartFile pdf) {
        UserAccount manager = currentUser(authorization);
        UserRole expectedExecutiveRole = executiveRoleForManager(manager.getRole());
        validatePdf(pdf, "Assigned work PDF is required.");

        UserAccount executive = findExecutiveByRole(expectedExecutiveRole, executiveId, executiveEmail, executiveName);
        if (executive.getCreatedByUserId() != null && !Objects.equals(executive.getCreatedByUserId(), manager.getId())) {
            throw new IllegalArgumentException("This " + roleLabel(expectedExecutiveRole) + " is assigned to another manager.");
        }

        String assignmentId = workPrefix(manager.getRole()) + "-WORK-" + System.currentTimeMillis() + "-" + randomCode();
        StoredFile storedFile = storePdf(pdf, workFolder(manager.getRole(), "assigned"), assignmentId);

        SalesWorkAssignment assignment = new SalesWorkAssignment();
        assignment.setAssignmentId(assignmentId);
        assignment.setManagerUserId(manager.getId());
        assignment.setManagerName(clean(manager.getFullName(), roleLabel(manager.getRole())));
        assignment.setManagerEmail(clean(manager.getEmail(), ""));
        assignment.setExecutiveUserId(executive.getId());
        assignment.setExecutiveEmployeeId(clean(executive.getEmployeeId(), ""));
        assignment.setExecutiveName(clean(executive.getFullName(), roleLabel(executive.getRole())));
        assignment.setExecutiveEmail(clean(executive.getEmail(), ""));
        assignment.setTitle(clean(title, "Assigned PDF Work"));
        assignment.setDescription(clean(description, "Open the assigned PDF and complete the work."));
        assignment.setPriority(normalizePriority(priority));
        assignment.setDueDate(clean(dueDate, ""));
        assignment.setWorkDate(parseDateOrToday(workDate));
        assignment.setPdfFileName(storedFile.originalName);
        assignment.setPdfContentType(storedFile.contentType);
        assignment.setPdfSize(storedFile.size);
        assignment.setPdfStoragePath(storedFile.path.toString());
        assignment.setStatus("Assigned");

        SalesWorkAssignment saved = assignmentRepository.save(assignment);
        notificationService.notifyUser(
                executive.getId(),
                "New PDF work assigned",
                clean(manager.getFullName(), roleLabel(manager.getRole())) + " assigned: " + saved.getTitle(),
                "WORK",
                "SALES_WORK_ASSIGNMENT",
                saved.getAssignmentId(),
                executiveAssignmentRoute(executive.getRole())
        );
        return assignmentMap(saved);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> myAssignments(String authorization) {
        UserAccount executive = currentUser(authorization);
        requireExecutiveRole(executive);

        return assignmentRepository.findByExecutiveUserIdOrderByCreatedAtDesc(executive.getId())
                .stream()
                .map(this::assignmentMap)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> managerAssignments(String authorization) {
        UserAccount manager = currentUser(authorization);
        requireManagerRole(manager);

        return assignmentRepository.findByManagerUserIdOrderByCreatedAtDesc(manager.getId())
                .stream()
                .map(this::assignmentMap)
                .collect(Collectors.toList());
    }

    @Transactional
    public Map<String, Object> submitCompletedWork(String authorization,
                                                   String assignmentId,
                                                   String remarks,
                                                   String workDate,
                                                   MultipartFile pdf) {
        UserAccount executive = currentUser(authorization);
        requireExecutiveRole(executive);
        validatePdf(pdf, "Completed work PDF is required.");

        SalesWorkAssignment assignment = assignmentRepository.findByAssignmentId(clean(assignmentId, ""))
                .orElseThrow(() -> new IllegalArgumentException("Assigned work not found."));

        if (!Objects.equals(assignment.getExecutiveUserId(), executive.getId())) {
            throw new IllegalArgumentException("This assigned work belongs to another " + roleLabel(executive.getRole()) + ".");
        }

        String submissionId = workPrefix(executive.getRole()) + "-SUBMIT-" + System.currentTimeMillis() + "-" + randomCode();
        StoredFile storedFile = storePdf(pdf, workFolder(executive.getRole(), "submitted"), submissionId);

        SalesWorkSubmission submission = new SalesWorkSubmission();
        submission.setSubmissionId(submissionId);
        submission.setAssignmentId(assignment.getAssignmentId());
        submission.setManagerUserId(assignment.getManagerUserId());
        submission.setManagerName(assignment.getManagerName());
        submission.setExecutiveUserId(executive.getId());
        submission.setExecutiveEmployeeId(clean(executive.getEmployeeId(), ""));
        submission.setExecutiveName(clean(executive.getFullName(), roleLabel(executive.getRole())));
        submission.setExecutiveEmail(clean(executive.getEmail(), ""));
        submission.setTitle(assignment.getTitle());
        submission.setRemarks(clean(remarks, "Completed work submitted."));
        submission.setWorkDate(parseDateOrDefault(workDate, assignment.getWorkDate()));
        submission.setSubmittedFileName(storedFile.originalName);
        submission.setSubmittedContentType(storedFile.contentType);
        submission.setSubmittedSize(storedFile.size);
        submission.setSubmittedStoragePath(storedFile.path.toString());
        submission.setAssignedPdfName(assignment.getPdfFileName());
        submission.setStatus("Uploaded");
        submission.setReviewStatus("Pending Review");

        assignment.setStatus("Completed");
        assignmentRepository.save(assignment);
        SalesWorkSubmission saved = submissionRepository.save(submission);
        notificationService.notifyUser(
                assignment.getManagerUserId(),
                "Completed work submitted",
                clean(executive.getFullName(), roleLabel(executive.getRole())) + " submitted: " + clean(assignment.getTitle(), "Assigned work"),
                "WORK",
                "SALES_WORK_SUBMISSION",
                saved.getSubmissionId(),
                managerSubmissionRoute(managerRoleForExecutive(executive.getRole()))
        );
        return submissionMap(saved);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> mySubmissions(String authorization) {
        UserAccount executive = currentUser(authorization);
        requireExecutiveRole(executive);

        return submissionRepository.findByExecutiveUserIdOrderByCreatedAtDesc(executive.getId())
                .stream()
                .map(this::submissionMap)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> managerSubmissions(String authorization) {
        UserAccount manager = currentUser(authorization);
        requireManagerRole(manager);

        return submissionRepository.findByManagerUserIdOrderByCreatedAtDesc(manager.getId())
                .stream()
                .map(this::submissionMap)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public Map<String, Object> executiveDetails(String authorization, String executiveKey) {
        UserAccount manager = currentUser(authorization);
        requireManagerRole(manager);
        UserAccount executive = findExecutiveForManager(manager, executiveKey);

        List<SalesWorkAssignment> assignments = assignmentRepository
                .findByManagerUserIdAndExecutiveUserIdOrderByCreatedAtDesc(manager.getId(), executive.getId());
        List<SalesWorkSubmission> submissions = submissionRepository
                .findByManagerUserIdAndExecutiveUserIdOrderByCreatedAtDesc(manager.getId(), executive.getId());

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("employee", employeeMap(executive));
        data.put("performance", buildPerformanceMap(executive, assignments, submissions));
        data.put("recentAssignments", assignments.stream().limit(5).map(this::assignmentMap).collect(Collectors.toList()));
        data.put("recentSubmissions", submissions.stream().limit(5).map(this::submissionMap).collect(Collectors.toList()));
        return data;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> executivePerformance(String authorization, String executiveKey) {
        UserAccount manager = currentUser(authorization);
        requireManagerRole(manager);
        UserAccount executive = findExecutiveForManager(manager, executiveKey);

        List<SalesWorkAssignment> assignments = assignmentRepository
                .findByManagerUserIdAndExecutiveUserIdOrderByCreatedAtDesc(manager.getId(), executive.getId());
        List<SalesWorkSubmission> submissions = submissionRepository
                .findByManagerUserIdAndExecutiveUserIdOrderByCreatedAtDesc(manager.getId(), executive.getId());

        Map<String, Object> data = buildPerformanceMap(executive, assignments, submissions);
        data.put("employee", employeeMap(executive));
        data.put("assignments", assignments.stream().map(this::assignmentMap).collect(Collectors.toList()));
        data.put("submissions", submissions.stream().map(this::submissionMap).collect(Collectors.toList()));
        return data;
    }


    @Transactional
    public Map<String, Object> updateReview(String authorization, String submissionId, UpdateSalesWorkReviewRequest request) {
        UserAccount manager = currentUser(authorization);
        requireManagerRole(manager);

        SalesWorkSubmission submission = submissionRepository.findBySubmissionId(submissionId)
                .orElseThrow(() -> new IllegalArgumentException("Submitted work not found."));

        if (!Objects.equals(submission.getManagerUserId(), manager.getId())) {
            throw new IllegalArgumentException("This submitted work belongs to another manager.");
        }

        String nextStatus = normalizeReviewStatus(request == null ? null : request.getStatus());
        submission.setReviewStatus(nextStatus);
        submission.setReviewNote(clean(request == null ? "" : request.getNote(), ""));
        submission.setReviewedAt(LocalDateTime.now());
        SalesWorkSubmission saved = submissionRepository.save(submission);
        notificationService.notifyUser(
                saved.getExecutiveUserId(),
                "Submitted work reviewed",
                clean(saved.getTitle(), "Submitted work") + " was marked " + nextStatus + ".",
                "WORK",
                "SALES_WORK_SUBMISSION",
                saved.getSubmissionId(),
                executiveSubmissionRoute(executiveRoleForManager(manager.getRole()))
        );
        return submissionMap(saved);
    }

    @Transactional(readOnly = true)
    public FileDownload assignmentPdf(String authorization, String assignmentId) {
        UserAccount user = currentUser(authorization);
        SalesWorkAssignment assignment = assignmentRepository.findByAssignmentId(assignmentId)
                .orElseThrow(() -> new IllegalArgumentException("Assigned work not found."));
        boolean participant = Objects.equals(assignment.getExecutiveUserId(), user.getId()) || Objects.equals(assignment.getManagerUserId(), user.getId());
        boolean oversight = user.getRole() == UserRole.OPERATION_HEAD || user.getRole() == UserRole.MANAGING_DIRECTOR;
        if (!participant && !oversight) throw new AccessDeniedException("You do not have access to this assigned PDF.");
        return fileDownload(assignment.getPdfStoragePath(), assignment.getPdfFileName(), assignment.getPdfContentType());
    }

    @Transactional(readOnly = true)
    public FileDownload submissionPdf(String authorization, String submissionId) {
        UserAccount user = currentUser(authorization);
        SalesWorkSubmission submission = submissionRepository.findBySubmissionId(submissionId)
                .orElseThrow(() -> new IllegalArgumentException("Submitted work not found."));
        boolean participant = Objects.equals(submission.getExecutiveUserId(), user.getId()) || Objects.equals(submission.getManagerUserId(), user.getId());
        boolean oversight = user.getRole() == UserRole.OPERATION_HEAD || user.getRole() == UserRole.MANAGING_DIRECTOR;
        if (!participant && !oversight) throw new AccessDeniedException("You do not have access to this submitted PDF.");
        return fileDownload(submission.getSubmittedStoragePath(), submission.getSubmittedFileName(), submission.getSubmittedContentType());
    }

    private String executiveAssignmentRoute(UserRole role) {
        if (role == UserRole.SALES_EXECUTIVE) return "SEAssignedTasks";
        if (role == UserRole.TELE_CALLER) return "TEAssignedTasks";
        if (role == UserRole.MARKETING_EXECUTIVE) return "MEAssignedTasks";
        return "Notifications";
    }

    private String executiveSubmissionRoute(UserRole role) {
        if (role == UserRole.SALES_EXECUTIVE) return "SESubmitCompletedWork";
        if (role == UserRole.TELE_CALLER) return "TESubmitCompletedWork";
        if (role == UserRole.MARKETING_EXECUTIVE) return "MESubmitCompletedWork";
        return "Notifications";
    }

    private String managerSubmissionRoute(UserRole role) {
        if (role == UserRole.SALES_MANAGER) return "SMSubmittedWorkReview";
        if (role == UserRole.TELE_CALLER_MANAGER) return "TMSubmittedWorkReview";
        if (role == UserRole.MARKETING_MANAGER) return "MMSubmittedWorkReview";
        return "Notifications";
    }

    private UserAccount findExecutiveForManager(UserAccount manager, String executiveKey) {
        UserRole expectedRole = executiveRoleForManager(manager.getRole());
        String key = clean(executiveKey, "");
        if (key.isEmpty()) {
            throw new IllegalArgumentException(roleLabel(expectedRole) + " id is required.");
        }

        List<UserAccount> executives = userAccountRepository.findByRoleInOrderByCreatedAtDesc(List.of(expectedRole));
        for (UserAccount user : executives) {
            boolean belongsToManager = user.getCreatedByUserId() == null || Objects.equals(user.getCreatedByUserId(), manager.getId());
            if (!belongsToManager) continue;

            String userId = user.getId() == null ? "" : String.valueOf(user.getId());
            String empId = clean(user.getEmployeeId(), "");
            String email = clean(user.getEmail(), "");

            if (key.equalsIgnoreCase(userId) || key.equalsIgnoreCase(empId) || key.equalsIgnoreCase(email)) {
                return user;
            }
        }

        throw new IllegalArgumentException(roleLabel(expectedRole) + " not found for this manager.");
    }

    private Map<String, Object> buildPerformanceMap(UserAccount executive,
                                                     List<SalesWorkAssignment> assignments,
                                                     List<SalesWorkSubmission> submissions) {
        long assignedCount = assignments == null ? 0 : assignments.size();
        long submittedCount = submissions == null ? 0 : submissions.size();
        long approvedCount = submissions == null ? 0 : submissions.stream()
                .filter(item -> clean(item.getReviewStatus(), "").equalsIgnoreCase("Approved"))
                .count();
        long changesRequestedCount = submissions == null ? 0 : submissions.stream()
                .filter(item -> clean(item.getReviewStatus(), "").toLowerCase(Locale.ROOT).contains("change"))
                .count();
        long pendingReviewCount = submissions == null ? 0 : submissions.stream()
                .filter(item -> clean(item.getReviewStatus(), "").toLowerCase(Locale.ROOT).contains("pending"))
                .count();
        long pendingAssignedCount = Math.max(0, assignedCount - submittedCount);
        int score = assignedCount == 0 ? 0 : (int) Math.min(100, Math.round((submittedCount * 100.0) / assignedCount));

        Map<String, Object> map = new LinkedHashMap<>();
        map.put("employeeId", clean(executive.getEmployeeId(), String.valueOf(executive.getId())));
        map.put("executiveId", clean(executive.getEmployeeId(), String.valueOf(executive.getId())));
        map.put("executiveUserId", executive.getId());
        map.put("employeeName", clean(executive.getFullName(), roleLabel(executive.getRole())));
        map.put("role", executive.getRole().name());
        map.put("roleLabel", roleLabel(executive.getRole()));
        map.put("assignedCount", assignedCount);
        map.put("submittedCount", submittedCount);
        map.put("completedCount", submittedCount);
        map.put("approvedCount", approvedCount);
        map.put("pendingAssignedCount", pendingAssignedCount);
        map.put("pendingReviewCount", pendingReviewCount);
        map.put("changesRequestedCount", changesRequestedCount);
        map.put("score", score);
        map.put("status", assignedCount == 0 ? "No Work Assigned" : pendingAssignedCount == 0 ? "Work Submitted" : "Work Pending");
        return map;
    }

    private UserAccount findExecutiveByRole(UserRole expectedRole, String executiveId, String executiveEmail, String executiveName) {
        String email = clean(executiveEmail, "");
        if (!email.isEmpty()) {
            UserAccount user = userAccountRepository.findByEmailIgnoreCase(EmailNormalizer.normalize(email)).orElse(null);
            if (user != null && user.getRole() == expectedRole) return user;
        }

        String empId = clean(executiveId, "");
        List<UserAccount> executives = userAccountRepository.findByRoleInOrderByCreatedAtDesc(List.of(expectedRole));
        if (!empId.isEmpty()) {
            for (UserAccount user : executives) {
                if (empId.equalsIgnoreCase(clean(user.getEmployeeId(), "")) || empId.equals(String.valueOf(user.getId()))) {
                    return user;
                }
            }
        }

        String name = clean(executiveName, "");
        if (!name.isEmpty()) {
            for (UserAccount user : executives) {
                if (name.equalsIgnoreCase(clean(user.getFullName(), ""))) {
                    return user;
                }
            }
        }

        throw new IllegalArgumentException(roleLabel(expectedRole) + " account not found. Add/login " + roleLabel(expectedRole) + " first.");
    }

    private StoredFile storePdf(MultipartFile pdf, String folderName, String recordId) {
        try {
            String originalName = clean(pdf.getOriginalFilename(), "work.pdf");
            String safeName = sanitizeFileName(originalName);
            Path folder = uploadRoot.resolve(folderName).normalize();
            Files.createDirectories(folder);
            Path target = folder.resolve(recordId + "_" + safeName).normalize();
            if (!target.startsWith(folder)) {
                throw new IllegalArgumentException("Invalid PDF file path.");
            }
            pdf.transferTo(target.toFile());
            return new StoredFile(target, originalName, clean(pdf.getContentType(), "application/pdf"), pdf.getSize());
        } catch (Exception ex) {
            throw new IllegalArgumentException("Unable to store PDF file. Please try again.");
        }
    }

    private void validatePdf(MultipartFile pdf, String message) {
        if (pdf == null || pdf.isEmpty()) {
            throw new IllegalArgumentException(message);
        }
        String fileName = clean(pdf.getOriginalFilename(), "").toLowerCase(Locale.ROOT);
        String contentType = clean(pdf.getContentType(), "").toLowerCase(Locale.ROOT);
        if (!fileName.endsWith(".pdf") && !contentType.contains("pdf")) {
            throw new IllegalArgumentException("Only PDF files are allowed.");
        }
    }

    private FileDownload fileDownload(String rawPath, String fileName, String contentType) {
        try {
            Path path = Paths.get(rawPath).toAbsolutePath().normalize();
            if (!Files.exists(path) || !Files.isRegularFile(path)) {
                throw new IllegalArgumentException("PDF file not found on server.");
            }
            Resource resource = new UrlResource(path.toUri());
            return new FileDownload(resource, clean(fileName, path.getFileName().toString()), clean(contentType, "application/pdf"));
        } catch (MalformedURLException ex) {
            throw new IllegalArgumentException("Unable to open PDF file.");
        }
    }

    private Map<String, Object> employeeMap(UserAccount user) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", user.getId());
        map.put("userId", user.getId());
        map.put("employeeId", clean(user.getEmployeeId(), String.valueOf(user.getId())));
        map.put("executiveId", clean(user.getEmployeeId(), String.valueOf(user.getId())));
        map.put("name", clean(user.getFullName(), roleLabel(user.getRole())));
        map.put("employeeName", clean(user.getFullName(), roleLabel(user.getRole())));
        map.put("email", clean(user.getEmail(), ""));
        map.put("phone", clean(user.getMobileNumber(), ""));
        map.put("mobile", clean(user.getMobileNumber(), ""));
        map.put("role", user.getRole().name());
        map.put("designation", clean(user.getDesignation(), roleLabel(user.getRole())));
        map.put("department", clean(user.getDepartment(), departmentLabel(user.getRole())));
        map.put("status", user.getStatus() == null ? "Active" : user.getStatus().name());
        return map;
    }

    private Map<String, Object> assignmentMap(SalesWorkAssignment item) {
        Map<String, Object> map = new LinkedHashMap<>();
        String url = "/api/sales-work/assignments/" + item.getAssignmentId() + "/pdf";
        map.put("id", item.getAssignmentId());
        map.put("assignmentId", item.getAssignmentId());
        map.put("taskId", item.getAssignmentId());
        map.put("taskKey", item.getAssignmentId());
        map.put("employeeId", item.getExecutiveEmployeeId());
        map.put("executiveId", item.getExecutiveEmployeeId());
        map.put("executiveUserId", item.getExecutiveUserId());
        map.put("employeeName", item.getExecutiveName());
        map.put("executiveName", item.getExecutiveName());
        map.put("employeeEmail", item.getExecutiveEmail());
        map.put("title", item.getTitle());
        map.put("taskTitle", item.getTitle());
        map.put("description", item.getDescription());
        map.put("notes", item.getDescription());
        map.put("priority", item.getPriority());
        map.put("dueDate", item.getDueDate());
        map.put("dateKey", item.getWorkDate().toString());
        map.put("workDate", item.getWorkDate().toString());
        map.put("pdf", item.getPdfFileName());
        map.put("pdfName", item.getPdfFileName());
        map.put("fileName", item.getPdfFileName());
        map.put("pdfUri", url);
        map.put("downloadUrl", url);
        map.put("fileUrl", url);
        map.put("size", item.getPdfSize());
        map.put("fileSize", item.getPdfSize());
        map.put("mimeType", item.getPdfContentType());
        map.put("assignedBy", item.getManagerName());
        map.put("managerName", item.getManagerName());
        map.put("managerUserId", item.getManagerUserId());
        UserRole employeeRole = roleForUserId(item.getExecutiveUserId(), UserRole.SALES_EXECUTIVE);
        UserRole managerRole = roleForUserId(item.getManagerUserId(), UserRole.SALES_MANAGER);
        map.put("employeeRole", employeeRole.name());
        map.put("executiveRole", employeeRole.name());
        map.put("role", employeeRole.name());
        map.put("employeeRoleLabel", roleLabel(employeeRole));
        map.put("managerRole", managerRole.name());
        map.put("managerRoleLabel", roleLabel(managerRole));
        map.put("status", item.getStatus());
        map.put("assignedAt", item.getCreatedAt() == null ? "" : item.getCreatedAt().toString());
        map.put("createdAt", item.getCreatedAt() == null ? "" : item.getCreatedAt().toString());
        return map;
    }

    private Map<String, Object> submissionMap(SalesWorkSubmission item) {
        Map<String, Object> map = new LinkedHashMap<>();
        String url = "/api/sales-work/submissions/" + item.getSubmissionId() + "/pdf";
        map.put("id", item.getSubmissionId());
        map.put("submissionId", item.getSubmissionId());
        map.put("uploadId", item.getSubmissionId());
        map.put("taskId", item.getAssignmentId());
        map.put("taskKey", item.getAssignmentId());
        map.put("assignmentId", item.getAssignmentId());
        map.put("employeeId", item.getExecutiveEmployeeId());
        map.put("executiveId", item.getExecutiveEmployeeId());
        map.put("executiveUserId", item.getExecutiveUserId());
        map.put("employeeName", item.getExecutiveName());
        map.put("executiveName", item.getExecutiveName());
        map.put("employeeEmail", item.getExecutiveEmail());
        map.put("title", item.getTitle());
        map.put("taskTitle", item.getTitle());
        map.put("remarks", item.getRemarks());
        map.put("description", item.getRemarks());
        map.put("dateKey", item.getWorkDate().toString());
        map.put("workDate", item.getWorkDate().toString());
        map.put("fileName", item.getSubmittedFileName());
        map.put("submittedFile", item.getSubmittedFileName());
        map.put("fileSize", item.getSubmittedSize());
        map.put("size", item.getSubmittedSize());
        map.put("mimeType", item.getSubmittedContentType());
        map.put("uri", url);
        map.put("pdfUri", url);
        map.put("downloadUrl", url);
        map.put("fileUrl", url);
        map.put("assignedPdf", item.getAssignedPdfName());
        map.put("assignedPdfName", item.getAssignedPdfName());
        map.put("assignedBy", item.getManagerName());
        map.put("managerName", item.getManagerName());
        map.put("managerUserId", item.getManagerUserId());
        UserRole employeeRole = roleForUserId(item.getExecutiveUserId(), UserRole.SALES_EXECUTIVE);
        UserRole managerRole = roleForUserId(item.getManagerUserId(), UserRole.SALES_MANAGER);
        map.put("employeeRole", employeeRole.name());
        map.put("executiveRole", employeeRole.name());
        map.put("role", employeeRole.name());
        map.put("employeeRoleLabel", roleLabel(employeeRole));
        map.put("managerRole", managerRole.name());
        map.put("managerRoleLabel", roleLabel(managerRole));
        map.put("status", item.getStatus());
        map.put("reviewStatus", item.getReviewStatus());
        map.put("reviewNote", item.getReviewNote());
        map.put("reviewedAt", item.getReviewedAt() == null ? "" : item.getReviewedAt().toString());
        map.put("uploadedAt", item.getCreatedAt() == null ? "" : item.getCreatedAt().toString());
        map.put("submittedAt", item.getCreatedAt() == null ? "" : item.getCreatedAt().toString());
        map.put("createdAt", item.getCreatedAt() == null ? "" : item.getCreatedAt().toString());
        return map;
    }

    private void requireManagerRole(UserAccount user) {
        executiveRoleForManager(user.getRole());
    }

    private void requireExecutiveRole(UserAccount user) {
        if (managerRoleForExecutive(user.getRole()) == null) {
            throw new IllegalArgumentException("Only Sales, CRM, or Marketing Executives can use this work flow.");
        }
    }

    private UserRole executiveRoleForManager(UserRole managerRole) {
        if (managerRole == UserRole.SALES_MANAGER) return UserRole.SALES_EXECUTIVE;
        if (managerRole == UserRole.MARKETING_MANAGER) return UserRole.MARKETING_EXECUTIVE;
        if (managerRole == UserRole.TELE_CALLER_MANAGER) return UserRole.TELE_CALLER;
        throw new IllegalArgumentException("Only Sales Manager, CRM Manager, or Marketing Manager can use this work flow.");
    }

    private UserRole managerRoleForExecutive(UserRole executiveRole) {
        if (executiveRole == UserRole.SALES_EXECUTIVE) return UserRole.SALES_MANAGER;
        if (executiveRole == UserRole.MARKETING_EXECUTIVE) return UserRole.MARKETING_MANAGER;
        if (executiveRole == UserRole.TELE_CALLER) return UserRole.TELE_CALLER_MANAGER;
        return null;
    }

    private UserRole roleForUserId(Long userId, UserRole fallback) {
        if (userId == null) return fallback;
        return userAccountRepository.findById(userId)
                .map(UserAccount::getRole)
                .orElse(fallback);
    }

    private String roleLabel(UserRole role) {
        if (role == UserRole.SALES_MANAGER) return "Sales Manager";
        if (role == UserRole.SALES_EXECUTIVE) return "Sales Executive";
        if (role == UserRole.MARKETING_MANAGER) return "Marketing Manager";
        if (role == UserRole.MARKETING_EXECUTIVE) return "Marketing Executive";
        if (role == UserRole.TELE_CALLER_MANAGER) return "CRM Manager";
        if (role == UserRole.TELE_CALLER) return "CRM Executive";
        return role == null ? "Employee" : role.name().replace('_', ' ');
    }

    private String departmentLabel(UserRole role) {
        if (role == UserRole.SALES_MANAGER || role == UserRole.SALES_EXECUTIVE) return "Sales";
        if (role == UserRole.MARKETING_MANAGER || role == UserRole.MARKETING_EXECUTIVE) return "Marketing";
        if (role == UserRole.TELE_CALLER_MANAGER || role == UserRole.TELE_CALLER) return "CRM";
        return "Operations";
    }

    private String workPrefix(UserRole role) {
        if (role == UserRole.SALES_MANAGER || role == UserRole.SALES_EXECUTIVE) return "SALES";
        if (role == UserRole.MARKETING_MANAGER || role == UserRole.MARKETING_EXECUTIVE) return "MARKETING";
        if (role == UserRole.TELE_CALLER_MANAGER || role == UserRole.TELE_CALLER) return "CRM";
        return "WORK";
    }

    private String workFolder(UserRole role, String suffix) {
        return workPrefix(role).toLowerCase(Locale.ROOT) + "-" + suffix;
    }

    private UserAccount currentUser(String authorization) {
        return authService.currentUserFromAuthorization(authorization);
    }

    private void requireRole(UserAccount user, UserRole role, String message) {
        if (user.getRole() != role) {
            throw new IllegalArgumentException(message);
        }
    }

    private LocalDate parseDateOrToday(String value) {
        return parseDateOrDefault(value, LocalDate.now());
    }

    private LocalDate parseDateOrDefault(String value, LocalDate fallback) {
        String text = clean(value, "");
        if (text.isEmpty()) return fallback == null ? LocalDate.now() : fallback;
        try {
            return LocalDate.parse(text);
        } catch (Exception ex) {
            return fallback == null ? LocalDate.now() : fallback;
        }
    }

    private String normalizePriority(String value) {
        String text = clean(value, "Medium");
        String lower = text.toLowerCase(Locale.ROOT);
        if (lower.contains("urgent")) return "Urgent";
        if (lower.contains("high")) return "High";
        if (lower.contains("low")) return "Low";
        return "Medium";
    }

    private String normalizeReviewStatus(String value) {
        String text = clean(value, "Reviewed").toLowerCase(Locale.ROOT);
        if (text.contains("approved")) return "Approved";
        if (text.contains("change")) return "Changes Requested";
        if (text.contains("pending")) return "Pending Review";
        return "Reviewed";
    }

    private String sanitizeFileName(String name) {
        return clean(name, "work.pdf")
                .replaceAll("[^A-Za-z0-9._-]", "_")
                .replaceAll("_+", "_");
    }

    private String randomCode() {
        return UUID.randomUUID().toString().substring(0, 8).toUpperCase(Locale.ROOT);
    }

    private String clean(String value, String fallback) {
        if (value == null) return fallback;
        String text = value.trim();
        return text.isEmpty() ? fallback : text;
    }

    private record StoredFile(Path path, String originalName, String contentType, Long size) {}

    public record FileDownload(Resource resource, String fileName, String contentType) {}
}
