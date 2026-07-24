package com.aurov.backend.security;

import com.aurov.backend.enums.UserRole;

public record AurovPrincipal(Long userId, String email, UserRole role) {
}
