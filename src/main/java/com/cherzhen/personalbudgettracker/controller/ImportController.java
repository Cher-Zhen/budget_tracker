package com.cherzhen.personalbudgettracker.controller;

import com.cherzhen.personalbudgettracker.model.User;
import com.cherzhen.personalbudgettracker.service.CsvImportService;
import com.cherzhen.personalbudgettracker.service.PdfImportService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.Map;

@RestController
@RequestMapping("/api/import")
public class ImportController {

    private final CsvImportService csvImportService;
    private final PdfImportService pdfImportService;

    public ImportController(CsvImportService csvImportService, PdfImportService pdfImportService) {
        this.csvImportService = csvImportService;
        this.pdfImportService = pdfImportService;
    }

    /**
     * Step 1: Upload CSV and get a preview of parsed rows + detected headers.
     * The frontend uses this to show the user what will be imported and let them
     * adjust the column mapping if needed.
     */
    @PostMapping("/csv/preview")
    public ResponseEntity<Map<String, Object>> previewCsv(
            @RequestParam("file") MultipartFile file,
            @RequestParam("dateCol") String dateCol,
            @RequestParam("descCol") String descCol,
            @RequestParam("amountCol") String amountCol,
            @RequestParam(value = "typeCol", required = false) String typeCol,
            @RequestParam(value = "categoryCol", required = false) String categoryCol) {
        try {
            Map<String, String> columnMapping = buildMapping(dateCol, descCol, amountCol, typeCol, categoryCol);
            Map<String, Object> result = csvImportService.previewCsv(file, columnMapping);
            return ResponseEntity.ok(result);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    /**
     * Step 2: Actually import the transactions after user confirms the preview.
     */
    @PostMapping("/csv/confirm")
    public ResponseEntity<Map<String, Object>> importCsv(
            @AuthenticationPrincipal User user,
            @RequestParam("file") MultipartFile file,
            @RequestParam("dateCol") String dateCol,
            @RequestParam("descCol") String descCol,
            @RequestParam("amountCol") String amountCol,
            @RequestParam(value = "typeCol", required = false) String typeCol,
            @RequestParam(value = "categoryCol", required = false) String categoryCol) {
        try {
            Map<String, String> columnMapping = buildMapping(dateCol, descCol, amountCol, typeCol, categoryCol);
            Map<String, Object> result = csvImportService.importCsv(file, columnMapping, user);
            return ResponseEntity.ok(result);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    /**
     * Convenience endpoint: upload CSV and get back just its headers,
     * so the frontend can render the column mapping dropdowns.
     */
    @PostMapping("/csv/headers")
    public ResponseEntity<Map<String, Object>> getCsvHeaders(@RequestParam("file") MultipartFile file) {
        try {
            Map<String, Object> result = csvImportService.previewCsv(file, Map.of());
            return ResponseEntity.ok(Map.of("headers", result.get("headers")));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    private Map<String, String> buildMapping(String dateCol, String descCol, String amountCol,
                                              String typeCol, String categoryCol) {
        Map<String, String> mapping = new java.util.HashMap<>();
        if (dateCol != null && !dateCol.isBlank()) mapping.put("date", dateCol);
        if (descCol != null && !descCol.isBlank()) mapping.put("description", descCol);
        if (amountCol != null && !amountCol.isBlank()) mapping.put("amount", amountCol);
        if (typeCol != null && !typeCol.isBlank()) mapping.put("type", typeCol);
        if (categoryCol != null && !categoryCol.isBlank()) mapping.put("category", categoryCol);
        return mapping;
    }

    // ─── PDF Import (LLM-powered) ─────────────────────────────────────────────

    /**
     * Step 1: Upload PDF and get a preview of AI-extracted transactions.
     * This sends the PDF text to Mistral for structured extraction.
     */
    @PostMapping("/pdf/preview")
    public ResponseEntity<Map<String, Object>> previewPdf(@RequestParam("file") MultipartFile file) {
        try {
            Map<String, Object> result = pdfImportService.previewPdf(file);
            return ResponseEntity.ok(result);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    /**
     * Step 2: Actually import the transactions after user confirms.
     */
    @PostMapping("/pdf/confirm")
    public ResponseEntity<Map<String, Object>> importPdf(
            @AuthenticationPrincipal User user,
            @RequestParam("file") MultipartFile file) {
        try {
            Map<String, Object> result = pdfImportService.importPdf(file, user);
            return ResponseEntity.ok(result);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }
}
