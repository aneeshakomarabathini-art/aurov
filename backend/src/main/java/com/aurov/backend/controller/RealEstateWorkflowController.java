package com.aurov.backend.controller;

import com.aurov.backend.response.ApiResponse;
import com.aurov.backend.service.RealEstateWorkflowService;
import org.springframework.core.io.Resource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/property")
public class RealEstateWorkflowController {
    private final RealEstateWorkflowService service;

    public RealEstateWorkflowController(RealEstateWorkflowService service) {
        this.service = service;
    }

    @GetMapping("/ventures")
    public ApiResponse<List<Map<String, Object>>> ventures() {
        return ApiResponse.success("Ventures fetched successfully", service.publicVentures());
    }

    @GetMapping("/ventures/{ventureId}")
    public ApiResponse<Map<String, Object>> ventureDetails(@PathVariable String ventureId) {
        return ApiResponse.success("Venture details fetched successfully", service.ventureDetails(ventureId));
    }

    @PostMapping("/ventures")
    public ApiResponse<Map<String, Object>> createVenture(@RequestHeader("Authorization") String authorization,
                                                          @RequestBody Map<String, Object> payload) {
        return ApiResponse.success("Venture created successfully", service.createVenture(authorization, payload));
    }

    @PatchMapping("/ventures/{ventureId}")
    public ApiResponse<Map<String, Object>> updateVenture(@RequestHeader("Authorization") String authorization,
                                                          @PathVariable String ventureId,
                                                          @RequestBody Map<String, Object> payload) {
        return ApiResponse.success("Venture updated successfully", service.updateVenture(authorization, ventureId, payload));
    }

    @PostMapping("/ventures/{ventureId}/units")
    public ApiResponse<Map<String, Object>> createUnit(@RequestHeader("Authorization") String authorization,
                                                       @PathVariable String ventureId,
                                                       @RequestBody Map<String, Object> payload) {
        return ApiResponse.success("Unit created successfully", service.createUnit(authorization, ventureId, payload));
    }

    @PostMapping("/ventures/{ventureId}/units/bulk")
    public ApiResponse<List<Map<String, Object>>> createUnits(@RequestHeader("Authorization") String authorization,
                                                               @PathVariable String ventureId,
                                                               @RequestBody List<Map<String, Object>> payloads) {
        return ApiResponse.success("Units created successfully", service.createUnits(authorization, ventureId, payloads));
    }

    @PatchMapping("/units/{unitId}")
    public ApiResponse<Map<String, Object>> updateUnit(@RequestHeader("Authorization") String authorization,
                                                       @PathVariable String unitId,
                                                       @RequestBody Map<String, Object> payload) {
        return ApiResponse.success("Unit updated successfully", service.updateUnit(authorization, unitId, payload));
    }

    @PostMapping("/site-visits")
    public ApiResponse<Map<String, Object>> createSiteVisit(@RequestHeader("Authorization") String authorization,
                                                            @RequestBody Map<String, Object> payload) {
        return ApiResponse.success("Site visit booked successfully", service.createSiteVisit(authorization, payload));
    }

    @GetMapping("/site-visits/all")
    public ApiResponse<List<Map<String, Object>>> allSiteVisits(@RequestHeader("Authorization") String authorization) {
        return ApiResponse.success("Site visits fetched successfully", service.allSiteVisits(authorization));
    }

    @GetMapping("/site-visits/my")
    public ApiResponse<List<Map<String, Object>>> mySiteVisits(@RequestHeader("Authorization") String authorization) {
        return ApiResponse.success("My site visits fetched successfully", service.mySiteVisits(authorization));
    }

    @PatchMapping("/site-visits/{visitId}/follow-up")
    public ApiResponse<Map<String, Object>> updateSiteVisit(@RequestHeader("Authorization") String authorization,
                                                            @PathVariable String visitId,
                                                            @RequestBody Map<String, Object> payload) {
        return ApiResponse.success("Site visit follow-up updated successfully", service.updateSiteVisitFollowUp(authorization, visitId, payload));
    }

    @PostMapping("/bookings/token-reserve")
    public ApiResponse<Map<String, Object>> reserveProperty(@RequestHeader("Authorization") String authorization,
                                                            @RequestBody Map<String, Object> payload) {
        return ApiResponse.success("Property reserved for 24 hours with 10% token", service.reserveProperty(authorization, payload));
    }

    @GetMapping("/bookings/all")
    public ApiResponse<List<Map<String, Object>>> allBookings(@RequestHeader("Authorization") String authorization) {
        return ApiResponse.success("Bookings fetched successfully", service.allBookings(authorization));
    }

    @GetMapping("/bookings/my")
    public ApiResponse<List<Map<String, Object>>> myBookings(@RequestHeader("Authorization") String authorization) {
        return ApiResponse.success("My bookings fetched successfully", service.myBookings(authorization));
    }

    @PatchMapping("/bookings/{bookingId}/follow-up")
    public ApiResponse<Map<String, Object>> updateBookingFollowUp(@RequestHeader("Authorization") String authorization,
                                                                  @PathVariable String bookingId,
                                                                  @RequestBody Map<String, Object> payload) {
        return ApiResponse.success("Booking follow-up updated successfully", service.updateBookingFollowUp(authorization, bookingId, payload));
    }

    @PatchMapping("/bookings/{bookingId}/approve")
    public ApiResponse<Map<String, Object>> approveBooking(@RequestHeader("Authorization") String authorization,
                                                          @PathVariable String bookingId,
                                                          @RequestBody(required = false) Map<String, Object> payload) {
        return ApiResponse.success("Booking approved successfully", service.approveBooking(authorization, bookingId, payload == null ? Map.of() : payload));
    }

    @PatchMapping("/bookings/{bookingId}/reject")
    public ApiResponse<Map<String, Object>> rejectBooking(@RequestHeader("Authorization") String authorization,
                                                         @PathVariable String bookingId,
                                                         @RequestBody(required = false) Map<String, Object> payload) {
        return ApiResponse.success("Booking rejected and unit released", service.rejectBooking(authorization, bookingId, payload == null ? Map.of() : payload));
    }

    @PatchMapping("/bookings/{bookingId}/full-payment")
    public ApiResponse<Map<String, Object>> markFullPayment(@RequestHeader("Authorization") String authorization,
                                                            @PathVariable String bookingId,
                                                            @RequestBody(required = false) Map<String, Object> payload) {
        return ApiResponse.success("Full payment saved successfully", service.markFullPayment(authorization, bookingId, payload == null ? Map.of() : payload));
    }



    @PostMapping("/bookings/{bookingId}/documents")
    public ApiResponse<Map<String, Object>> addBookingDocument(@RequestHeader("Authorization") String authorization,
                                                               @PathVariable String bookingId,
                                                               @RequestBody Map<String, Object> payload) {
        return ApiResponse.success("Booking document uploaded successfully", service.addBookingDocument(authorization, bookingId, payload));
    }

    @GetMapping("/bookings/{bookingId}/documents")
    public ApiResponse<List<Map<String, Object>>> bookingDocuments(@RequestHeader("Authorization") String authorization,
                                                                   @PathVariable String bookingId) {
        return ApiResponse.success("Booking documents fetched successfully", service.bookingDocuments(authorization, bookingId));
    }

    @GetMapping("/booking-documents/all")
    public ApiResponse<List<Map<String, Object>>> allBookingDocuments(@RequestHeader("Authorization") String authorization) {
        return ApiResponse.success("Booking documents fetched successfully", service.allBookingDocuments(authorization));
    }

    @GetMapping("/booking-documents/my")
    public ApiResponse<List<Map<String, Object>>> myBookingDocuments(@RequestHeader("Authorization") String authorization) {
        return ApiResponse.success("My booking documents fetched successfully", service.myBookingDocuments(authorization));
    }

    @GetMapping("/booking-documents/{documentId}/content")
    public ResponseEntity<Resource> bookingDocumentContent(@RequestHeader("Authorization") String authorization,
                                                            @PathVariable String documentId,
                                                            @RequestParam(defaultValue = "false") boolean download) {
        RealEstateWorkflowService.BookingDocumentContent content = service.bookingDocumentContent(authorization, documentId, download);
        MediaType mediaType;
        try {
            mediaType = MediaType.parseMediaType(content.contentType());
        } catch (Exception ignored) {
            mediaType = MediaType.APPLICATION_OCTET_STREAM;
        }
        return ResponseEntity.ok()
                .contentType(mediaType)
                .contentLength(content.size())
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        (download ? ContentDisposition.attachment() : ContentDisposition.inline()).filename(content.fileName()).build().toString())
                .header(HttpHeaders.CACHE_CONTROL, "private, max-age=300")
                .body(content.resource());
    }

    @GetMapping("/booking-documents/saved/my")
    public ApiResponse<List<Map<String, Object>>> mySavedBookingDocuments(@RequestHeader("Authorization") String authorization) {
        return ApiResponse.success("Saved booking documents fetched successfully", service.mySavedBookingDocuments(authorization));
    }

    @PostMapping("/booking-documents/{documentId}/save")
    public ApiResponse<Map<String, Object>> saveBookingDocument(@RequestHeader("Authorization") String authorization,
                                                                 @PathVariable String documentId) {
        return ApiResponse.success("Booking document saved successfully", service.saveBookingDocument(authorization, documentId));
    }

    @DeleteMapping("/booking-documents/{documentId}/save")
    public ApiResponse<Map<String, Object>> unsaveBookingDocument(@RequestHeader("Authorization") String authorization,
                                                                   @PathVariable String documentId) {
        return ApiResponse.success("Booking document removed from saved documents", service.unsaveBookingDocument(authorization, documentId));
    }

    @PatchMapping("/booking-documents/{documentId}")
    public ApiResponse<Map<String, Object>> updateBookingDocumentPermission(@RequestHeader("Authorization") String authorization,
                                                                            @PathVariable String documentId,
                                                                            @RequestBody(required = false) Map<String, Object> payload) {
        return ApiResponse.success("Booking document permission updated", service.updateBookingDocumentPermission(authorization, documentId, payload == null ? Map.of() : payload));
    }

    @DeleteMapping("/booking-documents/{documentId}")
    public ApiResponse<Map<String, Object>> deleteBookingDocument(@RequestHeader("Authorization") String authorization,
                                                                  @PathVariable String documentId) {
        return ApiResponse.success("Booking document deleted", service.deleteBookingDocument(authorization, documentId));
    }


    @PostMapping("/wishlist/toggle")
    public ApiResponse<Map<String, Object>> toggleWishlist(@RequestHeader("Authorization") String authorization,
                                                           @RequestBody Map<String, Object> payload) {
        return ApiResponse.success("Wishlist updated successfully", service.toggleWishlist(authorization, payload));
    }

    @GetMapping("/wishlist/my")
    public ApiResponse<List<Map<String, Object>>> myWishlist(@RequestHeader("Authorization") String authorization) {
        return ApiResponse.success("Wishlist fetched successfully", service.myWishlist(authorization));
    }

    @PostMapping("/document-requests")
    public ApiResponse<Map<String, Object>> requestDocumentAccess(@RequestHeader("Authorization") String authorization,
                                                                  @RequestBody Map<String, Object> payload) {
        return ApiResponse.success("Document access request sent successfully", service.requestDocumentAccess(authorization, payload));
    }

    @GetMapping("/document-requests/admin")
    public ApiResponse<List<Map<String, Object>>> adminDocumentRequests(@RequestHeader("Authorization") String authorization) {
        return ApiResponse.success("Document requests fetched successfully", service.adminDocumentRequests(authorization));
    }

    @GetMapping("/document-requests/my")
    public ApiResponse<List<Map<String, Object>>> myDocumentRequests(@RequestHeader("Authorization") String authorization) {
        return ApiResponse.success("My document requests fetched successfully", service.myDocumentRequests(authorization));
    }

    @PatchMapping("/document-requests/{requestId}/approve")
    public ApiResponse<Map<String, Object>> approveDocumentRequest(@RequestHeader("Authorization") String authorization,
                                                                  @PathVariable String requestId,
                                                                  @RequestBody(required = false) Map<String, Object> payload) {
        return ApiResponse.success("Document request approved", service.approveDocumentRequest(authorization, requestId, payload == null ? Map.of() : payload));
    }

    @PatchMapping("/document-requests/{requestId}/reject")
    public ApiResponse<Map<String, Object>> rejectDocumentRequest(@RequestHeader("Authorization") String authorization,
                                                                 @PathVariable String requestId,
                                                                 @RequestBody(required = false) Map<String, Object> payload) {
        return ApiResponse.success("Document request rejected", service.rejectDocumentRequest(authorization, requestId, payload == null ? Map.of() : payload));
    }
}
