package com.aurov.backend.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;

import com.aurov.backend.dto.*;
import com.aurov.backend.entity.EmailOtp;
import com.aurov.backend.entity.UserAccount;
import com.aurov.backend.enums.OtpPurpose;
import com.aurov.backend.enums.UserRole;
import com.aurov.backend.enums.UserStatus;
import com.aurov.backend.repository.EmailOtpRepository;
import com.aurov.backend.repository.UserAccountRepository;
import com.aurov.backend.util.EmailNormalizer;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class AuthService {
    private final UserAccountRepository userRepository;
    private final EmailOtpRepository otpRepository;
    private final PasswordService passwordService;
    private final RandomCodeService randomCodeService;
    private final EmailService emailService;
    private final JwtService jwtService;
    private final ObjectMapper objectMapper;
    private final long otpExpirationMinutes;

    public AuthService(UserAccountRepository userRepository,
                       EmailOtpRepository otpRepository,
                       PasswordService passwordService,
                       RandomCodeService randomCodeService,
                       EmailService emailService,
                       JwtService jwtService,
                       ObjectMapper objectMapper,
                       @Value("${app.otp.expiration-minutes}") long otpExpirationMinutes) {
        this.userRepository = userRepository;
        this.otpRepository = otpRepository;
        this.passwordService = passwordService;
        this.randomCodeService = randomCodeService;
        this.emailService = emailService;
        this.jwtService = jwtService;
        this.objectMapper = objectMapper;
        this.otpExpirationMinutes = otpExpirationMinutes;
    }

    @Transactional
    public Map<String, Object> registerCustomer(CustomerRegisterRequest request) {
        if (!request.getPassword().equals(request.getConfirmPassword())) {
            throw new IllegalArgumentException("Password and confirm password do not match");
        }

        String email = EmailNormalizer.normalize(request.getEmail());
        UserAccount customer = userRepository.findByEmailIgnoreCase(email).orElse(null);

        if (customer != null && customer.isEmailVerified()) {
            throw new IllegalArgumentException("Email is already registered. Please login.");
        }
        if (customer != null && customer.getRole() != UserRole.CUSTOMER) {
            throw new IllegalArgumentException("This email is already used by an employee/admin account");
        }

        if (customer == null) {
            customer = new UserAccount();
            customer.setEmail(email);
            customer.setRole(UserRole.CUSTOMER);
        }

        customer.setFullName(request.getName().trim());
        customer.setMobileNumber(request.getMobileNumber().trim());
        customer.setPasswordHash(passwordService.hash(request.getPassword()));
        customer.setStatus(UserStatus.PENDING_EMAIL_VERIFICATION);
        customer.setEmailVerified(false);
        customer.setMustChangePassword(false);
        userRepository.save(customer);

        String otp = createOtp(email, OtpPurpose.CUSTOMER_REGISTRATION);
        emailService.sendCustomerRegistrationOtp(email, customer.getFullName(), otp);

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("email", email);
        data.put("nextStep", "VERIFY_EMAIL_OTP");
        return data;
    }

    @Transactional
    public Map<String, Object> verifyCustomerEmail(VerifyOtpRequest request) {
        String email = EmailNormalizer.normalize(request.getEmail());
        UserAccount customer = userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new IllegalArgumentException("Customer account not found"));

        if (customer.getRole() != UserRole.CUSTOMER) {
            throw new IllegalArgumentException("Only customer email verification is allowed here");
        }
        if (customer.isEmailVerified()) {
            return Map.of("email", email, "verified", true);
        }

        verifyOtp(email, OtpPurpose.CUSTOMER_REGISTRATION, request.getOtp());
        customer.setEmailVerified(true);
        customer.setStatus(UserStatus.ACTIVE);
        userRepository.save(customer);
        return Map.of("email", email, "verified", true);
    }

    @Transactional
    public Map<String, Object> resendCustomerOtp(EmailRequest request) {
        String email = EmailNormalizer.normalize(request.getEmail());
        UserAccount customer = userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new IllegalArgumentException("Customer account not found"));
        if (customer.getRole() != UserRole.CUSTOMER) {
            throw new IllegalArgumentException("Only customer email verification OTP can be resent here");
        }
        if (customer.isEmailVerified()) {
            throw new IllegalArgumentException("Email is already verified. Please login.");
        }
        String otp = createOtp(email, OtpPurpose.CUSTOMER_REGISTRATION);
        emailService.sendCustomerRegistrationOtp(email, customer.getFullName(), otp);
        return Map.of("email", email, "nextStep", "VERIFY_EMAIL_OTP");
    }

    @Transactional(readOnly = true)
    public Map<String, Object> login(LoginRequest request) {
        String email = EmailNormalizer.normalize(request.getEmail());
        UserAccount user = userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new IllegalArgumentException("Invalid email or password"));

        if (!passwordService.matches(request.getPassword(), user.getPasswordHash())) {
            throw new IllegalArgumentException("Invalid email or password");
        }

        if (user.getStatus() != UserStatus.ACTIVE) {
            if (user.getRole() == UserRole.CUSTOMER && !user.isEmailVerified()) {
                throw new IllegalArgumentException("Please verify email OTP before login");
            }
            throw new IllegalArgumentException("Account is not active");
        }

        String token = jwtService.generateToken(user);
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("token", token);
        data.put("tokenType", "Bearer");
        data.put("user", toUserMap(user));
        return data;
    }

    @Transactional
    public Map<String, Object> sendForgotPasswordOtp(EmailRequest request) {
        String email = EmailNormalizer.normalize(request.getEmail());
        UserAccount user = userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new IllegalArgumentException("Account not found"));
        if (user.getStatus() != UserStatus.ACTIVE) {
            throw new IllegalArgumentException("Account is not active");
        }

        String otp = createOtp(email, OtpPurpose.PASSWORD_RESET);
        emailService.sendPasswordResetOtp(email, user.getFullName(), otp);
        return Map.of("email", email, "nextStep", "RESET_PASSWORD_WITH_OTP");
    }

    @Transactional
    public Map<String, Object> resetPassword(ResetPasswordRequest request) {
        if (!request.getNewPassword().equals(request.getConfirmPassword())) {
            throw new IllegalArgumentException("New password and confirm password do not match");
        }
        String email = EmailNormalizer.normalize(request.getEmail());
        UserAccount user = userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new IllegalArgumentException("Account not found"));
        verifyOtp(email, OtpPurpose.PASSWORD_RESET, request.getOtp());
        user.setPasswordHash(passwordService.hash(request.getNewPassword()));
        user.setMustChangePassword(false);
        userRepository.save(user);
        return Map.of("email", email, "passwordChanged", true);
    }

    @Transactional
    public Map<String, Object> changePassword(String authorization, ChangePasswordRequest request) {
        if (!request.getNewPassword().equals(request.getConfirmPassword())) {
            throw new IllegalArgumentException("New password and confirm password do not match");
        }

        UserAccount user = currentUserFromAuthorization(authorization);
        if (!passwordService.matches(request.getCurrentPassword(), user.getPasswordHash())) {
            throw new IllegalArgumentException("Current password is incorrect");
        }
        if (passwordService.matches(request.getNewPassword(), user.getPasswordHash())) {
            throw new IllegalArgumentException("New password must be different from current password");
        }

        user.setPasswordHash(passwordService.hash(request.getNewPassword()));
        user.setMustChangePassword(false);
        userRepository.save(user);
        return Map.of("email", user.getEmail(), "passwordChanged", true);
    }

    @Transactional(readOnly = true)
    public UserAccount currentUserFromAuthorization(String authorization) {
        String token = jwtService.extractBearerToken(authorization);
        Map<String, Object> claims = jwtService.validateAndGetClaims(token);
        Long userId = claimLong(claims.get("id"));
        if (userId != null) {
            return userRepository.findById(userId)
                    .orElseThrow(() -> new IllegalArgumentException("Logged in user not found. Please login again."));
        }
        String email = String.valueOf(claims.getOrDefault("email", claims.getOrDefault("sub", ""))).trim();
        return userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new IllegalArgumentException("Logged in user not found. Please login again."));
    }

    @Transactional(readOnly = true)
    public Map<String, Object> myProfile(String authorization) {
        return toUserMap(currentUserFromAuthorization(authorization));
    }

    @Transactional
    public Map<String, Object> updateMyProfile(String authorization, Map<String, Object> updates) {
        UserAccount user = currentUserFromAuthorization(authorization);
        Map<String, Object> safeUpdates = updates == null ? Map.of() : updates;

        String fullName = firstTextValue(safeUpdates, "name", "fullName");
        if (!fullName.isBlank()) user.setFullName(fullName);

        String mobile = firstTextValue(safeUpdates, "mobileNumber", "mobile", "phone");
        if (!mobile.isBlank()) user.setMobileNumber(mobile);

        String branch = firstTextValue(safeUpdates, "branch", "location", "workLocation");
        if (!branch.isBlank()) user.setBranch(branch);

        String department = textValue(safeUpdates, "department");
        if (!department.isBlank()) user.setDepartment(department);

        String designation = textValue(safeUpdates, "designation");
        if (!designation.isBlank()) user.setDesignation(designation);

        if (safeUpdates.containsKey("alternatePhone")) user.setAlternatePhone(textValue(safeUpdates, "alternatePhone"));
        if (safeUpdates.containsKey("dob") || safeUpdates.containsKey("dateOfBirth")) user.setDateOfBirth(firstTextValue(safeUpdates, "dob", "dateOfBirth"));
        if (safeUpdates.containsKey("gender")) user.setGender(textValue(safeUpdates, "gender"));
        if (safeUpdates.containsKey("occupation")) user.setOccupation(textValue(safeUpdates, "occupation"));
        if (safeUpdates.containsKey("address")) user.setAddress(textValue(safeUpdates, "address"));
        if (safeUpdates.containsKey("city")) user.setCity(textValue(safeUpdates, "city"));
        if (safeUpdates.containsKey("state")) user.setState(textValue(safeUpdates, "state"));
        if (safeUpdates.containsKey("pincode")) user.setPincode(textValue(safeUpdates, "pincode"));
        if (safeUpdates.containsKey("idProof")) user.setIdProof(textValue(safeUpdates, "idProof"));
        if (safeUpdates.containsKey("emergencyContact")) user.setEmergencyContact(textValue(safeUpdates, "emergencyContact"));

        String avatarUrl = firstTextValue(safeUpdates, "avatarUrl", "avatar", "profileImage");
        if (safeUpdates.containsKey("avatarUrl") || safeUpdates.containsKey("avatar") || safeUpdates.containsKey("profileImage")) {
            user.setAvatarUrl(avatarUrl);
        }

        String requestedEmail = textValue(safeUpdates, "email");
        boolean emailChanged = false;
        if (!requestedEmail.isBlank()) {
            String normalizedEmail = EmailNormalizer.normalize(requestedEmail);
            if (!normalizedEmail.equalsIgnoreCase(user.getEmail())) {
                userRepository.findByEmailIgnoreCase(normalizedEmail).ifPresent(existing -> {
                    if (!existing.getId().equals(user.getId())) {
                        throw new IllegalArgumentException("Email is already used by another account");
                    }
                });
                user.setEmail(normalizedEmail);
                emailChanged = true;
            }
        }

        userRepository.save(user);
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("user", toUserMap(user));
        response.put("token", jwtService.generateToken(user));
        response.put("tokenType", "Bearer");
        response.put("emailChanged", emailChanged);
        return response;
    }

    private Long claimLong(Object value) {
        if (value instanceof Number number) return number.longValue();
        try {
            String text = value == null ? "" : String.valueOf(value).trim();
            return text.isBlank() ? null : Long.parseLong(text);
        } catch (Exception ignored) {
            return null;
        }
    }

    @Transactional
    public Map<String, Object> createEmployee(CreateEmployeeRequest request, UserAccount creator) {
        UserRole role = UserRole.fromAny(request.getRole());
        if (!role.isEmployeeRole()) {
            throw new IllegalArgumentException("Operation Head can add employee roles only");
        }

        String email = EmailNormalizer.normalize(request.getEmail());
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new IllegalArgumentException("Email is already registered");
        }

        String tempPassword = randomCodeService.temporaryPassword();
        UserAccount employee = new UserAccount();
        employee.setFullName(request.getName().trim());
        employee.setMobileNumber(request.getMobileNumber().trim());
        employee.setEmail(email);
        employee.setEmployeeId(cleanOrFallback(request.getEmployeeId(), "EMP-" + System.currentTimeMillis()));
        employee.setDepartment(cleanOrFallback(request.getDepartment(), roleDisplayName(role)));
        employee.setDesignation(cleanOrFallback(request.getDesignation(), roleDisplayName(role)));
        employee.setBranch(cleanOrFallback(request.getBranch(), "Hyderabad"));
        employee.setAvatarUrl(cleanOrFallback(request.getAvatarUrl(), ""));
        employee.setCreatedByUserId(creator == null ? null : creator.getId());
        employee.setPasswordHash(passwordService.hash(tempPassword));
        employee.setRole(role);
        employee.setStatus(UserStatus.ACTIVE);
        employee.setEmailVerified(true);
        employee.setMustChangePassword(true);
        userRepository.save(employee);

        emailService.sendEmployeeCredentials(email, employee.getFullName(), role.name(), tempPassword);

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("employee", toUserMap(employee));
        data.put("credentialsEmailSent", true);
        data.put("loginEmail", email);
        data.put("note", "Temporary login credentials were sent to the employee email address.");
        return data;
    }



    @Transactional
    public Map<String, Object> updateEmployee(String employeeKey, Map<String, Object> updates, UserRole actorRole) {
        if (updates == null) {
            updates = Map.of();
        }

        UserAccount employee = findEmployeeByAnyKey(employeeKey);
        UserRole currentRole = employee.getRole();
        UserRole targetRole = currentRole;
        String requestedRole = textValue(updates, "role");
        if (!requestedRole.isBlank()) {
            targetRole = UserRole.fromAny(requestedRole);
            if (!targetRole.isEmployeeRole()) {
                throw new IllegalArgumentException("Only employee roles can be updated here");
            }
        }

        validateActorCanUpdateEmployee(actorRole, currentRole, targetRole);

        String fullName = firstTextValue(updates, "name", "fullName");
        if (!fullName.isBlank()) {
            employee.setFullName(fullName);
        }

        String mobile = firstTextValue(updates, "mobileNumber", "mobile", "phone");
        if (!mobile.isBlank()) {
            employee.setMobileNumber(mobile);
        }

        String email = textValue(updates, "email");
        if (!email.isBlank()) {
            String normalizedEmail = EmailNormalizer.normalize(email);
            userRepository.findByEmailIgnoreCase(normalizedEmail).ifPresent(existing -> {
                if (!existing.getId().equals(employee.getId())) {
                    throw new IllegalArgumentException("Email is already used by another account");
                }
            });
            employee.setEmail(normalizedEmail);
        }

        String employeeId = textValue(updates, "employeeId");
        if (!employeeId.isBlank()) {
            String normalizedEmployeeId = employeeId.trim();
            userRepository.findByEmployeeIdIgnoreCase(normalizedEmployeeId).ifPresent(existing -> {
                if (!existing.getId().equals(employee.getId())) {
                    throw new IllegalArgumentException("Employee ID is already used by another account");
                }
            });
            employee.setEmployeeId(normalizedEmployeeId);
        }

        String department = textValue(updates, "department");
        if (!department.isBlank()) {
            employee.setDepartment(department);
        }

        String designation = firstTextValue(updates, "designation", "roleLabel");
        if (!designation.isBlank()) {
            employee.setDesignation(designation);
        }

        String branch = firstTextValue(updates, "branch", "location", "workLocation");
        if (!branch.isBlank()) {
            employee.setBranch(branch);
        }

        String avatarUrl = firstTextValue(updates, "avatarUrl", "avatar", "profileImage");
        if (!avatarUrl.isBlank()) {
            employee.setAvatarUrl(avatarUrl);
        }


        Object permissions = updates.get("accessPermissions");
        if (permissions == null) permissions = updates.get("permissions");
        if (permissions != null) {
            try {
                employee.setAccessPermissionsJson(objectMapper.writeValueAsString(permissions));
            } catch (Exception ex) {
                throw new IllegalArgumentException("Employee access permissions are invalid");
            }
        }

        employee.setRole(targetRole);
        applyStatusUpdate(employee, updates);
        userRepository.save(employee);
        return toUserMap(employee);
    }

    private UserAccount findEmployeeByAnyKey(String employeeKey) {
        String key = employeeKey == null ? "" : employeeKey.trim();
        if (key.isBlank()) {
            throw new IllegalArgumentException("Employee id is required");
        }

        try {
            Long id = Long.parseLong(key);
            return userRepository.findById(id)
                    .orElseGet(() -> userRepository.findByEmployeeIdIgnoreCase(key)
                            .orElseThrow(() -> new IllegalArgumentException("Employee not found")));
        } catch (NumberFormatException ignored) {
            return userRepository.findByEmployeeIdIgnoreCase(key)
                    .or(() -> userRepository.findByEmailIgnoreCase(key))
                    .orElseThrow(() -> new IllegalArgumentException("Employee not found"));
        }
    }

    private void validateActorCanUpdateEmployee(UserRole actorRole, UserRole currentRole, UserRole targetRole) {
        if (actorRole == UserRole.MANAGING_DIRECTOR || actorRole == UserRole.OPERATION_HEAD) {
            if (targetRole == UserRole.CUSTOMER || targetRole == UserRole.DEPARTMENT_MANAGER) {
                throw new IllegalArgumentException("Invalid employee role");
            }
            return;
        }

        if (actorRole == UserRole.HR_ADMINISTRATION) {
            if (currentRole == UserRole.MANAGING_DIRECTOR || currentRole == UserRole.OPERATION_HEAD
                    || targetRole == UserRole.MANAGING_DIRECTOR || targetRole == UserRole.OPERATION_HEAD) {
                throw new IllegalArgumentException("HR cannot modify Managing Director or Operation Head accounts");
            }
            if (targetRole == UserRole.CUSTOMER || targetRole == UserRole.DEPARTMENT_MANAGER) {
                throw new IllegalArgumentException("Invalid employee role");
            }
            return;
        }

        if (actorRole == UserRole.SALES_MANAGER && currentRole == UserRole.SALES_EXECUTIVE && targetRole == UserRole.SALES_EXECUTIVE) {
            return;
        }
        if (actorRole == UserRole.TELE_CALLER_MANAGER && currentRole == UserRole.TELE_CALLER && targetRole == UserRole.TELE_CALLER) {
            return;
        }
        if (actorRole == UserRole.MARKETING_MANAGER && currentRole == UserRole.MARKETING_EXECUTIVE && targetRole == UserRole.MARKETING_EXECUTIVE) {
            return;
        }

        throw new IllegalArgumentException("You are not allowed to update this employee");
    }

    private void applyStatusUpdate(UserAccount employee, Map<String, Object> updates) {
        String status = textValue(updates, "status");
        if (!status.isBlank()) {
            String normalized = status.trim().toUpperCase().replace(" ", "_");
            if (normalized.equals("ACTIVE") || normalized.equals("APPROVED")) {
                employee.setStatus(UserStatus.ACTIVE);
                return;
            }
            if (normalized.equals("INACTIVE") || normalized.equals("DEACTIVATED")) {
                employee.setStatus(UserStatus.INACTIVE);
                return;
            }
            throw new IllegalArgumentException("Invalid employee status. Use ACTIVE or INACTIVE");
        }

        Object activeValue = updates.get("active");
        if (activeValue != null) {
            boolean active = Boolean.parseBoolean(String.valueOf(activeValue));
            employee.setStatus(active ? UserStatus.ACTIVE : UserStatus.INACTIVE);
        }
    }

    private String firstTextValue(Map<String, Object> values, String... keys) {
        for (String key : keys) {
            String value = textValue(values, key);
            if (!value.isBlank()) {
                return value;
            }
        }
        return "";
    }

    private String textValue(Map<String, Object> values, String key) {
        if (values == null || key == null || !values.containsKey(key) || values.get(key) == null) {
            return "";
        }
        return String.valueOf(values.get(key)).trim();
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listEmployees() {
        List<UserRole> employeeRoles = Arrays.stream(UserRole.values())
                .filter(UserRole::isEmployeeRole)
                .toList();
        return userRepository.findByRoleInOrderByCreatedAtDesc(employeeRoles)
                .stream()
                .map(this::toUserMap)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listEmployeesByRole(UserRole role) {
        return userRepository.findByRoleInOrderByCreatedAtDesc(List.of(role))
                .stream()
                .map(this::toUserMap)
                .toList();
    }

    public Map<String, Object> toUserMap(UserAccount user) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", user.getId());
        map.put("name", user.getFullName());
        map.put("mobileNumber", user.getMobileNumber());
        map.put("mobile", user.getMobileNumber());
        map.put("phone", user.getMobileNumber());
        map.put("email", user.getEmail());
        map.put("role", user.getRole().name());
        map.put("roleLabel", roleDisplayName(user.getRole()));
        map.put("employeeId", cleanOrFallback(user.getEmployeeId(), user.getId() == null ? "" : String.valueOf(user.getId())));
        map.put("department", cleanOrFallback(user.getDepartment(), roleDisplayName(user.getRole())));
        map.put("designation", cleanOrFallback(user.getDesignation(), roleDisplayName(user.getRole())));
        map.put("branch", cleanOrFallback(user.getBranch(), "Hyderabad"));
        map.put("avatar", cleanOrFallback(user.getAvatarUrl(), ""));
        map.put("profileImage", cleanOrFallback(user.getAvatarUrl(), ""));
        map.put("alternatePhone", cleanOrFallback(user.getAlternatePhone(), ""));
        map.put("dob", cleanOrFallback(user.getDateOfBirth(), ""));
        map.put("dateOfBirth", cleanOrFallback(user.getDateOfBirth(), ""));
        map.put("gender", cleanOrFallback(user.getGender(), ""));
        map.put("occupation", cleanOrFallback(user.getOccupation(), ""));
        map.put("address", cleanOrFallback(user.getAddress(), ""));
        map.put("city", cleanOrFallback(user.getCity(), ""));
        map.put("state", cleanOrFallback(user.getState(), ""));
        map.put("pincode", cleanOrFallback(user.getPincode(), ""));
        map.put("idProof", cleanOrFallback(user.getIdProof(), ""));
        map.put("emergencyContact", cleanOrFallback(user.getEmergencyContact(), ""));
        Map<String, Object> accessPermissions = new LinkedHashMap<>();
        if (user.getAccessPermissionsJson() != null && !user.getAccessPermissionsJson().isBlank()) {
            try {
                accessPermissions = objectMapper.readValue(user.getAccessPermissionsJson(), new TypeReference<Map<String, Object>>() {});
            } catch (Exception ignored) {
                accessPermissions = new LinkedHashMap<>();
            }
        }
        map.put("permissions", accessPermissions);
        map.put("accessPermissions", accessPermissions);
        map.put("createdByUserId", user.getCreatedByUserId());
        map.put("managerUserId", user.getCreatedByUserId());
        map.put("status", user.getStatus().name());
        map.put("active", user.getStatus() == UserStatus.ACTIVE);
        map.put("emailVerified", user.isEmailVerified());
        map.put("mustChangePassword", user.isMustChangePassword());
        map.put("createdAt", user.getCreatedAt());
        map.put("updatedAt", user.getUpdatedAt());
        return map;
    }


    private String cleanOrFallback(String value, String fallback) {
        String text = value == null ? "" : value.trim();
        return text.isEmpty() ? fallback : text;
    }

    private String roleDisplayName(UserRole role) {
        if (role == null) {
            return "Employee";
        }
        return switch (role) {
            case CUSTOMER -> "Customer";
            case OPERATION_HEAD -> "Operations Head";
            case SALES_EXECUTIVE -> "Sales Executive";
            case SALES_MANAGER -> "Sales Manager";
            case TELE_CALLER -> "Tele Caller";
            case TELE_CALLER_MANAGER -> "Tele Caller Manager";
            case MARKETING_EXECUTIVE -> "Marketing Executive";
            case MARKETING_MANAGER -> "Marketing Manager";
            case HR_ADMINISTRATION -> "HR & Administration";
            case ACCOUNTS_FINANCE -> "Accounts & Finance";
            case DEPARTMENT_MANAGER -> "Department Manager";
            case MANAGING_DIRECTOR -> "Managing Director";
        };
    }

    private String createOtp(String email, OtpPurpose purpose) {
        String otp = randomCodeService.sixDigitOtp();
        EmailOtp emailOtp = new EmailOtp();
        emailOtp.setEmail(email);
        emailOtp.setOtp(passwordService.hash(otp));
        emailOtp.setPurpose(purpose);
        emailOtp.setExpiresAt(LocalDateTime.now().plusMinutes(otpExpirationMinutes));
        emailOtp.setUsed(false);
        emailOtp.setAttempts(0);
        otpRepository.save(emailOtp);
        return otp;
    }

    private void verifyOtp(String email, OtpPurpose purpose, String otp) {
        EmailOtp emailOtp = otpRepository.findTopByEmailIgnoreCaseAndPurposeAndUsedFalseOrderByCreatedAtDesc(email, purpose)
                .orElseThrow(() -> new IllegalArgumentException("OTP not found. Please request a new OTP."));

        if (emailOtp.getExpiresAt().isBefore(LocalDateTime.now())) {
            throw new IllegalArgumentException("OTP expired. Please request a new OTP.");
        }
        if (emailOtp.getAttempts() >= 5) {
            throw new IllegalArgumentException("Too many wrong OTP attempts. Please request a new OTP.");
        }
        if (!(emailOtp.getOtp().equals(otp) || passwordService.matches(otp, emailOtp.getOtp()))) {
            emailOtp.setAttempts(emailOtp.getAttempts() + 1);
            otpRepository.save(emailOtp);
            throw new IllegalArgumentException("Invalid OTP");
        }
        emailOtp.setUsed(true);
        otpRepository.save(emailOtp);
    }
}
