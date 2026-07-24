package com.aurov.backend.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

@Service
public class EmailService {
    private static final Logger log = LoggerFactory.getLogger(EmailService.class);

    private final JavaMailSender mailSender;
    private final String mailUsername;

    public EmailService(JavaMailSender mailSender,
                        @Value("${spring.mail.username:}") String mailUsername) {
        this.mailSender = mailSender;
        this.mailUsername = mailUsername;
    }

    public void sendCustomerRegistrationOtp(String to, String name, String otp) {
        String subject = "Aurov Realty Email Verification OTP";
        String body = "Hi " + name + ",\n\n"
                + "Your Aurov Realty customer registration OTP is: " + otp + "\n"
                + "This OTP is valid for 10 minutes.\n\n"
                + "Regards,\nAurov Realty";
        sendTextEmail(to, subject, body);
    }

    public void sendPasswordResetOtp(String to, String name, String otp) {
        String subject = "Aurov Realty Password Reset OTP";
        String body = "Hi " + name + ",\n\n"
                + "Your password reset OTP is: " + otp + "\n"
                + "This OTP is valid for 10 minutes.\n\n"
                + "Regards,\nAurov Realty";
        sendTextEmail(to, subject, body);
    }

    public void sendEmployeeCredentials(String to, String name, String role, String password) {
        String subject = "Aurov Realty Employee Login Credentials";
        String body = "Hi " + name + ",\n\n"
                + "Your Aurov Realty employee account has been created.\n\n"
                + "Login Email: " + to + "\n"
                + "Temporary Password: " + password + "\n"
                + "Role: " + role + "\n\n"
                + "Please login and change your password.\n\n"
                + "Regards,\nAurov Realty";
        sendTextEmail(to, subject, body);
    }

    private void sendTextEmail(String to, String subject, String body) {
        if (!StringUtils.hasText(mailUsername)) {
            log.warn("MAIL_USERNAME is empty. Email not sent to {}. Subject: {}. Body:\n{}", to, subject, body);
            return;
        }

        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setFrom(mailUsername);
            message.setTo(to);
            message.setSubject(subject);
            message.setText(body);
            mailSender.send(message);
        } catch (Exception ex) {
            log.error("Email sending failed to {}. Subject: {}. Error: {}", to, subject, ex.getMessage());
            throw new IllegalArgumentException("Email sending failed. Please check SMTP details in backend/.env");
        }
    }
}
