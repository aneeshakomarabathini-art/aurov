package com.aurov.backend.repository;

import com.aurov.backend.entity.PaymentTransaction;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface PaymentTransactionRepository extends JpaRepository<PaymentTransaction, Long> {
    Optional<PaymentTransaction> findByTransactionId(String transactionId);
    Optional<PaymentTransaction> findByExternalOrderId(String externalOrderId);
    Optional<PaymentTransaction> findByExternalPaymentId(String externalPaymentId);
    List<PaymentTransaction> findByBookingIdOrderByCreatedAtDesc(String bookingId);
    List<PaymentTransaction> findByCustomerUserIdOrderByCreatedAtDesc(Long customerUserId);
    List<PaymentTransaction> findAllByOrderByCreatedAtDesc();
}
