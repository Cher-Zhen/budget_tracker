package com.cherzhen.personalbudgettracker.service;

import com.cherzhen.personalbudgettracker.model.Category;
import com.cherzhen.personalbudgettracker.model.Transaction;
import com.cherzhen.personalbudgettracker.model.User;
import com.cherzhen.personalbudgettracker.repository.CategoryRepository;
import com.cherzhen.personalbudgettracker.repository.TransactionRepository;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.*;

@Service
public class PdfImportService {

    private final MistralClient mistralClient;
    private final TransactionRepository transactionRepository;
    private final CategoryRepository categoryRepository;
    private final ObjectMapper objectMapper;

    private static final List<DateTimeFormatter> DATE_FORMATS = List.of(
            DateTimeFormatter.ofPattern("yyyy-MM-dd"),
            DateTimeFormatter.ofPattern("dd/MM/yyyy"),
            DateTimeFormatter.ofPattern("MM/dd/yyyy"),
            DateTimeFormatter.ofPattern("dd-MM-yyyy"),
            DateTimeFormatter.ofPattern("d MMM yyyy", Locale.ENGLISH),
            DateTimeFormatter.ofPattern("MMM d, yyyy", Locale.ENGLISH)
    );

    private static final String EXTRACTION_PROMPT = """
            You are a financial data extraction tool. Analyze the following bank statement text \
            and extract every transaction.
            
            Return ONLY a JSON array. No explanation, no markdown, no code fences, no preamble.
            Each object must have exactly these fields:
            - "date": string in YYYY-MM-DD format
            - "description": string describing the transaction
            - "amount": positive number (no minus sign, no currency symbol, no commas)
            - "type": "INCOME" or "EXPENSE"
            - "category": one of: Food, Rent, Transport, Entertainment, Shopping, Utilities, Health, Salary, Freelance, Other
            
            If a row is not a transaction (headers, totals, balance lines, account info), skip it.
            If you cannot determine the type, infer from context (debits = EXPENSE, credits = INCOME).
            
            Bank statement text:
            """;

    public PdfImportService(MistralClient mistralClient,
                            TransactionRepository transactionRepository,
                            CategoryRepository categoryRepository) {
        this.mistralClient = mistralClient;
        this.transactionRepository = transactionRepository;
        this.categoryRepository = categoryRepository;
        this.objectMapper = new ObjectMapper();
    }

    /**
     * Extracts text from the PDF and sends it to Mistral to get structured transaction data.
     * Returns a preview list without saving.
     */
    public Map<String, Object> previewPdf(MultipartFile file) throws Exception {
        if (!mistralClient.isConfigured()) {
            throw new RuntimeException("Mistral API key not configured. Set MISTRAL_API_KEY environment variable.");
        }

        // Step 1: Extract text from PDF
        String pdfText = extractTextFromPdf(file);
        if (pdfText == null || pdfText.isBlank()) {
            throw new RuntimeException("Could not extract text from PDF. It may be a scanned image — try exporting as CSV from your bank instead.");
        }

        // Truncate if too long (Mistral has token limits)
        if (pdfText.length() > 15000) {
            pdfText = pdfText.substring(0, 15000);
        }

        // Step 2: Send to Mistral
        String prompt = EXTRACTION_PROMPT + pdfText;
        String response = mistralClient.chat(prompt);

        // Step 3: Parse the JSON response
        List<Map<String, Object>> transactions = parseMistralResponse(response);

        // Step 4: Validate and format for preview
        List<Map<String, Object>> preview = new ArrayList<>();
        List<String> errors = new ArrayList<>();

        for (int i = 0; i < transactions.size(); i++) {
            try {
                Map<String, Object> validated = validateTransaction(transactions.get(i));
                validated.put("rowIndex", i);
                preview.add(validated);
            } catch (Exception e) {
                errors.add("Item " + (i + 1) + ": " + e.getMessage());
            }
        }

        Map<String, Object> result = new HashMap<>();
        result.put("preview", preview);
        result.put("errors", errors);
        result.put("totalRows", transactions.size());
        return result;
    }

    /**
     * Actually imports the transactions after the user confirms the preview.
     * Re-extracts from the PDF to avoid needing to pass data back and forth.
     */
    public Map<String, Object> importPdf(MultipartFile file, User user) throws Exception {
        if (!mistralClient.isConfigured()) {
            throw new RuntimeException("Mistral API key not configured.");
        }

        String pdfText = extractTextFromPdf(file);
        if (pdfText.length() > 15000) {
            pdfText = pdfText.substring(0, 15000);
        }

        String prompt = EXTRACTION_PROMPT + pdfText;
        String response = mistralClient.chat(prompt);
        List<Map<String, Object>> transactions = parseMistralResponse(response);

        // Cache categories
        Map<String, Category> categoryCache = new HashMap<>();
        categoryRepository.findAll().forEach(c -> categoryCache.put(c.getName().toLowerCase(), c));

        List<Transaction> saved = new ArrayList<>();
        List<String> errors = new ArrayList<>();

        for (int i = 0; i < transactions.size(); i++) {
            try {
                Map<String, Object> validated = validateTransaction(transactions.get(i));

                Transaction t = new Transaction();
                t.setUser(user);
                t.setDescription((String) validated.get("description"));
                t.setAmount((BigDecimal) validated.get("amount"));
                t.setDate((LocalDate) validated.get("date"));
                t.setType((String) validated.get("type"));

                String categoryName = (String) validated.get("category");
                if (categoryName != null && !categoryName.isBlank()) {
                    Category cat = categoryCache.computeIfAbsent(
                            categoryName.toLowerCase(),
                            key -> categoryRepository.save(new Category(capitalize(categoryName)))
                    );
                    t.setCategory(cat);
                }

                saved.add(transactionRepository.save(t));
            } catch (Exception e) {
                errors.add("Item " + (i + 1) + ": " + e.getMessage());
            }
        }

        Map<String, Object> result = new HashMap<>();
        result.put("imported", saved.size());
        result.put("errors", errors);
        result.put("totalRows", transactions.size());
        return result;
    }

    /**
     * Extracts all text from a PDF file using PDFBox.
     */
    private String extractTextFromPdf(MultipartFile file) throws IOException {
        try (PDDocument document = Loader.loadPDF(file.getBytes())) {
            PDFTextStripper stripper = new PDFTextStripper();
            return stripper.getText(document);
        }
    }

    /**
     * Parses Mistral's response text as a JSON array of transactions.
     * Handles cases where Mistral wraps the JSON in markdown code fences.
     */
    private List<Map<String, Object>> parseMistralResponse(String response) {
        System.out.println("[MISTRAL RAW RESPONSE]: " + response.substring(0, Math.min(800, response.length())));

        String cleaned = response.trim();

        // Strip markdown code fences (```json ... ``` or ``` ... ```)
        if (cleaned.contains("```")) {
            // Extract content between the first ``` line and the last ```
            int start = cleaned.indexOf("```");
            int end = cleaned.lastIndexOf("```");
            if (start != end) {
                // Remove the opening fence (```json or ```)
                int afterFirstFence = cleaned.indexOf('\n', start);
                if (afterFirstFence == -1) afterFirstFence = start + 3;
                cleaned = cleaned.substring(afterFirstFence + 1, end).trim();
            } else {
                // Only one fence, just strip it
                cleaned = cleaned.replaceAll("```[a-z]*\\n?", "").replaceAll("\\n?```", "").trim();
            }
        }

        // Try to find the JSON array in the response
        int arrayStart = cleaned.indexOf('[');
        int arrayEnd = cleaned.lastIndexOf(']');
        if (arrayStart >= 0 && arrayEnd > arrayStart) {
            cleaned = cleaned.substring(arrayStart, arrayEnd + 1);
        }

        try {
            return objectMapper.readValue(cleaned, new TypeReference<List<Map<String, Object>>>() {});
        } catch (Exception e) {
            throw new RuntimeException("Failed to parse Mistral response as JSON: " + e.getMessage()
                    + "\n\nRaw response: " + response.substring(0, Math.min(500, response.length())));
        }
    }

    /**
     * Validates a single transaction map and converts fields to proper types.
     */
    private Map<String, Object> validateTransaction(Map<String, Object> raw) {
        Map<String, Object> validated = new HashMap<>();

        // Date
        Object dateObj = raw.get("date");
        if (dateObj == null) throw new RuntimeException("Missing date");
        validated.put("date", parseDate(String.valueOf(dateObj)));

        // Description
        Object descObj = raw.get("description");
        String description = descObj != null ? String.valueOf(descObj) : "Imported from PDF";
        validated.put("description", description.isBlank() ? "Imported from PDF" : description);

        // Amount
        Object amountObj = raw.get("amount");
        if (amountObj == null) throw new RuntimeException("Missing amount");
        BigDecimal amount = new BigDecimal(String.valueOf(amountObj).replaceAll("[^0-9.\\-]", "")).abs();
        validated.put("amount", amount);

        // Type
        Object typeObj = raw.get("type");
        String type = typeObj != null ? String.valueOf(typeObj).toUpperCase() : "EXPENSE";
        if (!type.equals("INCOME") && !type.equals("EXPENSE")) type = "EXPENSE";
        validated.put("type", type);

        // Category
        Object catObj = raw.get("category");
        String category = catObj != null ? String.valueOf(catObj) : "Other";
        validated.put("category", category.isBlank() ? "Other" : category);

        return validated;
    }

    private LocalDate parseDate(String dateStr) {
        dateStr = dateStr.trim();
        for (DateTimeFormatter fmt : DATE_FORMATS) {
            try {
                return LocalDate.parse(dateStr, fmt);
            } catch (DateTimeParseException ignored) {}
        }
        throw new RuntimeException("Cannot parse date: " + dateStr);
    }

    private String capitalize(String s) {
        if (s == null || s.isEmpty()) return s;
        return Character.toUpperCase(s.charAt(0)) + s.substring(1).toLowerCase();
    }
}
