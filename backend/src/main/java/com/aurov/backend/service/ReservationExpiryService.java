package com.aurov.backend.service;

import com.aurov.backend.entity.PropertyBookingRequest;
import com.aurov.backend.entity.RealEstateUnit;
import com.aurov.backend.repository.PropertyBookingRequestRepository;
import com.aurov.backend.repository.RealEstateUnitRepository;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Objects;

@Service
public class ReservationExpiryService {
    private final RealEstateUnitRepository unitRepository;
    private final PropertyBookingRequestRepository bookingRepository;
    private final NotificationService notificationService;

    public ReservationExpiryService(RealEstateUnitRepository unitRepository,
                                    PropertyBookingRequestRepository bookingRepository,
                                    NotificationService notificationService) {
        this.unitRepository = unitRepository;
        this.bookingRepository = bookingRepository;
        this.notificationService = notificationService;
    }

    @Scheduled(fixedDelayString = "${app.reservations.cleanup-ms:300000}")
    @Transactional
    public void releaseExpiredReservations() {
        LocalDateTime now = LocalDateTime.now();
        List<RealEstateUnit> expired = unitRepository.findByStatusIgnoreCaseAndReservedUntilBefore("Reserved", now);
        for (RealEstateUnit unit : expired) {
            String bookingId = unit.currentBookingId;
            if (bookingId != null && !bookingId.isBlank()) {
                bookingRepository.findByBookingId(bookingId).ifPresent(booking -> expireBookingIfUnpaid(booking, now));
            }
            unit.status = "Available";
            unit.currentBookingId = null;
            unit.reservedUntil = null;
            unitRepository.save(unit);
        }
    }

    private void expireBookingIfUnpaid(PropertyBookingRequest booking, LocalDateTime now) {
        if (booking.reservedUntil == null || booking.reservedUntil.isAfter(now)) return;
        String paymentStatus = Objects.toString(booking.paymentStatus, "");
        if (paymentStatus.equalsIgnoreCase("VERIFIED") || paymentStatus.equalsIgnoreCase("FULLY_PAID")) return;
        booking.status = "EXPIRED";
        booking.paymentStatus = "EXPIRED";
        booking.followUpStatus = "Reservation Expired";
        booking.reservedUntil = null;
        bookingRepository.save(booking);
        notificationService.notifyUser(booking.customerUserId, "Reservation expired", "Your 24-hour reservation for " + Objects.toString(booking.ventureName, "the property") + " " + Objects.toString(booking.unitNumber, "") + " expired before payment completion.", "BOOKING", "BOOKING", booking.bookingId, "MyBookings");
    }
}
