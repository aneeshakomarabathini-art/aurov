package com.aurov.backend.repository;

import com.aurov.backend.entity.SavedBookingDocument;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface SavedBookingDocumentRepository extends JpaRepository<SavedBookingDocument, Long> {
    Optional<SavedBookingDocument> findByCustomerUserIdAndDocumentId(Long customerUserId, String documentId);
    List<SavedBookingDocument> findByCustomerUserIdOrderBySavedAtDesc(Long customerUserId);
    void deleteByDocumentId(String documentId);
}
