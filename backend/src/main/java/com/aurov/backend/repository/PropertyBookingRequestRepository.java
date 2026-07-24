package com.aurov.backend.repository;

import com.aurov.backend.entity.PropertyBookingRequest;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;

public interface PropertyBookingRequestRepository extends JpaRepository<PropertyBookingRequest, Long> {
    Optional<PropertyBookingRequest> findByBookingId(String bookingId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT b FROM PropertyBookingRequest b WHERE b.bookingId = :bookingId")
    Optional<PropertyBookingRequest> findByBookingIdForUpdate(@Param("bookingId") String bookingId);
    Optional<PropertyBookingRequest> findByRazorpayOrderId(String razorpayOrderId);
    List<PropertyBookingRequest> findAllByOrderByCreatedAtDesc();
    List<PropertyBookingRequest> findByCustomerUserIdOrderByCreatedAtDesc(Long customerUserId);
    List<PropertyBookingRequest> findByCustomerEmailIgnoreCaseOrderByCreatedAtDesc(String customerEmail);
}
