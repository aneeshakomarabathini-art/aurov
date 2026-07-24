package com.aurov.backend.repository;

import com.aurov.backend.entity.DocumentAccessRequest;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface DocumentAccessRequestRepository extends JpaRepository<DocumentAccessRequest, Long> {
    Optional<DocumentAccessRequest> findByRequestId(String requestId);
    List<DocumentAccessRequest> findAllByOrderByCreatedAtDesc();
    List<DocumentAccessRequest> findByCustomerUserIdOrderByCreatedAtDesc(Long customerUserId);
    List<DocumentAccessRequest> findByCustomerEmailIgnoreCaseOrderByCreatedAtDesc(String customerEmail);
    List<DocumentAccessRequest> findByBookingIdOrderByCreatedAtDesc(String bookingId);
    Optional<DocumentAccessRequest> findFirstByBookingIdAndCustomerUserIdOrderByCreatedAtDesc(String bookingId, Long customerUserId);
    Optional<DocumentAccessRequest> findFirstByBookingIdAndCustomerUserIdAndRequestTypeOrderByCreatedAtDesc(
            String bookingId, Long customerUserId, String requestType);
    Optional<DocumentAccessRequest> findFirstByBookingIdAndCustomerUserIdAndDocumentIdAndRequestTypeOrderByCreatedAtDesc(
            String bookingId, Long customerUserId, String documentId, String requestType);
}
