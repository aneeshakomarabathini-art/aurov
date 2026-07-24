package com.aurov.backend.service;

import org.springframework.stereotype.Service;

import java.security.SecureRandom;

@Service
public class RandomCodeService {
    private static final String PASSWORD_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789@#";
    private final SecureRandom random = new SecureRandom();

    public String sixDigitOtp() {
        int value = 100000 + random.nextInt(900000);
        return String.valueOf(value);
    }

    public String temporaryPassword() {
        StringBuilder builder = new StringBuilder("Ar@");
        for (int i = 0; i < 8; i++) {
            builder.append(PASSWORD_CHARS.charAt(random.nextInt(PASSWORD_CHARS.length())));
        }
        return builder.toString();
    }
}
