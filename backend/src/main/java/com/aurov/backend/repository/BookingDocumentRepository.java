package com.aurov.backend.repository;

import com.aurov.backend.entity.BookingDocument;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface BookingDocumentRepository extends JpaRepository<BookingDocument, Long> {
    Optional<BookingDocument> findByDocumentId(String documentId);
    List<BookingDocument> findByBookingIdOrderByCreatedAtDesc(String bookingId);
    List<BookingDocument> findByCustomerUserIdOrderByCreatedAtDesc(Long customerUserId);
    List<BookingDocument> findByCustomerEmailIgnoreCaseOrderByCreatedAtDesc(String customerEmail);
    List<BookingDocument> findAllByOrderByCreatedAtDesc();
}
