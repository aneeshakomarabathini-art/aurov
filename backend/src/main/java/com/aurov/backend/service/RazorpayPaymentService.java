package com.aurov.backend.service;

import com.aurov.backend.entity.PaymentTransaction;
import com.aurov.backend.entity.PropertyBookingRequest;
import com.aurov.backend.entity.UserAccount;
import com.aurov.backend.enums.UserRole;
import com.aurov.backend.repository.PropertyBookingRequestRepository;
import com.aurov.backend.repository.UserAccountRepository;
import com.aurov.backend.util.EmailNormalizer;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;

@Service
public class RazorpayPaymentService {
    private static final String RAZORPAY_ORDER_URL  = "https://api.razorpay.com/v1/orders";
    private static final String RAZORPAY_PAYMENT_URL = "https://api.razorpay.com/v1/payments/";

    /**
     * Razorpay TEST accounts have a hard cap of ₹5,00,000 per transaction.
     * Real-estate booking amounts (e.g. ₹50L token) exceed this limit.
     * In test mode we always charge ₹1 (100 paise) to the gateway so the
     * full payment flow can be exercised without hitting the limit.
     * The real business amount is still stored in the database.
     */
    private static final long TEST_MODE_PAISE = 100L; // ₹1 in paise

    private final PropertyBookingRequestRepository bookingRepository;
    private final UserAccountRepository userRepository;
    private final AuthService authService;
    private final PaymentTransactionService paymentTransactionService;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;

    @Value("${razorpay.key-id:}")
    private String keyId;

    @Value("${razorpay.key-secret:}")
    private String keySecret;

    @Value("${razorpay.currency:INR}")
    private String currency;

    public RazorpayPaymentService(PropertyBookingRequestRepository bookingRepository,
                                  UserAccountRepository userRepository,
                                  AuthService authService,
                                  PaymentTransactionService paymentTransactionService,
                                  ObjectMapper objectMapper) {
        this.bookingRepository = bookingRepository;
        this.userRepository = userRepository;
        this.authService = authService;
        this.paymentTransactionService = paymentTransactionService;
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newHttpClient();
    }

    public Map<String, Object> configStatus() {
        String safeKeyId = configuredKeyId();
        String safeSecret = configuredKeySecret();
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("configured", !safeKeyId.isBlank() && !safeSecret.isBlank() && safeKeyId.startsWith("rzp_test_"));
        response.put("keyIdLoaded", !safeKeyId.isBlank());
        response.put("keySecretLoaded", !safeSecret.isBlank());
        response.put("keyIdMasked", maskKey(safeKeyId));
        response.put("currency", clean(currency, "INR").toUpperCase(Locale.ROOT));
        response.put("mode", safeKeyId.startsWith("rzp_test_") ? "TEST" : (safeKeyId.isBlank() ? "NOT_SET" : "INVALID_OR_LIVE_KEY"));
        return response;
    }

    @Transactional
    public Map<String, Object> createOrder(String authorization, Map<String, Object> payload) {
        ensureConfigured();

        UserAccount customer = currentUser(authorization);
        if (customer.getRole() != UserRole.CUSTOMER) {
            throw new IllegalArgumentException("Only customers can make Razorpay payments.");
        }

        String bookingId = clean(first(payload, "bookingId", "id", "reservationId", "requestId"), "");
        if (bookingId.isBlank()) {
            throw new IllegalArgumentException("Booking ID is required to create Razorpay order.");
        }

        PropertyBookingRequest booking = bookingRepository.findByBookingIdForUpdate(bookingId)
                .orElseThrow(() -> new IllegalArgumentException("Booking not found for Razorpay payment."));

        if (!belongsToCustomer(booking, customer)) {
            throw new IllegalArgumentException("You cannot pay for another customer's booking.");
        }

        BigDecimal rupees = calculatePayableAmount(booking);
        BigDecimal clientAmount = money(first(payload, "amount", "payableAmount", "paidAmount"));
        if (clientAmount.compareTo(BigDecimal.ZERO) > 0 && clientAmount.compareTo(rupees) != 0) {
            // Never trust a client-controlled amount. The backend-calculated value is authoritative.
            booking.notes = appendNote(booking.notes,
                    "Client requested ₹" + clientAmount.toPlainString() + " but backend payable amount is ₹" + rupees.toPlainString() + ". Backend amount was used.",
                    "Security");
        }

        long amountInPaise = rupees.multiply(new BigDecimal("100"))
                .setScale(0, RoundingMode.HALF_UP)
                .longValueExact();

        // Razorpay TEST accounts cap at ₹5,00,000. Real-estate amounts easily
        // exceed this, so we always send ₹1 to the gateway in test mode.
        // The full business amount is tracked in the database.
        boolean isTestMode = configuredKeyId().startsWith("rzp_test_");
        long gatewayPaise = isTestMode ? TEST_MODE_PAISE : amountInPaise;

        String receipt = "AUROV-" + booking.bookingId;
        Map<String, Object> orderPayload = new LinkedHashMap<>();
        orderPayload.put("amount", gatewayPaise);
        orderPayload.put("currency", clean(currency, "INR").toUpperCase(Locale.ROOT));
        orderPayload.put("receipt", receipt.length() > 40 ? receipt.substring(0, 40) : receipt);
        orderPayload.put("payment_capture", 1);
        orderPayload.put("notes", Map.of(
                "bookingId",    booking.bookingId,
                "customerName", clean(booking.customerName, customer.getFullName()),
                "ventureName",  clean(booking.ventureName, "Aurov Realty"),
                "unitNumber",   clean(booking.unitNumber, "")
        ));

        Map<String, Object> razorpayOrder = createRazorpayOrder(orderPayload);
        String razorpayOrderId = clean(razorpayOrder.get("id"), "");
        if (razorpayOrderId.isBlank()) {
            throw new IllegalStateException("Razorpay order created, but order id was not returned.");
        }

        booking.razorpayOrderId  = razorpayOrderId;
        booking.paymentGateway   = "RAZORPAY_TEST";
        booking.paymentMode      = "Razorpay";
        booking.paidAmount       = rupees;          // full business amount
        booking.referenceNumber  = razorpayOrderId;
        booking.collectedAmount  = BigDecimal.ZERO;
        booking.paymentStatus    = "RAZORPAY_ORDER_CREATED";
        String testNote = isTestMode
                ? " (TEST MODE: gateway charged ₹1 to bypass test-account limit; full amount tracked in DB)"
                : "";
        booking.notes = appendNote(
                booking.notes,
                "Razorpay test order created for ₹" + rupees.toPlainString() + "." + testNote
                        + " Amount will wait for Operations Head confirmation before collection.",
                "Customer"
        );
        bookingRepository.save(booking);
        PaymentTransaction transaction = paymentTransactionService.recordOrder(
                booking, rupees, clean(currency, "INR").toUpperCase(Locale.ROOT), razorpayOrderId);

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("transactionId",   transaction.transactionId);
        response.put("keyId",           configuredKeyId());
        response.put("orderId",         razorpayOrderId);
        response.put("razorpayOrderId", razorpayOrderId);
        response.put("amount",          rupees);          // full business amount shown in app
        response.put("amountInPaise",   gatewayPaise);    // actual paise sent to gateway
        response.put("currency",        orderPayload.get("currency"));
        response.put("bookingId",       booking.bookingId);
        response.put("customerName",    clean(booking.customerName, customer.getFullName()));
        response.put("customerEmail",   clean(booking.customerEmail, customer.getEmail()));
        response.put("customerPhone",   clean(booking.customerPhone, customer.getMobileNumber()));
        response.put("ventureName",     clean(booking.ventureName, "Aurov Realty"));
        response.put("unitNumber",      clean(booking.unitNumber, ""));
        response.put("gateway",         "RAZORPAY_TEST");
        response.put("testMode",        isTestMode);
        response.put("rawOrder",        razorpayOrder);
        return response;
    }

    @Transactional
    public Map<String, Object> verifyPayment(Map<String, Object> payload) {
        ensureConfigured();

        String orderId = clean(first(payload, "razorpay_order_id", "razorpayOrderId", "orderId"), "");
        String paymentId = clean(first(payload, "razorpay_payment_id", "razorpayPaymentId", "paymentId"), "");
        String signature = clean(first(payload, "razorpay_signature", "razorpaySignature", "signature"), "");

        if (orderId.isBlank() || paymentId.isBlank() || signature.isBlank()) {
            throw new IllegalArgumentException("Razorpay order id, payment id and signature are required.");
        }

        String expectedSignature = hmacSha256Hex(orderId + "|" + paymentId, configuredKeySecret());
        if (!constantTimeEquals(expectedSignature, signature)) {
            throw new IllegalArgumentException("Razorpay payment signature verification failed.");
        }

        PaymentTransaction transaction = paymentTransactionService.requireByExternalOrderId(orderId);
        PropertyBookingRequest booking = bookingRepository.findByBookingIdForUpdate(transaction.bookingId)
                .orElseThrow(() -> new IllegalArgumentException("Booking not found for Razorpay order."));

        Map<String, Object> gatewayPayment = fetchRazorpayPayment(paymentId);
        validateGatewayPayment(gatewayPayment, transaction, orderId, paymentId);

        PaymentTransaction saved = applyVerifiedPayment(booking, transaction, orderId, paymentId, signature, gatewayPayment);

        Map<String, Object> response = paymentStatusMap(booking);
        response.put("verified", true);
        response.put("transactionId", saved.transactionId);
        response.put("amount", saved.amount);
        response.put("currency", saved.currency);
        response.put("gatewayStatus", clean(gatewayPayment.get("status"), "captured"));
        return response;
    }


    private PaymentTransaction applyVerifiedPayment(PropertyBookingRequest booking,
                                                     PaymentTransaction transaction,
                                                     String orderId,
                                                     String paymentId,
                                                     String signature,
                                                     Map<String, Object> gatewayPayment) {
        booking.razorpayPaymentId = paymentId;
        booking.razorpaySignature = signature;
        booking.paymentGateway = "RAZORPAY_TEST";
        booking.paymentMode = "Razorpay";
        booking.referenceNumber = paymentId;
        booking.paidAmount = transaction.amount;
        booking.status = "PAYMENT_PAID_WAITING_OPERATIONS_CONFIRMATION";
        booking.paymentStatus = "WAIT_FOR_OPERATIONS_CONFIRMATION";
        booking.followUpStatus = "Wait for Operations Head confirmation";
        booking.collectedAmount = booking.collectedAmount == null ? BigDecimal.ZERO : booking.collectedAmount;
        booking.notes = appendNote(booking.notes,
                "Razorpay payment verified against the gateway. Payment ID: " + paymentId
                        + ", amount: ₹" + transaction.amount.toPlainString() + ". Waiting for Operations approval.",
                "Razorpay");
        bookingRepository.save(booking);
        return paymentTransactionService.markVerified(booking, orderId, paymentId, signature, true, null);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> checkoutData(String orderId) {
        ensureConfigured();
        PropertyBookingRequest booking = bookingRepository.findByRazorpayOrderId(orderId)
                .orElseThrow(() -> new IllegalArgumentException("Razorpay order not found."));

        PaymentTransaction transaction = paymentTransactionService.requireByExternalOrderId(orderId);
        BigDecimal rupees = transaction.amount == null ? BigDecimal.ZERO : transaction.amount;

        Map<String, Object> data = paymentStatusMap(booking);
        data.put("keyId", configuredKeyId());
        data.put("amountInPaise", rupees.multiply(new BigDecimal("100")).setScale(0, RoundingMode.HALF_UP).longValue());
        data.put("amount", rupees);
        data.put("currency", clean(currency, "INR").toUpperCase(Locale.ROOT));
        return data;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> orderStatus(String authorization, String orderId) {
        UserAccount customer = currentUser(authorization);
        PropertyBookingRequest booking = bookingRepository.findByRazorpayOrderId(orderId)
                .orElseThrow(() -> new IllegalArgumentException("Razorpay order not found."));
        if (customer.getRole() == UserRole.CUSTOMER && !belongsToCustomer(booking, customer)) {
            throw new IllegalArgumentException("You cannot view this payment status.");
        }
        return paymentStatusMap(booking);
    }

    public String buildCheckoutHtml(String orderId) {
        Map<String, Object> data = checkoutData(orderId);
        String json;
        try {
            json = objectMapper.writeValueAsString(data);
        } catch (Exception ex) {
            throw new IllegalStateException("Could not render Razorpay checkout page.");
        }

        return "<!doctype html>"
                + "<html><head><meta charset='utf-8'/>"
                + "<meta name='viewport' content='width=device-width,initial-scale=1'/>"
                + "<title>Aurov Razorpay Test Payment</title>"
                + "<script src='https://checkout.razorpay.com/v1/checkout.js'></script>"
                + "<style>body{font-family:Arial,sans-serif;background:#f6f8fc;margin:0;padding:24px;color:#10203f}"
                + ".card{max-width:520px;margin:40px auto;background:white;border-radius:18px;padding:24px;box-shadow:0 16px 40px rgba(7,51,127,.14)}"
                + ".logo{font-weight:800;color:#07337f;font-size:24px;margin-bottom:8px}.muted{color:#607089;line-height:1.5}.btn{border:0;border-radius:12px;padding:14px 18px;font-weight:800;background:#07337f;color:white;width:100%;font-size:16px;margin-top:14px}.ok{color:#159620}.err{color:#d93025}</style>"
                + "</head><body><div class='card'><div class='logo'>Aurov Realty</div>"
                + "<h2>Razorpay Test Payment</h2><p class='muted' id='summary'></p>"
                + "<button class='btn' id='payBtn'>Pay with Razorpay Test</button>"
                + "<p class='muted' id='message'>Use Razorpay test cards/UPI only. Do not use live keys for testing.</p></div>"
                + "<script>const data=" + json + ";"
                + "const fmt=(n)=>'₹'+Number(n||0).toLocaleString('en-IN');"
                + "document.getElementById('summary').textContent='Booking '+data.bookingId+' | '+(data.ventureName||'Aurov Realty')+' | Amount '+fmt(data.amount);"
                + "async function verify(resp){const r=await fetch('/api/payments/razorpay/verify',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(resp)});const j=await r.json().catch(()=>({}));if(!r.ok||j.success===false)throw new Error(j.message||'Verification failed');return j;}"
                + "function openCheckout(){const options={key:data.keyId,amount:data.amountInPaise,currency:data.currency,name:'Aurov Realty',description:'Test booking payment',order_id:data.orderId,prefill:{name:data.customerName||'',email:data.customerEmail||'',contact:data.customerPhone||''},theme:{color:'#07337F'},handler:async function(response){const msg=document.getElementById('message');msg.textContent='Verifying payment...';try{await verify(response);msg.className='ok';msg.textContent='Payment verified successfully. You can return to the app and refresh My Bookings.';}catch(e){msg.className='err';msg.textContent=e.message||'Payment verification failed.';}}};const rzp=new Razorpay(options);rzp.on('payment.failed',function(res){const msg=document.getElementById('message');msg.className='err';msg.textContent=res?.error?.description||'Payment failed/cancelled.';});rzp.open();}"
                + "document.getElementById('payBtn').onclick=openCheckout;setTimeout(openCheckout,500);</script>"
                + "</body></html>";
    }

    private Map<String, Object> createRazorpayOrder(Map<String, Object> orderPayload) {
        try {
            String requestJson = objectMapper.writeValueAsString(orderPayload);
            String basicAuth = Base64.getEncoder().encodeToString((configuredKeyId() + ":" + configuredKeySecret()).getBytes(StandardCharsets.UTF_8));

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(RAZORPAY_ORDER_URL))
                    .header("Content-Type", "application/json")
                    .header("Authorization", "Basic " + basicAuth)
                    .POST(HttpRequest.BodyPublishers.ofString(requestJson))
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            Map<String, Object> body = objectMapper.readValue(response.body(), Map.class);

            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                Object error = body.get("error");
                if (error instanceof Map<?, ?> errMap) {
                    throw new IllegalArgumentException(clean(errMap.get("description"), "Razorpay order creation failed."));
                }
                throw new IllegalArgumentException("Razorpay order creation failed. Status: " + response.statusCode());
            }

            return body;
        } catch (IllegalArgumentException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new IllegalStateException("Unable to create Razorpay order: " + ex.getMessage());
        }
    }

    private BigDecimal calculatePayableAmount(PropertyBookingRequest booking) {
        BigDecimal total = booking.totalPropertyValue == null ? BigDecimal.ZERO : booking.totalPropertyValue;
        BigDecimal token = booking.tokenAmount == null ? BigDecimal.ZERO : booking.tokenAmount;
        BigDecimal collected = booking.collectedAmount == null ? BigDecimal.ZERO : booking.collectedAmount;

        if (total.compareTo(BigDecimal.ZERO) > 0 && collected.compareTo(total) >= 0) {
            throw new IllegalArgumentException("This booking is already fully paid.");
        }

        BigDecimal payable;
        if (collected.compareTo(BigDecimal.ZERO) <= 0) {
            payable = token.compareTo(BigDecimal.ZERO) > 0
                    ? token
                    : total.multiply(new BigDecimal("0.10")).setScale(2, RoundingMode.HALF_UP);
        } else {
            payable = total.subtract(collected).setScale(2, RoundingMode.HALF_UP);
        }

        if (payable.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("No payable amount remains for this booking.");
        }
        return payable;
    }

    private Map<String, Object> fetchRazorpayPayment(String paymentId) {
        try {
            String basicAuth = Base64.getEncoder().encodeToString(
                    (configuredKeyId() + ":" + configuredKeySecret()).getBytes(StandardCharsets.UTF_8));
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(RAZORPAY_PAYMENT_URL + paymentId))
                    .header("Authorization", "Basic " + basicAuth)
                    .GET()
                    .build();
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            Map<String, Object> body = objectMapper.readValue(response.body(), Map.class);
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                Object error = body.get("error");
                if (error instanceof Map<?, ?> errMap) {
                    throw new IllegalArgumentException(clean(errMap.get("description"), "Unable to verify payment with Razorpay."));
                }
                throw new IllegalArgumentException("Unable to verify payment with Razorpay. Status: " + response.statusCode());
            }
            return body;
        } catch (IllegalArgumentException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new IllegalStateException("Unable to verify Razorpay payment: " + ex.getMessage());
        }
    }

    private void validateGatewayPayment(Map<String, Object> payment,
                                        PaymentTransaction transaction,
                                        String orderId,
                                        String paymentId) {
        String gatewayPaymentId = clean(payment.get("id"), "");
        String gatewayOrderId = clean(payment.get("order_id"), "");
        String gatewayCurrency = clean(payment.get("currency"), "").toUpperCase(Locale.ROOT);
        String gatewayStatus = clean(payment.get("status"), "").toLowerCase(Locale.ROOT);
        long gatewayAmount = numberLong(payment.get("amount"));
        long expectedAmount = transaction.amount.multiply(new BigDecimal("100"))
                .setScale(0, RoundingMode.HALF_UP).longValueExact();

        if (!paymentId.equals(gatewayPaymentId)) {
            throw new IllegalArgumentException("Razorpay payment ID does not match the gateway response.");
        }
        if (!orderId.equals(gatewayOrderId)) {
            throw new IllegalArgumentException("Razorpay payment does not belong to this order.");
        }
        if (gatewayAmount != expectedAmount) {
            // In TEST mode we intentionally send ₹1 to the gateway to bypass the
            // test-account max-amount limit. Accept TEST_MODE_PAISE as valid too.
            boolean testAmountMatch = configuredKeyId().startsWith("rzp_test_")
                    && gatewayAmount == TEST_MODE_PAISE;
            if (!testAmountMatch) {
                throw new IllegalArgumentException(
                        "Razorpay payment amount does not match the backend-calculated amount.");
            }
        }
        if (!clean(transaction.currency, "INR").equalsIgnoreCase(gatewayCurrency)) {
            throw new IllegalArgumentException("Razorpay payment currency does not match the order currency.");
        }
        if (!(gatewayStatus.equals("captured") || gatewayStatus.equals("authorized"))) {
            throw new IllegalArgumentException("Razorpay payment is not captured or authorized. Current status: " + gatewayStatus);
        }
    }

    private long numberLong(Object value) {
        if (value instanceof Number number) return number.longValue();
        try {
            return Long.parseLong(clean(value, "0"));
        } catch (Exception ignored) {
            return 0L;
        }
    }

    private UserAccount currentUser(String authorization) {
        return authService.currentUserFromAuthorization(authorization);
    }

    private boolean belongsToCustomer(PropertyBookingRequest booking, UserAccount customer) {
        if (booking.customerUserId != null && booking.customerUserId.equals(customer.getId())) return true;
        String bookingEmail = EmailNormalizer.normalize(booking.customerEmail);
        String customerEmail = EmailNormalizer.normalize(customer.getEmail());
        return !bookingEmail.isBlank() && bookingEmail.equals(customerEmail);
    }

    private void ensureConfigured() {
        String safeKeyId = configuredKeyId();
        String safeSecret = configuredKeySecret();
        if (safeKeyId.isBlank() || safeSecret.isBlank()) {
            throw new IllegalStateException("Razorpay test keys are not loaded. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in backend/.env, then restart backend. Open /api/payments/razorpay/config to check masked key status.");
        }
        if (!safeKeyId.startsWith("rzp_test_")) {
            throw new IllegalStateException("Use Razorpay TEST key only. RAZORPAY_KEY_ID should start with rzp_test_. Current loaded key: " + maskKey(safeKeyId));
        }
    }

    private String configuredKeyId() {
        return configClean(keyId);
    }

    private String configuredKeySecret() {
        return configClean(keySecret);
    }

    private String configClean(String value) {
        if (value == null) return "";
        String text = value.trim();
        if ((text.startsWith("\"") && text.endsWith("\"")) || (text.startsWith("'") && text.endsWith("'"))) {
            text = text.substring(1, text.length() - 1).trim();
        }
        return text;
    }

    private String maskKey(String value) {
        String safe = configClean(value);
        if (safe.isBlank()) return "NOT_SET";
        if (safe.length() <= 12) return safe.substring(0, Math.min(4, safe.length())) + "****";
        return safe.substring(0, 9) + "****" + safe.substring(safe.length() - 4);
    }

    private Map<String, Object> paymentStatusMap(PropertyBookingRequest booking) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("bookingId", booking.bookingId);
        map.put("orderId", booking.razorpayOrderId);
        map.put("razorpayOrderId", booking.razorpayOrderId);
        map.put("paymentId", booking.razorpayPaymentId);
        map.put("razorpayPaymentId", booking.razorpayPaymentId);
        map.put("gateway", booking.paymentGateway);
        map.put("paymentMode", booking.paymentMode);
        map.put("paymentStatus", booking.paymentStatus);
        map.put("status", booking.status);
        map.put("followUpStatus", booking.followUpStatus);
        map.put("referenceNumber", booking.referenceNumber);
        BigDecimal collected = booking.collectedAmount == null ? BigDecimal.ZERO : booking.collectedAmount;
        map.put("amount", booking.paidAmount);
        map.put("paidAmount", booking.paidAmount);
        map.put("acceptedAmount", collected);
        map.put("collectedAmount", collected);
        map.put("amountCollectionStatus", collected.compareTo(BigDecimal.ZERO) > 0 ? "Collected" : "Wait for confirmation");
        map.put("customerName", booking.customerName);
        map.put("customerEmail", booking.customerEmail);
        map.put("customerPhone", booking.customerPhone);
        map.put("ventureName", booking.ventureName);
        map.put("unitNumber", booking.unitNumber);
        map.put("updatedAt", booking.updatedAt);
        return map;
    }

    private String hmacSha256Hex(String data, String secret) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] raw = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder(raw.length * 2);
            for (byte b : raw) {
                hex.append(String.format("%02x", b));
            }
            return hex.toString();
        } catch (Exception ex) {
            throw new IllegalStateException("Could not verify Razorpay signature.");
        }
    }

    private boolean constantTimeEquals(String a, String b) {
        if (a == null || b == null) return false;
        byte[] first = a.getBytes(StandardCharsets.UTF_8);
        byte[] second = b.getBytes(StandardCharsets.UTF_8);
        if (first.length != second.length) return false;
        int result = 0;
        for (int i = 0; i < first.length; i++) {
            result |= first[i] ^ second[i];
        }
        return result == 0;
    }

    private String appendNote(String oldNotes, String note, String by) {
        if (note == null || note.trim().isEmpty()) return clean(oldNotes, "");
        String line = "[" + LocalDateTime.now() + " - " + by + "] " + note.trim();
        return clean(oldNotes, "").isEmpty() ? line : oldNotes + "\n" + line;
    }

    private String clean(Object value, String fallback) {
        if (value == null) return fallback;
        String text = String.valueOf(value).trim();
        return text.isEmpty() || text.equalsIgnoreCase("null") ? fallback : text;
    }

    private Object first(Map<String, Object> payload, String... keys) {
        if (payload == null) return null;
        for (String key : keys) {
            if (payload.containsKey(key) && payload.get(key) != null) return payload.get(key);
        }
        return null;
    }

    private BigDecimal money(Object value) {
        try {
            String text = clean(value, "0").replace(",", "").replaceAll("[^0-9.]", "");
            if (text.isBlank()) return BigDecimal.ZERO;
            return new BigDecimal(text).setScale(2, RoundingMode.HALF_UP);
        } catch (Exception ex) {
            return BigDecimal.ZERO;
        }
    }
}
