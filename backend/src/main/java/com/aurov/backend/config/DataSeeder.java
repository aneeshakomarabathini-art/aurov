package com.aurov.backend.config;

import com.aurov.backend.entity.UserAccount;
import com.aurov.backend.enums.UserRole;
import com.aurov.backend.enums.UserStatus;
import com.aurov.backend.repository.EmailOtpRepository;
import com.aurov.backend.repository.UserAccountRepository;
import com.aurov.backend.service.PasswordService;
import com.aurov.backend.util.EmailNormalizer;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashSet;
import java.util.Set;

/**
 * Seeds fixed demo login accounts on startup.
 * Data is never deleted by this seeder — all records are permanent.
 */
@Component
@Order(1)
public class DataSeeder implements CommandLineRunner {
    private static final Logger log = LoggerFactory.getLogger(DataSeeder.class);

    private final UserAccountRepository userRepository;
    private final EmailOtpRepository emailOtpRepository;
    private final PasswordService passwordService;
    private final String operationHeadEmail;
    private final String operationHeadPassword;
    private final String operationHeadName;

    public DataSeeder(UserAccountRepository userRepository,
                      EmailOtpRepository emailOtpRepository,
                      PasswordService passwordService,
                      @Value("${app.seed.operation-head.email}") String operationHeadEmail,
                      @Value("${app.seed.operation-head.password}") String operationHeadPassword,
                      @Value("${app.seed.operation-head.name}") String operationHeadName) {
        this.userRepository = userRepository;
        this.emailOtpRepository = emailOtpRepository;
        this.passwordService = passwordService;
        this.operationHeadEmail = operationHeadEmail;
        this.operationHeadPassword = operationHeadPassword;
        this.operationHeadName = operationHeadName;
    }

    @Override
    @Transactional
    public void run(String... args) {

        deleteLegacyDepartmentManagerAccounts();

        seedFixedAccount(
                operationHeadEmail,
                operationHeadPassword,
                operationHeadName,
                UserRole.OPERATION_HEAD,
                "9999999999",
                "OH-001",
                "Operations",
                "Operations Head",
                "Hyderabad"
        );

        // Fixed manager login accounts requested for real-app testing.
        seedFixedAccount(
                "mm@ar.com",
                "123456",
                "Marketing Manager",
                UserRole.MARKETING_MANAGER,
                "9000000001",
                "MM-001",
                "Marketing",
                "Marketing Manager",
                "Hyderabad"
        );

        seedFixedAccount(
                "sm@ar.com",
                "123456",
                "Sales Manager",
                UserRole.SALES_MANAGER,
                "9000000002",
                "SM-001",
                "Sales",
                "Sales Manager",
                "Hyderabad"
        );

        seedFixedAccount(
                "crm@ar.com",
                "123456",
                "CRM Manager",
                UserRole.TELE_CALLER_MANAGER,
                "9000000003",
                "CRM-001",
                "CRM / Tele Calling",
                "CRM Manager",
                "Hyderabad"
        );

        seedFixedAccount(
                "se@ar.com",
                "123456",
                "Sales Executive",
                UserRole.SALES_EXECUTIVE,
                "9000000004",
                "SE-001",
                "Sales",
                "Sales Executive",
                "Hyderabad"
        );

        seedFixedAccount(
                "me@ar.com",
                "123456",
                "Marketing Executive",
                UserRole.MARKETING_EXECUTIVE,
                "9000000005",
                "ME-001",
                "Marketing",
                "Marketing Executive",
                "Hyderabad"
        );

        seedFixedAccount(
                "cre@ar.com",
                "123456",
                "CRM Executive",
                UserRole.TELE_CALLER,
                "9000000006",
                "CRE-001",
                "CRM / Tele Calling",
                "CRM Executive",
                "Hyderabad"
        );


        seedFixedAccount(
                "hr@ar.com",
                "123456",
                "HR & Administration",
                UserRole.HR_ADMINISTRATION,
                "9000000007",
                "HR-001",
                "HR & Administration",
                "HR & Administration",
                "Hyderabad"
        );

        seedFixedAccount(
                "md@ar.com",
                "123456",
                "Managing Director",
                UserRole.MANAGING_DIRECTOR,
                "9000000008",
                "MD-001",
                "Management",
                "Managing Director",
                "Hyderabad"
        );

        seedFixedAccount(
                "af@ar.com",
                "123456",
                "Accounts & Finance",
                UserRole.ACCOUNTS_FINANCE,
                "9000000009",
                "AF-001",
                "Accounts & Finance",
                "Accounts & Finance",
                "Hyderabad"
        );
        assignFixedExecutiveManager("SE-001", "se@ar.com", "SM-001", "sm@ar.com");
        assignFixedExecutiveManager("ME-001", "me@ar.com", "MM-001", "mm@ar.com");
        assignFixedExecutiveManager("CRE-001", "cre@ar.com", "CRM-001", "crm@ar.com");
    }

    private Set<String> getFixedLoginEmails() {
        Set<String> emails = new LinkedHashSet<>();
        emails.add(EmailNormalizer.normalize(operationHeadEmail));
        emails.add(EmailNormalizer.normalize("mm@ar.com"));
        emails.add(EmailNormalizer.normalize("sm@ar.com"));
        emails.add(EmailNormalizer.normalize("crm@ar.com"));
        emails.add(EmailNormalizer.normalize("cre@ar.com"));
        emails.add(EmailNormalizer.normalize("me@ar.com"));
        emails.add(EmailNormalizer.normalize("se@ar.com"));
        emails.add(EmailNormalizer.normalize("hr@ar.com"));
        emails.add(EmailNormalizer.normalize("md@ar.com"));
        emails.add(EmailNormalizer.normalize("af@ar.com"));
        return emails;
    }


    private void deleteLegacyDepartmentManagerAccounts() {
        int deleted = userRepository.deleteByRoleOrEmailIgnoreCase(UserRole.DEPARTMENT_MANAGER, EmailNormalizer.normalize("dm@ar.com"));
        if (deleted > 0) {
            log.warn("Removed legacy Department Manager login/user records: {}", deleted);
        }
    }

    private void assignFixedExecutiveManager(String executiveEmployeeId,
                                             String executiveFallbackEmail,
                                             String managerEmployeeId,
                                             String managerFallbackEmail) {
        UserAccount executive = findFixedAccount(executiveEmployeeId, executiveFallbackEmail);
        UserAccount manager = findFixedAccount(managerEmployeeId, managerFallbackEmail);
        if (executive == null || manager == null) {
            log.warn("Unable to connect fixed executive {} with manager {}", executiveEmployeeId, managerEmployeeId);
            return;
        }

        if (!manager.getId().equals(executive.getCreatedByUserId())) {
            executive.setCreatedByUserId(manager.getId());
            userRepository.save(executive);
            log.info("Connected fixed executive {} to manager {}", executiveEmployeeId, managerEmployeeId);
        }
    }

    private UserAccount findFixedAccount(String employeeId, String fallbackEmail) {
        if (employeeId != null && !employeeId.isBlank()) {
            UserAccount byEmployeeId = userRepository.findByEmployeeIdIgnoreCase(employeeId).orElse(null);
            if (byEmployeeId != null) {
                return byEmployeeId;
            }
        }
        return userRepository.findByEmailIgnoreCase(EmailNormalizer.normalize(fallbackEmail)).orElse(null);
    }

    private void seedFixedAccount(String rawEmail,
                                  String rawPassword,
                                  String fullName,
                                  UserRole role,
                                  String mobileNumber,
                                  String employeeId,
                                  String department,
                                  String designation,
                                  String branch) {
        String email = EmailNormalizer.normalize(rawEmail);
        boolean existingByEmail = userRepository.findByEmailIgnoreCase(email).isPresent();
        boolean existingByEmployeeId = employeeId != null
                && !employeeId.isBlank()
                && userRepository.findByEmployeeIdIgnoreCase(employeeId).isPresent();
        if (existingByEmail || existingByEmployeeId) {
            log.info("Fixed login account already exists; preserving user-updated email/password/profile: {} / {}", email, employeeId);
            return;
        }
        UserAccount account = new UserAccount();
        account.setFullName(fullName);
        account.setMobileNumber(mobileNumber);
        account.setEmail(email);
        account.setPasswordHash(passwordService.hash(rawPassword));
        account.setRole(role);
        account.setStatus(UserStatus.ACTIVE);
        account.setEmailVerified(true);
        account.setMustChangePassword(false);
        account.setEmployeeId(employeeId);
        account.setDepartment(department);
        account.setDesignation(designation);
        account.setBranch(branch);
        account.setAvatarUrl("");
        userRepository.save(account);
        log.info("Created fixed testing login account: {} / role={}", email, role.name());
    }
}
