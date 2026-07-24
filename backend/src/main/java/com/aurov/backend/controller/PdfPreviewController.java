package com.aurov.backend.controller;

import com.aurov.backend.dto.PdfPreviewRequest;
import com.aurov.backend.entity.ManagerReport;
import com.aurov.backend.response.ApiResponse;
import com.aurov.backend.service.ManagerReportService;
import com.aurov.backend.service.RealEstateWorkflowService;
import com.aurov.backend.service.SalesWorkService;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.rendering.ImageType;
import org.apache.pdfbox.rendering.PDFRenderer;
import org.springframework.http.HttpHeaders;
import org.springframework.web.bind.annotation.*;

import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.stream.ImageOutputStream;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.time.Instant;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@RestController
@RequestMapping("/api/pdf-preview")
public class PdfPreviewController {
    private static final int DEFAULT_MAX_PAGES = 15;
    private static final int HARD_MAX_PAGES = 20;
    private static final int MAX_PDF_BYTES = 30 * 1024 * 1024;
    private static final float RENDER_DPI = 100f;
    private static final float JPEG_QUALITY = 0.78f;
    private static final Pattern BOOKING_DOCUMENT = Pattern.compile("(?:^|/)api/property/booking-documents/([^/?#]+)/content(?:[?#].*)?$");
    private static final Pattern ASSIGNMENT_PDF = Pattern.compile("(?:^|/)api/sales-work/assignments/([^/?#]+)/pdf(?:[?#].*)?$");
    private static final Pattern SUBMISSION_PDF = Pattern.compile("(?:^|/)api/sales-work/submissions/([^/?#]+)/pdf(?:[?#].*)?$");
    private static final Pattern MANAGER_REPORT_PDF = Pattern.compile("(?:^|/)api/manager-reports/([^/?#]+)/content(?:[?#].*)?$");

    private final RealEstateWorkflowService workflowService;
    private final SalesWorkService salesWorkService;
    private final ManagerReportService managerReportService;

    public PdfPreviewController(RealEstateWorkflowService workflowService,
                                SalesWorkService salesWorkService,
                                ManagerReportService managerReportService) {
        this.workflowService = workflowService;
        this.salesWorkService = salesWorkService;
        this.managerReportService = managerReportService;
    }

    @PostMapping("/render")
    public ApiResponse<Map<String, Object>> renderPdf(
            @RequestBody PdfPreviewRequest request,
            @RequestHeader(HttpHeaders.AUTHORIZATION) String authorization
    ) {
        try {
            byte[] pdfBytes = loadAuthorizedPdfBytes(request, authorization);
            return ApiResponse.success("PDF preview generated successfully", renderPdfBytes(pdfBytes, safeMaxPages(request)));
        } catch (Exception error) {
            return ApiResponse.error(cleanMessage(error));
        }
    }

    private byte[] loadAuthorizedPdfBytes(PdfPreviewRequest request, String authorization) throws IOException {
        String base64 = trim(request == null ? null : request.getBase64());
        String url = trim(request == null ? null : request.getUrl());
        if (!base64.isEmpty()) return decodePdfBase64(base64);
        if (url.toLowerCase(Locale.ROOT).startsWith("data:application/pdf;base64,")) {
            return decodePdfBase64(url.substring(url.indexOf(',') + 1));
        }
        if (url.isEmpty()) throw new IOException("PDF URL is missing.");

        Matcher bookingMatcher = BOOKING_DOCUMENT.matcher(url);
        if (bookingMatcher.find()) {
            return readLimited(workflowService.bookingDocumentContent(authorization, bookingMatcher.group(1), false).resource().getInputStream());
        }
        Matcher assignmentMatcher = ASSIGNMENT_PDF.matcher(url);
        if (assignmentMatcher.find()) {
            return readLimited(salesWorkService.assignmentPdf(authorization, assignmentMatcher.group(1)).resource().getInputStream());
        }
        Matcher submissionMatcher = SUBMISSION_PDF.matcher(url);
        if (submissionMatcher.find()) {
            return readLimited(salesWorkService.submissionPdf(authorization, submissionMatcher.group(1)).resource().getInputStream());
        }
        Matcher managerReportMatcher = MANAGER_REPORT_PDF.matcher(url);
        if (managerReportMatcher.find()) {
            ManagerReport report = managerReportService.requireAccessible(authorization, managerReportMatcher.group(1));
            return readLimited(managerReportService.resource(report).getInputStream());
        }
        throw new IOException("Unsupported PDF source. This AUROV PDF route is not enabled for in-app preview.");
    }

    private Map<String, Object> renderPdfBytes(byte[] pdfBytes, int maxPages) throws IOException {
        if (pdfBytes == null || pdfBytes.length == 0) throw new IOException("PDF file is empty.");
        if (pdfBytes.length > MAX_PDF_BYTES) throw new IOException("PDF file is too large for mobile preview. Maximum allowed size is 30 MB.");
        try (PDDocument document = PDDocument.load(new ByteArrayInputStream(pdfBytes))) {
            if (document.isEncrypted()) throw new IOException("This PDF is password protected and cannot be previewed inside the app.");
            int totalPages = document.getNumberOfPages();
            int renderCount = Math.min(totalPages, maxPages);
            PDFRenderer renderer = new PDFRenderer(document);
            List<Map<String, Object>> pages = new ArrayList<>();
            for (int index = 0; index < renderCount; index++) {
                BufferedImage image = renderer.renderImageWithDPI(index, RENDER_DPI, ImageType.RGB);
                byte[] imageBytes = toJpegBytes(image);
                Map<String, Object> page = new LinkedHashMap<>();
                page.put("pageNumber", index + 1);
                page.put("width", image.getWidth());
                page.put("height", image.getHeight());
                page.put("mimeType", "image/jpeg");
                page.put("base64", Base64.getEncoder().encodeToString(imageBytes));
                pages.add(page);
                image.flush();
            }
            Map<String, Object> output = new LinkedHashMap<>();
            output.put("pageCount", totalPages);
            output.put("renderedPages", renderCount);
            output.put("truncated", totalPages > renderCount);
            output.put("pages", pages);
            output.put("generatedAt", Instant.now().toString());
            return output;
        }
    }

    private byte[] toJpegBytes(BufferedImage image) throws IOException {
        Iterator<ImageWriter> writers = ImageIO.getImageWritersByFormatName("jpg");
        if (!writers.hasNext()) {
            ByteArrayOutputStream fallback = new ByteArrayOutputStream();
            ImageIO.write(image, "jpg", fallback);
            return fallback.toByteArray();
        }
        ImageWriter writer = writers.next();
        try (ByteArrayOutputStream output = new ByteArrayOutputStream(); ImageOutputStream ios = ImageIO.createImageOutputStream(output)) {
            writer.setOutput(ios);
            ImageWriteParam param = writer.getDefaultWriteParam();
            if (param.canWriteCompressed()) {
                param.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
                param.setCompressionQuality(JPEG_QUALITY);
            }
            writer.write(null, new IIOImage(image, null, null), param);
            return output.toByteArray();
        } finally {
            writer.dispose();
        }
    }

    private byte[] readLimited(InputStream input) throws IOException {
        try (InputStream source = input; ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[8192];
            int total = 0;
            int read;
            while ((read = source.read(buffer)) != -1) {
                total += read;
                if (total > MAX_PDF_BYTES) throw new IOException("PDF file is too large for mobile preview. Maximum allowed size is 30 MB.");
                output.write(buffer, 0, read);
            }
            return output.toByteArray();
        }
    }

    private byte[] decodePdfBase64(String value) throws IOException {
        try {
            byte[] bytes = Base64.getDecoder().decode(trim(value).replaceAll("\\s+", ""));
            if (bytes.length > MAX_PDF_BYTES) throw new IOException("PDF file is too large for mobile preview. Maximum allowed size is 30 MB.");
            return bytes;
        } catch (IllegalArgumentException error) {
            throw new IOException("Invalid PDF base64 data.");
        }
    }

    private int safeMaxPages(PdfPreviewRequest request) {
        int requested = request != null && request.getMaxPages() != null ? request.getMaxPages() : DEFAULT_MAX_PAGES;
        return requested <= 0 ? DEFAULT_MAX_PAGES : Math.min(requested, HARD_MAX_PAGES);
    }

    private String trim(String value) { return value == null ? "" : value.trim(); }
    private String cleanMessage(Exception error) {
        String message = error == null ? "Unable to preview PDF." : error.getMessage();
        return message == null || message.isBlank() ? "Unable to preview PDF." : message;
    }
}
