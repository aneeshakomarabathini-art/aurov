package com.aurov.backend.repository;

import com.aurov.backend.entity.UserWorkspaceData;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.*;

public interface UserWorkspaceDataRepository extends JpaRepository<UserWorkspaceData, Long> {
    Optional<UserWorkspaceData> findByUserIdAndStorageKey(Long userId, String storageKey);
    List<UserWorkspaceData> findByUserIdAndStorageKeyIn(Long userId, Collection<String> storageKeys);
    List<UserWorkspaceData> findByUserIdOrderByUpdatedAtDesc(Long userId);
    long deleteByUserIdAndStorageKey(Long userId, String storageKey);
    long deleteByUserIdAndStorageKeyIn(Long userId, Collection<String> storageKeys);
}
