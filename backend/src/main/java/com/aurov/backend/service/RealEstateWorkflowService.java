package com.aurov.backend.service;

import com.aurov.backend.entity.*;
import com.aurov.backend.enums.UserRole;
import com.aurov.backend.repository.*;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.Resource;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardOpenOption;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class RealEstateWorkflowService {
    private final RealEstateVentureRepository ventureRepository;
    private final RealEstateUnitRepository unitRepository;
    private final SiteVisitRequestRepository visitRepository;
    private final PropertyBookingRequestRepository bookingRepository;
    private final WishlistItemRepository wishlistRepository;
    private final DocumentAccessRequestRepository documentRepository;
    private final BookingDocumentRepository bookingDocumentRepository;
    private final SavedBookingDocumentRepository savedBookingDocumentRepository;
    private final AuthService authService;
    private final NotificationService notificationService;
    private final PaymentTransactionService paymentTransactionService;
    private final ObjectMapper objectMapper;

    @Value("${app.upload.booking-documents-dir:uploads/booking-documents}")
    private String bookingDocumentsDir;

    @Value("${app.upload.max-file-size-bytes:15728640}")
    private long maxFileSizeBytes;

    public record BookingDocumentContent(Resource resource, String contentType, String fileName, long size) {}

    public RealEstateWorkflowService(RealEstateVentureRepository ventureRepository,
                                     RealEstateUnitRepository unitRepository,
                                     SiteVisitRequestRepository visitRepository,
                                     PropertyBookingRequestRepository bookingRepository,
                                     WishlistItemRepository wishlistRepository,
                                     DocumentAccessRequestRepository documentRepository,
                                     BookingDocumentRepository bookingDocumentRepository,
                                     SavedBookingDocumentRepository savedBookingDocumentRepository,
                                     AuthService authService,
                                     NotificationService notificationService,
                                     PaymentTransactionService paymentTransactionService,
                                     ObjectMapper objectMapper) {
        this.ventureRepository = ventureRepository;
        this.unitRepository = unitRepository;
        this.visitRepository = visitRepository;
        this.bookingRepository = bookingRepository;
        this.wishlistRepository = wishlistRepository;
        this.documentRepository = documentRepository;
        this.bookingDocumentRepository = bookingDocumentRepository;
        this.savedBookingDocumentRepository = savedBookingDocumentRepository;
        this.authService = authService;
        this.notificationService = notificationService;
        this.paymentTransactionService = paymentTransactionService;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public List<Map<String, Object>> publicVentures() {
        return ventureRepository.findAllByOrderByCreatedAtDesc()
                .stream()
                .filter(v -> !"Inactive".equalsIgnoreCase(clean(v.status, "Active")))
                .map(this::ventureMapWithUnits)
                .collect(Collectors.toList());
    }

    @Transactional
    public Map<String, Object> ventureDetails(String ventureId) {
        RealEstateVenture venture = ventureRepository.findByVentureId(ventureId)
                .orElseThrow(() -> new IllegalArgumentException("Venture not found."));
        return ventureMapWithUnits(venture);
    }

    @Transactional
    public Map<String, Object> createVenture(String authorization, Map<String, Object> payload) {
        UserAccount user = currentUser(authorization);
        requireOperationHead(user);

        String ventureId = clean(first(payload, "ventureId", "id"), "VNT-" + System.currentTimeMillis());
        RealEstateVenture venture = ventureRepository.findByVentureId(ventureId).orElseGet(RealEstateVenture::new);
        venture.ventureId = ventureId;
        venture.name = clean(first(payload, "name", "title", "ventureName"), "New Venture");
        venture.title = clean(first(payload, "title", "name", "ventureName"), venture.name);
        venture.type = clean(first(payload, "type", "category"), "Farm Plots");
        venture.category = clean(first(payload, "category", "type"), venture.type);
        venture.layoutView = clean(first(payload, "layoutView"), defaultLayoutView(venture.type));
        venture.location = clean(first(payload, "location", "address"), "");
        venture.rera = clean(first(payload, "rera"), "Not Added");
        venture.description = clean(first(payload, "description"), "");
        venture.status = clean(first(payload, "status"), "Active");
        venture.layoutImage = clean(first(payload, "layoutImage", "layoutUri", "masterLayout"), "");
        venture.imagesJson = toJson(listFrom(payload.get("images")));
        venture.createdByUserId = user.getId();
        return ventureMapWithUnits(ventureRepository.save(venture));
    }

    @Transactional
    public Map<String, Object> updateVenture(String authorization, String ventureId, Map<String, Object> payload) {
        UserAccount user = currentUser(authorization);
        requireOperationHead(user);
        RealEstateVenture venture = ventureRepository.findByVentureId(ventureId)
                .orElseThrow(() -> new IllegalArgumentException("Venture not found."));
        if (payload.containsKey("name") || payload.containsKey("title")) {
            venture.name = clean(first(payload, "name", "title"), venture.name);
            venture.title = clean(first(payload, "title", "name"), venture.title);
        }
        if (payload.containsKey("type") || payload.containsKey("category")) {
            venture.type = clean(first(payload, "type", "category"), venture.type);
            venture.category = clean(first(payload, "category", "type"), venture.category);
        }
        if (payload.containsKey("layoutView")) venture.layoutView = clean(first(payload, "layoutView"), venture.layoutView);
        if (payload.containsKey("location")) venture.location = clean(first(payload, "location"), venture.location);
        if (payload.containsKey("rera")) venture.rera = clean(first(payload, "rera"), venture.rera);
        if (payload.containsKey("description")) venture.description = clean(first(payload, "description"), venture.description);
        if (payload.containsKey("status")) venture.status = clean(first(payload, "status"), venture.status);
        if (payload.containsKey("layoutImage")) venture.layoutImage = clean(first(payload, "layoutImage"), venture.layoutImage);
        if (payload.containsKey("images")) venture.imagesJson = toJson(listFrom(payload.get("images")));
        return ventureMapWithUnits(ventureRepository.save(venture));
    }

    @Transactional
    public Map<String, Object> createUnit(String authorization, String ventureId, Map<String, Object> payload) {
        UserAccount user = currentUser(authorization);
        requireOperationHead(user);
        RealEstateVenture venture = ventureRepository.findByVentureId(ventureId)
                .orElseThrow(() -> new IllegalArgumentException("Venture not found."));

        String unitId = clean(first(payload, "unitId", "id"), "UNIT-" + System.currentTimeMillis() + "-" + UUID.randomUUID().toString().substring(0, 6));
        String unitNumber = clean(first(payload, "unitNumber", "unitNo", "number"), unitId);
        if (unitRepository.existsByVentureIdAndUnitNumberIgnoreCase(venture.ventureId, unitNumber)) {
            throw new IllegalArgumentException("Unit number already exists in this venture: " + unitNumber);
        }
        if (unitRepository.findByUnitId(unitId).isPresent()) {
            throw new IllegalArgumentException("Unit ID already exists: " + unitId);
        }

        RealEstateUnit unit = new RealEstateUnit();
        unit.unitId = unitId;
        unit.ventureId = venture.ventureId;
        unit.ventureName = venture.title;
        unit.unitType = clean(first(payload, "unitType", "type"), defaultUnitType(venture.type));
        unit.unitNumber = unitNumber;
        unit.area = clean(first(payload, "area", "size"), "");
        unit.facing = clean(first(payload, "facing"), "");
        unit.bhk = clean(first(payload, "bhk"), "");
        unit.floor = clean(first(payload, "floor"), "");
        unit.tower = clean(first(payload, "tower"), "");
        unit.bedrooms = clean(first(payload, "bedrooms"), "");
        unit.price = money(first(payload, "price", "totalPropertyValue", "amount"));
        if (unit.price.compareTo(BigDecimal.ZERO) <= 0) throw new IllegalArgumentException("Unit price must be greater than zero.");
        unit.status = "Available";
        unit.imagesJson = toJson(listFrom(payload.get("images")));
        return unitMap(unitRepository.save(unit));
    }

    @Transactional
    public List<Map<String, Object>> createUnits(String authorization, String ventureId, List<Map<String, Object>> payloads) {
        UserAccount user = currentUser(authorization);
        requireOperationHead(user);
        if (payloads == null || payloads.isEmpty()) throw new IllegalArgumentException("At least one unit is required.");
        if (payloads.size() > 300) throw new IllegalArgumentException("A maximum of 300 units can be created at one time.");

        // The outer transaction makes this all-or-nothing, preventing partially saved bulk unit batches.
        List<Map<String, Object>> created = new ArrayList<>();
        for (Map<String, Object> payload : payloads) {
            created.add(createUnit(authorization, ventureId, payload == null ? Map.of() : payload));
        }
        return created;
    }

    @Transactional
    public Map<String, Object> updateUnit(String authorization, String unitId, Map<String, Object> payload) {
        UserAccount user = currentUser(authorization);
        requireOperationHead(user);
        RealEstateUnit unit = unitRepository.findByUnitIdForUpdate(unitId)
                .orElseThrow(() -> new IllegalArgumentException("Unit not found."));
        if (payload.containsKey("unitType") || payload.containsKey("type")) unit.unitType = clean(first(payload, "unitType", "type"), unit.unitType);
        if (payload.containsKey("unitNumber") || payload.containsKey("unitNo") || payload.containsKey("number")) {
            String nextNumber = clean(first(payload, "unitNumber", "unitNo", "number"), unit.unitNumber);
            if (unitRepository.existsByVentureIdAndUnitNumberIgnoreCaseAndUnitIdNot(unit.ventureId, nextNumber, unit.unitId)) {
                throw new IllegalArgumentException("Unit number already exists in this venture: " + nextNumber);
            }
            unit.unitNumber = nextNumber;
        }
        if (payload.containsKey("area")) unit.area = clean(first(payload, "area"), unit.area);
        if (payload.containsKey("facing")) unit.facing = clean(first(payload, "facing"), unit.facing);
        if (payload.containsKey("bhk")) unit.bhk = clean(first(payload, "bhk"), unit.bhk);
        if (payload.containsKey("floor")) unit.floor = clean(first(payload, "floor"), unit.floor);
        if (payload.containsKey("tower")) unit.tower = clean(first(payload, "tower"), unit.tower);
        if (payload.containsKey("bedrooms")) unit.bedrooms = clean(first(payload, "bedrooms"), unit.bedrooms);
        if (payload.containsKey("price") || payload.containsKey("totalPropertyValue")) {
            BigDecimal nextPrice = money(first(payload, "price", "totalPropertyValue", "amount"));
            if (nextPrice.compareTo(BigDecimal.ZERO) <= 0) throw new IllegalArgumentException("Unit price must be greater than zero.");
            unit.price = nextPrice;
        }
        if (payload.containsKey("status")) {
            String requestedStatus = clean(first(payload, "status"), unit.status);
            if (unit.currentBookingId != null && !unit.currentBookingId.isBlank() && "Available".equalsIgnoreCase(requestedStatus)) {
                throw new IllegalArgumentException("A unit linked to an active booking cannot be made available manually.");
            }
            unit.status = requestedStatus;
        }
        if (payload.containsKey("images")) unit.imagesJson = toJson(listFrom(payload.get("images")));
        return unitMap(unitRepository.save(unit));
    }

    @Transactional
    public Map<String, Object> createSiteVisit(String authorization, Map<String, Object> payload) {
        UserAccount customer = currentUser(authorization);
        if (customer.getRole() != UserRole.CUSTOMER) throw new IllegalArgumentException("Only customers can book site visits.");
        String visitId = clean(first(payload, "visitId", "id", "requestId"), "VISIT-" + System.currentTimeMillis());
        Optional<SiteVisitRequest> existingVisit = visitRepository.findByVisitId(visitId);
        if (existingVisit.isPresent()) {
            if (!Objects.equals(existingVisit.get().customerUserId, customer.getId())) {
                throw new IllegalArgumentException("Site visit ID already belongs to another customer.");
            }
            return visitMap(existingVisit.get());
        }

        SiteVisitRequest visit = new SiteVisitRequest();
        visit.visitId = visitId;
        visit.customerUserId = customer.getId();
        visit.customerName = clean(first(payload, "customerName", "name"), customer.getFullName());
        visit.customerPhone = clean(first(payload, "customerPhone", "phone", "mobile"), customer.getMobileNumber());
        visit.customerEmail = clean(first(payload, "customerEmail", "email"), customer.getEmail());
        fillPropertyFields(visit, payload);
        visit.visitDate = clean(first(payload, "visitDate", "date", "scheduledDate"), "");
        visit.timeSlot = clean(first(payload, "timeSlot", "slot", "visitTime", "time"), "");
        visit.status = "REQUESTED";
        visit.followUpStatus = "New Request";
        visit.notes = clean(first(payload, "notes", "remarks"), "Customer booked site visit.");
        SiteVisitRequest saved = visitRepository.save(visit);
        notificationService.notifyRoles(
                Set.of(UserRole.OPERATION_HEAD, UserRole.MANAGING_DIRECTOR, UserRole.SALES_MANAGER),
                "New site visit request",
                clean(saved.customerName, "Customer") + " requested a site visit for " + clean(saved.ventureName, "a venture") + " on " + clean(saved.visitDate, "the selected date") + ".",
                "SITE_VISIT",
                "SITE_VISIT",
                saved.visitId,
                "OperationsSiteVisits"
        );
        notificationService.notifyUser(customer.getId(), "Site visit requested", "Your site visit request has been saved and sent for follow-up.", "SITE_VISIT", "SITE_VISIT", saved.visitId, "MyBookings");
        return visitMap(saved);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> allSiteVisits(String authorization) {
        requireViewer(currentUser(authorization));
        return visitRepository.findAllByOrderByCreatedAtDesc().stream().map(this::visitMap).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> mySiteVisits(String authorization) {
        UserAccount user = currentUser(authorization);
        if (user.getRole() != UserRole.CUSTOMER) return allSiteVisits(authorization);
        return visitRepository.findByCustomerUserIdOrderByCreatedAtDesc(user.getId()).stream().map(this::visitMap).collect(Collectors.toList());
    }

    @Transactional
    public Map<String, Object> updateSiteVisitFollowUp(String authorization, String visitId, Map<String, Object> payload) {
        UserAccount user = currentUser(authorization);
        requireFollowUpUser(user);
        SiteVisitRequest visit = visitRepository.findByVisitId(visitId)
                .orElseThrow(() -> new IllegalArgumentException("Site visit not found."));
        String status = clean(first(payload, "status", "visitStatus", "followUpStatus"), visit.status);
        visit.status = status;
        visit.followUpStatus = clean(first(payload, "followUpStatus", "status", "visitStatus"), status);
        visit.notes = appendNote(visit.notes, clean(first(payload, "notes", "remarks"), ""), user.getFullName());
        visit.lastFollowUpBy = user.getFullName() + " / " + user.getRole().name();
        SiteVisitRequest saved = visitRepository.save(visit);
        notificationService.notifyUser(
                saved.customerUserId,
                "Site visit updated",
                "Your site visit for " + clean(saved.ventureName, "the selected venture") + " is now " + clean(saved.followUpStatus, saved.status) + ".",
                "SITE_VISIT",
                "SITE_VISIT",
                saved.visitId,
                "MyBookings"
        );
        return visitMap(saved);
    }

    @Transactional
    public Map<String, Object> reserveProperty(String authorization, Map<String, Object> payload) {
        UserAccount customer = currentUser(authorization);
        if (customer.getRole() != UserRole.CUSTOMER) throw new IllegalArgumentException("Only customers can reserve property.");
        String bookingId = clean(first(payload, "bookingId", "id", "requestId", "reservationId"), "BOOKING-" + System.currentTimeMillis() + "-" + UUID.randomUUID().toString().substring(0, 8));
        Optional<PropertyBookingRequest> existingBooking = bookingRepository.findByBookingId(bookingId);
        if (existingBooking.isPresent()) {
            if (!Objects.equals(existingBooking.get().customerUserId, customer.getId())) throw new IllegalArgumentException("Booking ID already belongs to another customer.");
            return bookingMap(existingBooking.get());
        }

        String unitId = clean(first(payload, "unitId"), "");
        if (unitId.isBlank()) throw new IllegalArgumentException("Unit ID is required.");
        RealEstateUnit unit = unitRepository.findByUnitIdForUpdate(unitId)
                .orElseThrow(() -> new IllegalArgumentException("Selected unit not found."));
        releaseIfExpired(unit);
        if (!isAvailable(unit.status)) throw new IllegalArgumentException("This property is not available. Current status: " + unit.status);
        BigDecimal total = unit.price == null ? BigDecimal.ZERO : unit.price.setScale(2, RoundingMode.HALF_UP);
        if (total.compareTo(BigDecimal.ZERO) <= 0) throw new IllegalArgumentException("The selected unit does not have a valid backend price.");
        BigDecimal token = total.multiply(new BigDecimal("0.10")).setScale(2, RoundingMode.HALF_UP);
        LocalDateTime reservedUntil = LocalDateTime.now().plusHours(24);

        PropertyBookingRequest booking = new PropertyBookingRequest();
        booking.bookingId = bookingId;
        booking.customerUserId = customer.getId();
        booking.customerName = clean(first(payload, "customerName", "name"), customer.getFullName());
        booking.customerPhone = clean(first(payload, "customerPhone", "phone", "mobile"), customer.getMobileNumber());
        booking.customerEmail = customer.getEmail();
        booking.ventureId = unit.ventureId;
        booking.ventureName = unit.ventureName;
        booking.unitId = unit.unitId;
        booking.unitNumber = unit.unitNumber;
        booking.totalPropertyValue = total;
        booking.tokenAmount = token;
        booking.paidAmount = BigDecimal.ZERO;
        booking.collectedAmount = BigDecimal.ZERO;
        booking.paymentMode = "Razorpay Test";
        booking.paymentGateway = "RAZORPAY_TEST";
        booking.status = "RESERVED_PENDING_PAYMENT";
        booking.paymentStatus = "NOT_STARTED";
        booking.followUpStatus = "Complete Razorpay Payment";
        booking.notes = "Unit reserved for 24 hours. The backend-calculated 10% payment is ₹" + token.toPlainString() + ".";
        booking.reservedUntil = reservedUntil;
        PropertyBookingRequest saved = bookingRepository.save(booking);

        unit.status = "Reserved";
        unit.reservedUntil = reservedUntil;
        unit.currentBookingId = bookingId;
        unitRepository.save(unit);

        notificationService.notifyUser(customer.getId(), "Property reserved", "Unit " + clean(unit.unitNumber, unit.unitId) + " is reserved for 24 hours. Complete the Razorpay test payment to continue.", "BOOKING", "BOOKING", bookingId, "CustomerPaymentBookings");
        return bookingMap(saved);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> allBookings(String authorization) {
        requireViewer(currentUser(authorization));
        return bookingRepository.findAllByOrderByCreatedAtDesc().stream().map(this::bookingMap).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> myBookings(String authorization) {
        UserAccount user = currentUser(authorization);
        if (user.getRole() != UserRole.CUSTOMER) return allBookings(authorization);
        return bookingRepository.findByCustomerUserIdOrderByCreatedAtDesc(user.getId()).stream().map(this::bookingMap).collect(Collectors.toList());
    }

    @Transactional
    public Map<String, Object> updateBookingFollowUp(String authorization, String bookingId, Map<String, Object> payload) {
        UserAccount user = currentUser(authorization);
        requireFollowUpUser(user);
        PropertyBookingRequest booking = bookingRepository.findByBookingIdForUpdate(bookingId)
                .orElseThrow(() -> new IllegalArgumentException("Booking not found."));
        String followUp = clean(first(payload, "followUpStatus", "status"), booking.followUpStatus);
        booking.followUpStatus = followUp;
        booking.notes = appendNote(booking.notes, clean(first(payload, "notes", "remarks"), ""), user.getFullName());
        booking.lastFollowUpBy = user.getFullName() + " / " + user.getRole().name();
        PropertyBookingRequest saved = bookingRepository.save(booking);
        notificationService.notifyUser(saved.customerUserId, "Booking follow-up updated", "Booking " + saved.bookingId + " is now: " + clean(saved.followUpStatus, saved.status) + ".", "BOOKING", "BOOKING", saved.bookingId, "CustomerPaymentBookings");
        return bookingMap(saved);
    }

    @Transactional
    public Map<String, Object> approveBooking(String authorization, String bookingId, Map<String, Object> payload) {
        UserAccount user = currentUser(authorization);
        requireOperationHead(user);
        PropertyBookingRequest booking = bookingRepository.findByBookingIdForUpdate(bookingId)
                .orElseThrow(() -> new IllegalArgumentException("Booking not found."));
        if (!List.of("WAIT_FOR_OPERATIONS_CONFIRMATION", "PENDING_OPERATIONS_APPROVAL", "PAID_AWAITING_OPERATIONS_APPROVAL")
                .contains(clean(booking.paymentStatus, "").toUpperCase(Locale.ROOT))) {
            throw new IllegalArgumentException("Only a verified payment awaiting Operations approval can be approved.");
        }
        booking.status = "BOOKED";
        booking.paymentStatus = "VERIFIED";
        booking.followUpStatus = "Booking Confirmed - Documents Pending Upload";
        booking.collectedAmount = booking.paidAmount == null ? BigDecimal.ZERO : booking.paidAmount;
        booking.operationsApprovedAt = LocalDateTime.now();
        booking.operationsApprovedBy = user.getFullName();
        booking.reservedUntil = null;
        booking.notes = appendNote(booking.notes, clean(first(payload, "notes", "remarks"), "Payment and booking approved. Operations must upload customer documents."), user.getFullName());
        unitRepository.findByUnitIdForUpdate(booking.unitId).ifPresent(unit -> {
            unit.status = "Booked";
            unit.currentBookingId = booking.bookingId;
            unit.reservedUntil = null;
            unitRepository.save(unit);
        });
        PropertyBookingRequest saved = bookingRepository.save(booking);
        paymentTransactionService.approveLatestForBooking(saved, user);
        notificationService.notifyRoles(Set.of(UserRole.OPERATION_HEAD, UserRole.MANAGING_DIRECTOR), "Documents required", "Payment for booking " + booking.bookingId + " is approved. Upload the customer documents now.", "DOCUMENT", "BOOKING", booking.bookingId, "OperationAllBooking");
        return bookingMap(saved);
    }

    @Transactional
    public Map<String, Object> rejectBooking(String authorization, String bookingId, Map<String, Object> payload) {
        UserAccount user = currentUser(authorization);
        requireOperationHead(user);
        PropertyBookingRequest booking = bookingRepository.findByBookingIdForUpdate(bookingId)
                .orElseThrow(() -> new IllegalArgumentException("Booking not found."));
        String reason = clean(first(payload, "notes", "remarks", "reason"), "Payment rejected by Operations.");
        booking.status = "REJECTED";
        booking.paymentStatus = "REJECTED";
        booking.followUpStatus = "Rejected";
        booking.collectedAmount = BigDecimal.ZERO;
        booking.operationsApprovedAt = LocalDateTime.now();
        booking.operationsApprovedBy = user.getFullName();
        booking.reservedUntil = null;
        booking.notes = appendNote(booking.notes, reason, user.getFullName());
        unitRepository.findByUnitIdForUpdate(booking.unitId).ifPresent(unit -> {
            if (Objects.equals(unit.currentBookingId, booking.bookingId)) {
                unit.status = "Available";
                unit.currentBookingId = null;
                unit.reservedUntil = null;
                unitRepository.save(unit);
            }
        });
        PropertyBookingRequest saved = bookingRepository.save(booking);
        paymentTransactionService.rejectLatestForBooking(saved, user, reason);
        return bookingMap(saved);
    }

    @Transactional
    public Map<String, Object> markFullPayment(String authorization, String bookingId, Map<String, Object> payload) {
        UserAccount user = currentUser(authorization);
        requireOperationHead(user);
        PropertyBookingRequest booking = bookingRepository.findByBookingIdForUpdate(bookingId)
                .orElseThrow(() -> new IllegalArgumentException("Booking not found."));
        if ("REJECTED".equalsIgnoreCase(clean(booking.status, ""))) throw new IllegalArgumentException("Rejected booking cannot be marked as fully paid.");
        if (!"BOOKED".equalsIgnoreCase(clean(booking.status, ""))) throw new IllegalArgumentException("Booking must be approved before recording full payment.");
        BigDecimal fullAmount = booking.totalPropertyValue == null ? BigDecimal.ZERO : booking.totalPropertyValue.setScale(2, RoundingMode.HALF_UP);
        if (fullAmount.compareTo(BigDecimal.ZERO) <= 0) throw new IllegalArgumentException("The booking does not have a valid backend property value.");
        BigDecimal alreadyCollected = booking.collectedAmount == null ? BigDecimal.ZERO : booking.collectedAmount;
        BigDecimal remaining = fullAmount.subtract(alreadyCollected).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
        booking.paidAmount = fullAmount;
        booking.collectedAmount = fullAmount;
        booking.status = "BOOKED";
        booking.paymentStatus = "FULLY_PAID";
        booking.followUpStatus = "Full Payment Completed";
        booking.fullPaymentPaidAt = LocalDateTime.now();
        booking.operationsApprovedAt = booking.operationsApprovedAt == null ? LocalDateTime.now() : booking.operationsApprovedAt;
        booking.operationsApprovedBy = user.getFullName();
        booking.notes = appendNote(booking.notes, clean(first(payload, "notes", "remarks"), "Full property payment recorded by Operations."), user.getFullName());
        PropertyBookingRequest saved = bookingRepository.save(booking);
        if (remaining.compareTo(BigDecimal.ZERO) > 0) paymentTransactionService.recordFullPayment(saved, user, remaining);
        return bookingMap(saved);
    }

    @Transactional
    public Map<String, Object> toggleWishlist(String authorization, Map<String, Object> payload) {
        UserAccount customer = currentUser(authorization);
        if (customer.getRole() != UserRole.CUSTOMER) throw new IllegalArgumentException("Only customers can use wishlist.");
        String unitId = clean(first(payload, "unitId"), "");
        if (unitId.isBlank()) throw new IllegalArgumentException("Unit ID is required for wishlist.");
        RealEstateUnit unit = unitRepository.findByUnitId(unitId)
                .orElseThrow(() -> new IllegalArgumentException("Selected unit not found."));
        Optional<WishlistItem> existing = wishlistRepository.findByCustomerUserIdAndUnitId(customer.getId(), unitId);
        if (existing.isPresent()) {
            Map<String, Object> removed = wishlistMap(existing.get());
            wishlistRepository.delete(existing.get());
            removed.put("removed", true);
            return removed;
        }
        WishlistItem item = new WishlistItem();
        item.wishlistId = "WISH-" + System.currentTimeMillis();
        item.customerUserId = customer.getId();
        item.customerEmail = customer.getEmail();
        item.ventureId = unit.ventureId;
        item.unitId = unit.unitId;
        item.ventureName = unit.ventureName;
        item.unitNumber = unit.unitNumber;
        return wishlistMap(wishlistRepository.save(item));
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> myWishlist(String authorization) {
        UserAccount user = currentUser(authorization);
        return wishlistRepository.findByCustomerUserIdOrderByCreatedAtDesc(user.getId()).stream().map(this::wishlistMap).collect(Collectors.toList());
    }

    @Transactional
    public Map<String, Object> requestDocumentAccess(String authorization, Map<String, Object> payload) {
        UserAccount customer = currentUser(authorization);
        if (customer.getRole() != UserRole.CUSTOMER) throw new IllegalArgumentException("Only customers can request document downloads.");
        String bookingId = clean(first(payload, "bookingId"), "");
        String documentId = clean(first(payload, "documentId"), "");
        if (bookingId.isBlank() || documentId.isBlank()) throw new IllegalArgumentException("Booking ID and document ID are required for download permission.");
        PropertyBookingRequest booking = bookingRepository.findByBookingId(bookingId)
                .orElseThrow(() -> new IllegalArgumentException("Booking not found."));
        if (!Objects.equals(booking.customerUserId, customer.getId())) throw new IllegalArgumentException("This booking belongs to another customer.");
        requireApprovedBookingForDocuments(booking);
        BookingDocument document = bookingDocumentRepository.findByDocumentId(documentId)
                .orElseThrow(() -> new IllegalArgumentException("Booking document not found."));
        if (!Objects.equals(document.bookingId, booking.bookingId) || !Objects.equals(document.customerUserId, customer.getId())) {
            throw new IllegalArgumentException("Document does not belong to this booking.");
        }
        Optional<DocumentAccessRequest> existing = documentRepository
                .findFirstByBookingIdAndCustomerUserIdAndDocumentIdAndRequestTypeOrderByCreatedAtDesc(bookingId, customer.getId(), documentId, "DOWNLOAD");
        if (existing.isPresent() && !"REJECTED".equalsIgnoreCase(clean(existing.get().status, ""))) return documentRequestMap(existing.get());

        DocumentAccessRequest request = new DocumentAccessRequest();
        request.requestId = clean(first(payload, "requestId", "id"), "DOCREQ-" + System.currentTimeMillis() + "-" + UUID.randomUUID().toString().substring(0, 8));
        request.bookingId = booking.bookingId;
        request.documentId = documentId;
        request.requestType = "DOWNLOAD";
        request.customerUserId = customer.getId();
        request.customerName = booking.customerName;
        request.customerEmail = customer.getEmail();
        request.ventureName = booking.ventureName;
        request.unitNumber = booking.unitNumber;
        request.accessType = "Download Allowed";
        request.status = "PENDING";
        request.notes = clean(first(payload, "notes", "remarks"), "Customer requested download permission for " + clean(document.title, "booking document") + ".");
        DocumentAccessRequest saved = documentRepository.save(request);
        notificationService.notifyRoles(Set.of(UserRole.OPERATION_HEAD, UserRole.MANAGING_DIRECTOR), "Document download requested", customer.getFullName() + " requested download permission for " + clean(document.title, "a booking document") + ".", "DOCUMENT", "DOCUMENT_REQUEST", saved.requestId, "OperationsApprovals");
        return documentRequestMap(saved);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> adminDocumentRequests(String authorization) {
        requireOperationHead(currentUser(authorization));
        return documentRepository.findAllByOrderByCreatedAtDesc().stream().map(this::documentRequestMap).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> myDocumentRequests(String authorization) {
        UserAccount user = currentUser(authorization);
        return documentRepository.findByCustomerUserIdOrderByCreatedAtDesc(user.getId()).stream().map(this::documentRequestMap).collect(Collectors.toList());
    }

    @Transactional
    public Map<String, Object> approveDocumentRequest(String authorization, String requestId, Map<String, Object> payload) {
        UserAccount user = currentUser(authorization);
        requireOperationHead(user);
        DocumentAccessRequest request = documentRepository.findByRequestId(requestId)
                .orElseThrow(() -> new IllegalArgumentException("Document request not found."));
        if (!"DOWNLOAD".equalsIgnoreCase(clean(request.requestType, ""))) throw new IllegalArgumentException("Only document download requests require approval.");
        request.status = "DOWNLOAD_ALLOWED";
        request.accessType = "Download Allowed";
        request.approvedBy = user.getFullName();
        request.notes = appendNote(request.notes, clean(first(payload, "notes", "remarks"), "Document download approved."), user.getFullName());
        DocumentAccessRequest saved = documentRepository.save(request);
        notificationService.notifyUser(request.customerUserId, "Document download approved", "You can now download the approved booking document.", "DOCUMENT", "DOCUMENT_REQUEST", request.requestId, "BookingDocumentsScreen");
        return documentRequestMap(saved);
    }

    @Transactional
    public Map<String, Object> rejectDocumentRequest(String authorization, String requestId, Map<String, Object> payload) {
        UserAccount user = currentUser(authorization);
        requireOperationHead(user);
        DocumentAccessRequest request = documentRepository.findByRequestId(requestId)
                .orElseThrow(() -> new IllegalArgumentException("Document request not found."));
        request.status = "REJECTED";
        request.approvedBy = user.getFullName();
        request.notes = appendNote(request.notes, clean(first(payload, "notes", "remarks"), "Document download rejected."), user.getFullName());
        DocumentAccessRequest saved = documentRepository.save(request);
        notificationService.notifyUser(request.customerUserId, "Document download request rejected", "Your document download request was rejected. You can continue viewing the document inside the app.", "DOCUMENT", "DOCUMENT_REQUEST", request.requestId, "BookingDocumentsScreen");
        return documentRequestMap(saved);
    }

    @Transactional
    public Map<String, Object> addBookingDocument(String authorization, String bookingId, Map<String, Object> payload) {
        UserAccount user = currentUser(authorization);
        requireOperationHead(user);
        PropertyBookingRequest booking = bookingRepository.findByBookingId(bookingId)
                .orElseThrow(() -> new IllegalArgumentException("Booking not found."));
        requireApprovedBookingForDocuments(booking);

        BookingDocument doc = new BookingDocument();
        doc.documentId = clean(first(payload, "documentId", "id"), "DOC-" + System.currentTimeMillis() + "-" + UUID.randomUUID().toString().substring(0, 8));
        if (bookingDocumentRepository.findByDocumentId(doc.documentId).isPresent()) throw new IllegalArgumentException("A booking document with this ID already exists.");
        doc.bookingId = booking.bookingId;
        doc.customerUserId = booking.customerUserId;
        doc.customerName = booking.customerName;
        doc.customerEmail = booking.customerEmail;
        doc.ventureId = booking.ventureId;
        doc.ventureName = booking.ventureName;
        doc.unitId = booking.unitId;
        doc.unitNumber = booking.unitNumber;
        doc.title = clean(first(payload, "title", "name"), "Booking Document");
        doc.documentType = clean(first(payload, "type", "fileType", "documentType"), "FILE").toUpperCase(Locale.ROOT);
        doc.size = clean(first(payload, "size", "fileSize"), "");
        doc.fileName = clean(first(payload, "fileName", "name"), doc.title);
        doc.documentUrl = clean(first(payload, "url", "fileUrl", "documentUrl", "uri"), "");
        doc.previewImage = clean(first(payload, "previewImage", "image", "imageUrl", "documentImage"), doc.documentUrl);
        doc.permission = "View Only";
        doc.status = "ACTIVE";
        doc.uploadedBy = user.getFullName();
        doc.description = clean(first(payload, "description", "subtitle", "notes"), "Uploaded by Operations after payment approval");
        storeBookingDocumentFile(doc, payload);
        if (doc.storedFileName == null || doc.storedFileName.isBlank()) throw new IllegalArgumentException("A real document file is required. Remote or device-only links are not accepted.");
        try {
            BookingDocument saved = bookingDocumentRepository.save(doc);
            notificationService.notifyUser(booking.customerUserId, "New booking document available", clean(doc.title, "A booking document") + " is now available to view in the app. Request permission only when you need to download it.", "DOCUMENT", "BOOKING_DOCUMENT", saved.documentId, "BookingDocumentsScreen");
            return bookingDocumentMap(saved, "View Only");
        } catch (RuntimeException ex) {
            deleteStoredBookingDocumentFile(doc);
            throw ex;
        }
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> allBookingDocuments(String authorization) {
        requireOperationHead(currentUser(authorization));
        return bookingDocumentRepository.findAllByOrderByCreatedAtDesc().stream()
                .map(doc -> bookingDocumentMap(doc, doc.permission))
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> bookingDocuments(String authorization, String bookingId) {
        UserAccount user = currentUser(authorization);
        PropertyBookingRequest booking = bookingRepository.findByBookingId(bookingId)
                .orElseThrow(() -> new IllegalArgumentException("Booking not found."));
        if (user.getRole() == UserRole.CUSTOMER) {
            if (!Objects.equals(booking.customerUserId, user.getId())) throw new IllegalArgumentException("This booking belongs to another customer.");
            requireApprovedBookingForDocuments(booking);
            return bookingDocumentRepository.findByBookingIdOrderByCreatedAtDesc(booking.bookingId).stream()
                    .map(doc -> bookingDocumentMap(doc, permissionForDocument(booking.bookingId, user.getId(), doc.documentId)))
                    .collect(Collectors.toList());
        }
        requireViewer(user);
        return bookingDocumentRepository.findByBookingIdOrderByCreatedAtDesc(booking.bookingId).stream()
                .map(doc -> bookingDocumentMap(doc, "View Only"))
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> myBookingDocuments(String authorization) {
        UserAccount user = currentUser(authorization);
        if (user.getRole() != UserRole.CUSTOMER) return allBookingDocuments(authorization);
        return bookingDocumentRepository.findByCustomerUserIdOrderByCreatedAtDesc(user.getId()).stream()
                .filter(doc -> bookingRepository.findByBookingId(doc.bookingId).map(this::isApprovedBookingForDocuments).orElse(false))
                .map(doc -> bookingDocumentMap(doc, permissionForDocument(doc.bookingId, user.getId(), doc.documentId)))
                .collect(Collectors.toList());
    }

    @Transactional
    public Map<String, Object> saveBookingDocument(String authorization, String documentId) {
        UserAccount customer = currentUser(authorization);
        if (customer.getRole() != UserRole.CUSTOMER) throw new IllegalArgumentException("Only customers can save booking documents.");
        BookingDocument doc = bookingDocumentRepository.findByDocumentId(documentId)
                .orElseThrow(() -> new IllegalArgumentException("Booking document not found."));
        if (!Objects.equals(doc.customerUserId, customer.getId())) throw new IllegalArgumentException("This document belongs to another customer.");

        String permission = permissionForDocument(doc.bookingId, customer.getId(), doc.documentId);
        if (!"Download Allowed".equals(permission)) {
            throw new IllegalArgumentException("Download permission is required before saving this document.");
        }

        SavedBookingDocument saved = savedBookingDocumentRepository
                .findByCustomerUserIdAndDocumentId(customer.getId(), doc.documentId)
                .orElseGet(SavedBookingDocument::new);
        if (saved.saveId == null) saved.saveId = "SAVED-" + System.currentTimeMillis() + "-" + UUID.randomUUID().toString().substring(0, 8);
        saved.customerUserId = customer.getId();
        saved.customerEmail = customer.getEmail();
        saved.documentId = doc.documentId;
        saved.bookingId = doc.bookingId;
        saved.savedAt = LocalDateTime.now();
        savedBookingDocumentRepository.save(saved);

        Map<String, Object> map = bookingDocumentMap(doc, permission);
        map.put("saved", true);
        map.put("saveId", saved.saveId);
        map.put("savedAt", saved.savedAt);
        return map;
    }

    @Transactional
    public Map<String, Object> unsaveBookingDocument(String authorization, String documentId) {
        UserAccount customer = currentUser(authorization);
        if (customer.getRole() != UserRole.CUSTOMER) throw new IllegalArgumentException("Only customers can unsave booking documents.");
        Optional<SavedBookingDocument> saved = savedBookingDocumentRepository.findByCustomerUserIdAndDocumentId(customer.getId(), documentId);
        saved.ifPresent(savedBookingDocumentRepository::delete);
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("documentId", documentId);
        response.put("saved", false);
        return response;
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> mySavedBookingDocuments(String authorization) {
        UserAccount customer = currentUser(authorization);
        if (customer.getRole() != UserRole.CUSTOMER) throw new IllegalArgumentException("Only customers can view saved booking documents.");
        List<Map<String, Object>> rows = new ArrayList<>();
        for (SavedBookingDocument saved : savedBookingDocumentRepository.findByCustomerUserIdOrderBySavedAtDesc(customer.getId())) {
            bookingDocumentRepository.findByDocumentId(saved.documentId).ifPresent(doc -> {
                String permission = permissionForDocument(doc.bookingId, customer.getId(), doc.documentId);
                if (permission != null) {
                    Map<String, Object> map = bookingDocumentMap(doc, permission);
                    map.put("saved", true);
                    map.put("saveId", saved.saveId);
                    map.put("savedAt", saved.savedAt);
                    rows.add(map);
                }
            });
        }
        return rows;
    }

    @Transactional(readOnly = true)
    public BookingDocumentContent bookingDocumentContent(String authorization, String documentId, boolean download) {
        UserAccount user = currentUser(authorization);
        BookingDocument doc = bookingDocumentRepository.findByDocumentId(documentId)
                .orElseThrow(() -> new IllegalArgumentException("Booking document not found."));
        PropertyBookingRequest booking = bookingRepository.findByBookingId(doc.bookingId)
                .orElseThrow(() -> new IllegalArgumentException("Booking not found for this document."));
        if (user.getRole() == UserRole.CUSTOMER) {
            if (!Objects.equals(doc.customerUserId, user.getId()) || !Objects.equals(booking.customerUserId, user.getId())) throw new IllegalArgumentException("This document belongs to another customer.");
            requireApprovedBookingForDocuments(booking);
            if (download && !"Download Allowed".equals(permissionForDocument(doc.bookingId, user.getId(), doc.documentId))) {
                throw new IllegalArgumentException("Download permission is required. You can still view this document inside the app.");
            }
        } else {
            requireViewer(user);
        }
        if (doc.storedFileName == null || doc.storedFileName.isBlank()) throw new IllegalArgumentException("This document does not contain a backend-stored file.");
        try {
            Path root = bookingDocumentsRoot();
            Path file = root.resolve(doc.storedFileName).normalize();
            if (!file.startsWith(root) || !Files.exists(file) || !Files.isRegularFile(file)) throw new IllegalArgumentException("Stored booking document file was not found.");
            byte[] bytes = Files.readAllBytes(file);
            return new BookingDocumentContent(new ByteArrayResource(bytes), clean(doc.contentType, "application/octet-stream"), clean(doc.fileName, doc.storedFileName), bytes.length);
        } catch (IllegalArgumentException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new IllegalStateException("Unable to read booking document.");
        }
    }

    @Transactional
    public Map<String, Object> updateBookingDocumentPermission(String authorization, String documentId, Map<String, Object> payload) {
        UserAccount user = currentUser(authorization);
        requireOperationHead(user);
        BookingDocument doc = bookingDocumentRepository.findByDocumentId(documentId)
                .orElseThrow(() -> new IllegalArgumentException("Booking document not found."));
        String requestedPermission = normalizeDocumentPermission(clean(first(payload, "permission", "accessPermission"), "View Only"));
        if ("Download Allowed".equals(requestedPermission)) {
            throw new IllegalArgumentException("Download access can be granted only by approving the customer's download request.");
        }
        doc.permission = "View Only";
        doc.description = clean(first(payload, "description", "notes"), doc.description);
        return bookingDocumentMap(bookingDocumentRepository.save(doc), permissionForDocument(doc.bookingId, doc.customerUserId, doc.documentId));
    }

    @Transactional
    public Map<String, Object> deleteBookingDocument(String authorization, String documentId) {
        UserAccount user = currentUser(authorization);
        requireOperationHead(user);
        BookingDocument doc = bookingDocumentRepository.findByDocumentId(documentId)
                .orElseThrow(() -> new IllegalArgumentException("Booking document not found."));
        Map<String, Object> deleted = bookingDocumentMap(doc, doc.permission);
        savedBookingDocumentRepository.deleteByDocumentId(doc.documentId);
        deleteStoredBookingDocumentFile(doc);
        bookingDocumentRepository.delete(doc);
        deleted.put("deleted", true);
        return deleted;
    }

    private String permissionForDocument(String bookingId, Long customerUserId, String documentId) {
        Optional<DocumentAccessRequest> downloadRequest = documentRepository
                .findFirstByBookingIdAndCustomerUserIdAndDocumentIdAndRequestTypeOrderByCreatedAtDesc(bookingId, customerUserId, documentId, "DOWNLOAD");
        if (downloadRequest.isPresent() && "DOWNLOAD_ALLOWED".equalsIgnoreCase(clean(downloadRequest.get().status, ""))) return "Download Allowed";
        return "View Only";
    }

    private boolean isApprovedBookingForDocuments(PropertyBookingRequest booking) {
        String bookingStatus = clean(booking.status, "").toUpperCase(Locale.ROOT);
        String paymentStatus = clean(booking.paymentStatus, "").toUpperCase(Locale.ROOT);
        return bookingStatus.equals("BOOKED") && (paymentStatus.equals("VERIFIED") || paymentStatus.equals("FULLY_PAID"));
    }

    private void requireApprovedBookingForDocuments(PropertyBookingRequest booking) {
        if (!isApprovedBookingForDocuments(booking)) throw new IllegalArgumentException("Documents are available only after payment and booking approval.");
    }

    private void storeBookingDocumentFile(BookingDocument doc, Map<String, Object> payload) {
        String base64 = clean(first(payload, "fileData", "base64", "dataBase64"), "");
        String contentType = clean(first(payload, "contentType", "mimeType"), guessContentType(doc.fileName, doc.documentType));

        if (base64.startsWith("data:")) {
            int separator = base64.indexOf(',');
            if (separator > 5) {
                String metadata = base64.substring(5, separator);
                int semicolon = metadata.indexOf(';');
                if (semicolon >= 0) metadata = metadata.substring(0, semicolon);
                if (!metadata.isBlank()) contentType = metadata;
                base64 = base64.substring(separator + 1);
            }
        }

        if (base64.isBlank()) {
            if (isLocalOnlyUri(doc.documentUrl)) {
                throw new IllegalArgumentException("The selected document exists only on this device. Please select it again so it can be uploaded to the backend.");
            }
            return;
        }

        try {
            byte[] bytes = Base64.getDecoder().decode(base64.replaceAll("\\s", ""));
            if (bytes.length == 0) throw new IllegalArgumentException("Selected document is empty.");
            if (bytes.length > maxFileSizeBytes) {
                throw new IllegalArgumentException("Document is too large. Maximum allowed size is " + (maxFileSizeBytes / 1024 / 1024) + " MB.");
            }

            Path root = bookingDocumentsRoot();
            Files.createDirectories(root);
            String extension = safeExtension(doc.fileName, contentType);
            String storedFileName = doc.documentId + "-" + UUID.randomUUID().toString().replace("-", "").substring(0, 12) + extension;
            Path target = root.resolve(storedFileName).normalize();
            if (!target.startsWith(root)) throw new IllegalArgumentException("Invalid booking document filename.");
            Files.write(target, bytes, StandardOpenOption.CREATE_NEW, StandardOpenOption.WRITE);

            doc.storedFileName = storedFileName;
            doc.contentType = contentType;
            doc.fileSizeBytes = (long) bytes.length;
            doc.size = bytes.length >= 1024 * 1024
                    ? String.format(Locale.ROOT, "%.2f MB", bytes.length / 1024.0 / 1024.0)
                    : Math.max(1, Math.round(bytes.length / 1024.0)) + " KB";
            doc.documentUrl = "/api/property/booking-documents/" + doc.documentId + "/content";
            if (contentType.toLowerCase(Locale.ROOT).startsWith("image/")) doc.previewImage = doc.documentUrl;
        } catch (IllegalArgumentException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new IllegalStateException("Unable to store booking document: " + ex.getMessage());
        }
    }

    private void deleteStoredBookingDocumentFile(BookingDocument doc) {
        if (doc == null || doc.storedFileName == null || doc.storedFileName.isBlank()) return;
        try {
            Path root = bookingDocumentsRoot();
            Path file = root.resolve(doc.storedFileName).normalize();
            if (file.startsWith(root)) Files.deleteIfExists(file);
        } catch (Exception ignored) {
            // Database deletion must not fail only because an old file is already missing.
        }
    }

    private Path bookingDocumentsRoot() {
        return Paths.get(clean(bookingDocumentsDir, "uploads/booking-documents")).toAbsolutePath().normalize();
    }

    private boolean isLocalOnlyUri(String value) {
        String uri = clean(value, "").toLowerCase(Locale.ROOT);
        return uri.startsWith("file:") || uri.startsWith("content:") || uri.startsWith("blob:") || uri.startsWith("ph:");
    }

    private String safeExtension(String fileName, String contentType) {
        String name = clean(fileName, "");
        int dot = name.lastIndexOf('.');
        if (dot >= 0 && dot < name.length() - 1) {
            String extension = name.substring(dot).toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9.]", "");
            if (extension.length() >= 2 && extension.length() <= 10) return extension;
        }
        String type = clean(contentType, "").toLowerCase(Locale.ROOT);
        if (type.contains("pdf")) return ".pdf";
        if (type.contains("png")) return ".png";
        if (type.contains("webp")) return ".webp";
        if (type.contains("gif")) return ".gif";
        if (type.contains("jpeg") || type.contains("jpg")) return ".jpg";
        return ".bin";
    }

    private String guessContentType(String fileName, String documentType) {
        String name = clean(fileName, "").toLowerCase(Locale.ROOT);
        String type = clean(documentType, "").toLowerCase(Locale.ROOT);
        if (name.endsWith(".pdf") || type.contains("pdf")) return "application/pdf";
        if (name.endsWith(".png") || type.contains("png")) return "image/png";
        if (name.endsWith(".webp") || type.contains("webp")) return "image/webp";
        if (name.endsWith(".gif") || type.contains("gif")) return "image/gif";
        if (name.endsWith(".jpg") || name.endsWith(".jpeg") || type.contains("jpg") || type.contains("jpeg") || type.contains("image")) return "image/jpeg";
        return "application/octet-stream";
    }

    private void fillPropertyFields(SiteVisitRequest visit, Map<String, Object> payload) {
        visit.ventureId = clean(first(payload, "ventureId"), "");
        visit.ventureName = clean(first(payload, "ventureName", "projectName"), "");
        visit.unitId = clean(first(payload, "unitId"), "");
        visit.unitNumber = clean(first(payload, "unitNumber", "unitNo"), "");
        if (!visit.unitId.isEmpty()) unitRepository.findByUnitId(visit.unitId).ifPresent(unit -> {
            if (visit.ventureId.isEmpty()) visit.ventureId = unit.ventureId;
            if (visit.ventureName.isEmpty()) visit.ventureName = unit.ventureName;
            if (visit.unitNumber.isEmpty()) visit.unitNumber = unit.unitNumber;
        });
    }

    private UserAccount currentUser(String authorization) {
        return authService.currentUserFromAuthorization(authorization);
    }

    private void requireOperationHead(UserAccount user) {
        if (!List.of(UserRole.OPERATION_HEAD, UserRole.MANAGING_DIRECTOR).contains(user.getRole())) {
            throw new AccessDeniedException("Only Operation Head or Managing Director can perform this action.");
        }
    }

    private void requireViewer(UserAccount user) {
        if (!List.of(UserRole.OPERATION_HEAD, UserRole.MANAGING_DIRECTOR, UserRole.SALES_MANAGER, UserRole.MARKETING_MANAGER, UserRole.TELE_CALLER_MANAGER, UserRole.ACCOUNTS_FINANCE).contains(user.getRole())) {
            throw new AccessDeniedException("You do not have access to this data.");
        }
    }

    private void requireFollowUpUser(UserAccount user) {
        requireViewer(user);
    }

    private Map<String, Object> ventureMapWithUnits(RealEstateVenture v) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", v.ventureId);
        map.put("ventureId", v.ventureId);
        map.put("name", v.name);
        map.put("title", v.title);
        map.put("type", v.type);
        map.put("category", v.category);
        map.put("layoutView", v.layoutView);
        map.put("location", v.location);
        map.put("rera", v.rera);
        map.put("status", v.status);
        map.put("description", v.description);
        map.put("layoutImage", v.layoutImage);
        map.put("images", fromJsonList(v.imagesJson));
        List<Map<String, Object>> units = unitRepository.findByVentureIdOrderByCreatedAtAsc(v.ventureId).stream().map(this::unitMap).collect(Collectors.toList());
        map.put("units", units);
        map.put("totalUnits", units.size());
        map.put("available", units.stream().filter(u -> isAvailable(String.valueOf(u.get("status")))).count());
        map.put("reserved", units.stream().filter(u -> String.valueOf(u.get("status")).equalsIgnoreCase("Reserved")).count());
        map.put("booked", units.stream().filter(u -> String.valueOf(u.get("status")).equalsIgnoreCase("Booked")).count());
        map.put("createdAt", v.createdAt);
        map.put("updatedAt", v.updatedAt);
        return map;
    }

    private Map<String, Object> unitMap(RealEstateUnit u) {
        releaseIfExpired(u);
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", u.unitId);
        map.put("unitId", u.unitId);
        map.put("ventureId", u.ventureId);
        map.put("ventureName", u.ventureName);
        map.put("unitType", u.unitType);
        map.put("type", u.unitType);
        map.put("unitNumber", u.unitNumber);
        map.put("unitNo", u.unitNumber);
        map.put("area", u.area);
        map.put("facing", u.facing);
        map.put("bhk", u.bhk);
        map.put("floor", u.floor);
        map.put("tower", u.tower);
        map.put("bedrooms", u.bedrooms);
        map.put("price", u.price);
        map.put("totalPropertyValue", u.price);
        map.put("tokenAmount", u.price == null ? BigDecimal.ZERO : u.price.multiply(new BigDecimal("0.10")).setScale(2, RoundingMode.HALF_UP));
        map.put("status", u.status);
        map.put("reservedUntil", u.reservedUntil);
        map.put("currentBookingId", u.currentBookingId);
        map.put("images", fromJsonList(u.imagesJson));
        map.put("createdAt", u.createdAt);
        map.put("updatedAt", u.updatedAt);
        return map;
    }

    private Map<String, Object> visitMap(SiteVisitRequest v) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", v.visitId);
        map.put("visitId", v.visitId);
        map.put("siteVisitId", v.visitId);
        map.put("customerId", v.customerUserId);
        map.put("customerName", v.customerName);
        map.put("name", v.customerName);
        map.put("phone", v.customerPhone);
        map.put("mobile", v.customerPhone);
        map.put("email", v.customerEmail);
        map.put("ventureId", v.ventureId);
        map.put("ventureName", v.ventureName);
        map.put("unitId", v.unitId);
        map.put("unitNumber", v.unitNumber);
        map.put("visitDate", v.visitDate);
        map.put("date", v.visitDate);
        map.put("timeSlot", v.timeSlot);
        map.put("slot", v.timeSlot);
        map.put("status", v.status);
        map.put("visitStatus", v.status);
        map.put("followUpStatus", v.followUpStatus);
        map.put("lastFollowUpBy", v.lastFollowUpBy);
        map.put("notes", v.notes);
        map.put("createdAt", v.createdAt);
        map.put("updatedAt", v.updatedAt);
        return map;
    }

    private Map<String, Object> bookingMap(PropertyBookingRequest b) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", b.bookingId);
        map.put("bookingId", b.bookingId);
        map.put("requestId", b.bookingId);
        map.put("reservationId", b.bookingId);
        map.put("customerId", b.customerUserId);
        map.put("customerName", b.customerName);
        map.put("name", b.customerName);
        map.put("phone", b.customerPhone);
        map.put("mobile", b.customerPhone);
        map.put("email", b.customerEmail);
        map.put("ventureId", b.ventureId);
        map.put("ventureName", b.ventureName);
        map.put("unitId", b.unitId);
        map.put("unitNumber", b.unitNumber);
        map.put("totalPropertyValue", b.totalPropertyValue);
        map.put("bookingAmount", b.tokenAmount);
        map.put("tenPercentAmount", b.tokenAmount);
        map.put("tokenAmount", b.tokenAmount);
        map.put("paidAmount", b.paidAmount);
        map.put("amount", b.paidAmount);
        map.put("collectedAmount", b.collectedAmount == null ? BigDecimal.ZERO : b.collectedAmount);
        map.put("acceptedAmount", b.collectedAmount == null ? BigDecimal.ZERO : b.collectedAmount);
        map.put("paymentMode", b.paymentMode);
        map.put("paymentMethod", b.paymentMode);
        map.put("paymentGateway", b.paymentGateway);
        map.put("gateway", b.paymentGateway);
        map.put("referenceNumber", b.referenceNumber);
        map.put("transactionId", b.referenceNumber);
        map.put("razorpayOrderId", b.razorpayOrderId);
        map.put("razorpayPaymentId", b.razorpayPaymentId);
        map.put("status", b.status);
        map.put("bookingStatus", b.status);
        map.put("paymentStatus", b.paymentStatus);
        boolean fullyPaid = "FULLY_PAID".equalsIgnoreCase(clean(b.paymentStatus, ""));
        map.put("fullPaymentStatus", fullyPaid ? "PAID" : "PENDING");
        map.put("balancePaymentStatus", fullyPaid ? "PAID" : "PENDING");
        map.put("totalPaymentStatus", fullyPaid ? "PAID" : "PENDING");
        map.put("totalAmountPaid", fullyPaid);
        map.put("fullAmountPaid", fullyPaid);
        map.put("fullPaidAmount", fullyPaid ? b.paidAmount : BigDecimal.ZERO);
        map.put("fullPaymentPaidAt", b.fullPaymentPaidAt);
        map.put("stage", stageFor(b.status));
        map.put("followUpStatus", b.followUpStatus);
        map.put("lastFollowUpBy", b.lastFollowUpBy);
        map.put("reservedUntil", b.reservedUntil);
        map.put("operationsApprovedAt", b.operationsApprovedAt);
        map.put("operationsApprovedBy", b.operationsApprovedBy);
        map.put("notes", b.notes);
        map.put("createdAt", b.createdAt);
        map.put("bookingDate", b.createdAt);
        map.put("updatedAt", b.updatedAt);
        return map;
    }

    private Map<String, Object> wishlistMap(WishlistItem w) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", w.wishlistId);
        map.put("wishlistId", w.wishlistId);
        map.put("customerId", w.customerUserId);
        map.put("customerEmail", w.customerEmail);
        map.put("ventureId", w.ventureId);
        map.put("ventureName", w.ventureName);
        map.put("unitId", w.unitId);
        map.put("unitNumber", w.unitNumber);
        map.put("createdAt", w.createdAt);
        return map;
    }

    private Map<String, Object> documentRequestMap(DocumentAccessRequest d) {
        Map<String, Object> map = new LinkedHashMap<>();
        String permission = normalizeDocumentPermission(d.accessType);
        map.put("id", d.requestId);
        map.put("requestId", d.requestId);
        map.put("bookingId", d.bookingId);
        map.put("documentId", d.documentId);
        map.put("requestType", clean(d.requestType, permission.equals("Download Allowed") ? "DOWNLOAD" : "VIEW"));
        map.put("customerId", d.customerUserId);
        map.put("customerName", d.customerName);
        map.put("email", d.customerEmail);
        map.put("customerEmail", d.customerEmail);
        map.put("ventureName", d.ventureName);
        map.put("unitNumber", d.unitNumber);
        map.put("accessType", permission);
        map.put("permission", permission);
        map.put("canDownload", permission.equals("Download Allowed") && isDocumentRequestApproved(d));
        map.put("status", d.status);
        map.put("approvalStatus", d.status);
        map.put("approvedBy", d.approvedBy);
        map.put("notes", d.notes);
        map.put("createdAt", d.createdAt);
        map.put("requestedAt", d.createdAt);
        map.put("updatedAt", d.updatedAt);
        return map;
    }

    private Map<String, Object> bookingDocumentMap(BookingDocument d, String approvalPermission) {
        Map<String, Object> map = new LinkedHashMap<>();
        String permission = normalizeDocumentPermission(approvalPermission != null ? approvalPermission : d.permission);
        map.put("id", d.documentId);
        map.put("documentId", d.documentId);
        map.put("bookingId", d.bookingId);
        map.put("customerId", d.customerUserId);
        map.put("customerName", d.customerName);
        map.put("customerEmail", d.customerEmail);
        map.put("ventureId", d.ventureId);
        map.put("ventureName", d.ventureName);
        map.put("unitId", d.unitId);
        map.put("unitNumber", d.unitNumber);
        map.put("title", d.title);
        map.put("name", d.title);
        map.put("subtitle", d.description);
        map.put("description", d.description);
        map.put("type", d.documentType);
        map.put("fileType", d.documentType);
        map.put("size", d.size);
        map.put("fileSize", d.size);
        map.put("fileName", d.fileName);
        map.put("contentType", d.contentType);
        map.put("fileSizeBytes", d.fileSizeBytes);
        map.put("storedOnBackend", d.storedFileName != null && !d.storedFileName.isBlank());
        map.put("url", d.documentUrl);
        map.put("fileUrl", d.documentUrl);
        map.put("documentUrl", d.documentUrl);
        map.put("uri", d.documentUrl);
        map.put("previewImage", d.previewImage);
        map.put("image", d.previewImage);
        map.put("permission", permission);
        map.put("accessPermission", permission);
        map.put("canDownload", permission.equals("Download Allowed"));
        map.put("status", d.status);
        map.put("uploadedBy", d.uploadedBy);
        map.put("uploadedAt", d.createdAt);
        map.put("createdAt", d.createdAt);
        map.put("updatedAt", d.updatedAt);
        return map;
    }

    private boolean isDocumentRequestApproved(DocumentAccessRequest d) {
        String status = clean(d.status, "").toUpperCase(Locale.ROOT);
        return status.equals("VIEW_ALLOWED") || status.equals("DOWNLOAD_ALLOWED") || status.equals("APPROVED");
    }

    private String normalizeDocumentPermission(String value) {
        String text = clean(value, "View Only").toLowerCase(Locale.ROOT);
        if (text.contains("download")) return "Download Allowed";
        return "View Only";
    }

    private void releaseIfExpired(RealEstateUnit unit) {
        if (unit != null && "Reserved".equalsIgnoreCase(unit.status) && unit.reservedUntil != null && unit.reservedUntil.isBefore(LocalDateTime.now())) {
            unit.status = "Available";
            unit.currentBookingId = null;
            unit.reservedUntil = null;
            unitRepository.save(unit);
        }
    }

    private boolean isAvailable(String status) {
        return status == null || status.equalsIgnoreCase("Available") || status.equalsIgnoreCase("Active");
    }

    private String stageFor(String status) {
        String value = clean(status, "").toUpperCase(Locale.ROOT);
        if (value.contains("BOOKED")) return "Confirmed";
        if (value.contains("REJECT")) return "Rejected";
        if (value.contains("RESERVED")) return "Operations Review";
        return "Operations Review";
    }

    private String appendNote(String oldNotes, String note, String by) {
        if (note == null || note.trim().isEmpty()) return clean(oldNotes, "");
        String line = "[" + LocalDateTime.now() + " - " + by + "] " + note.trim();
        return clean(oldNotes, "").isEmpty() ? line : oldNotes + "\n" + line;
    }

    private void requireOperationOrManager(UserAccount user) {
        requireViewer(user);
    }

    private String defaultUnitType(String ventureType) {
        String text = clean(ventureType, "").toLowerCase(Locale.ROOT);
        if (text.contains("flat") || text.contains("apartment")) return "Flat";
        if (text.contains("villa")) return "Villa";
        return "Plot";
    }

    private String defaultLayoutView(String ventureType) {
        String text = clean(ventureType, "").toLowerCase(Locale.ROOT);
        if (text.contains("flat") || text.contains("apartment")) return "Flats";
        if (text.contains("villa")) return "Villas";
        return "Plots";
    }

    private String clean(Object value, String fallback) {
        if (value == null) return fallback;
        String text = String.valueOf(value).trim();
        return text.isEmpty() || text.equals("null") ? fallback : text;
    }

    private Object first(Map<String, Object> payload, String... keys) {
        for (String key : keys) {
            if (payload.containsKey(key) && payload.get(key) != null) return payload.get(key);
        }
        return null;
    }

    private BigDecimal money(Object value) {
        try {
            String text = clean(value, "0").replace(",", "").replaceAll("[^0-9.]", "");
            if (text.isEmpty()) return BigDecimal.ZERO;
            return new BigDecimal(text).setScale(2, RoundingMode.HALF_UP);
        } catch (Exception ex) {
            return BigDecimal.ZERO;
        }
    }

    private List<String> listFrom(Object value) {
        if (value == null) return new ArrayList<>();
        if (value instanceof List<?>) return ((List<?>) value).stream().map(String::valueOf).collect(Collectors.toList());
        return new ArrayList<>(List.of(String.valueOf(value)));
    }

    private String toJson(List<String> list) {
        try { return objectMapper.writeValueAsString(list == null ? new ArrayList<>() : list); }
        catch (Exception ex) { return "[]"; }
    }

    private List<String> fromJsonList(String json) {
        try {
            if (json == null || json.trim().isEmpty()) return new ArrayList<>();
            return objectMapper.readValue(json, new TypeReference<List<String>>() {});
        } catch (Exception ex) {
            return new ArrayList<>();
        }
    }
}
