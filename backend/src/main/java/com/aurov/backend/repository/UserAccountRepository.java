package com.aurov.backend.repository;

import com.aurov.backend.entity.UserAccount;
import com.aurov.backend.enums.UserRole;
import com.aurov.backend.enums.UserStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface UserAccountRepository extends JpaRepository<UserAccount, Long> {
    Optional<UserAccount> findByEmailIgnoreCase(String email);
    Optional<UserAccount> findByEmployeeIdIgnoreCase(String employeeId);
    boolean existsByEmailIgnoreCase(String email);
    List<UserAccount> findByRoleInOrderByCreatedAtDesc(Collection<UserRole> roles);
    List<UserAccount> findByRoleInAndStatusOrderByCreatedAtDesc(Collection<UserRole> roles, UserStatus status);
    Optional<UserAccount> findFirstByRoleOrderByCreatedAtAsc(UserRole role);

    @Modifying
    @Query("DELETE FROM UserAccount u WHERE LOWER(u.email) NOT IN (:emails)")
    int deleteAllExceptEmails(@Param("emails") Collection<String> emails);


    @Modifying
    @Query("DELETE FROM UserAccount u WHERE u.role = :role OR LOWER(u.email) = LOWER(:email)")
    int deleteByRoleOrEmailIgnoreCase(@Param("role") UserRole role, @Param("email") String email);
}
