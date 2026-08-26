package com.cherzhen.personalbudgettracker.service;

import com.cherzhen.personalbudgettracker.model.Category;
import com.cherzhen.personalbudgettracker.model.Transaction;
import com.cherzhen.personalbudgettracker.model.User;
import com.cherzhen.personalbudgettracker.repository.CategoryRepository;
import com.cherzhen.personalbudgettracker.repository.TransactionRepository;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.*;

@Service
public class CsvImportService {

    private final TransactionRepository transactionRepository;
    private final CategoryRepository categoryRepository;

    // Common date formats banks use in CSV exports
    private static final List<DateTimeFormatter> DATE_FORMATS = List.of(
            DateTimeFormatter.ofPattern("yyyy-MM-dd"),
            DateTimeFormatter.ofPattern("dd/MM/yyyy"),
            DateTimeFormatter.ofPattern("MM/dd/yyyy"),
            DateTimeFormatter.ofPattern("dd-MM-yyyy"),
            DateTimeFormatter.ofPattern("MM-dd-yyyy"),
            DateTimeFormatter.ofPattern("d/M/yyyy"),
            DateTimeFormatter.ofPattern("M/d/yyyy")
    );

    public CsvImportService(TransactionRepository transactionRepository,
                            CategoryRepository categoryRepository) {
        this.transactionRepository = transactionRepository;
        this.categoryRepository = categoryRepository;
    }

    /**
     * Parses the CSV and returns a preview list without saving — frontend shows this to user first.
     */
    public Map<String, Object> previewCsv(MultipartFile file, Map<String, String> columnMapping) throws Exception {
        List<Map<String, String>> rows = parseCsvRows(file);
        List<Map<String, Object>> preview = new ArrayList<>();
        List<String> errors = new ArrayList<>();

        for (int i = 0; i < rows.size(); i++) {
            Map<String, String> row = rows.get(i);
            try {
                Map<String, Object> parsed = parseRow(row, columnMapping);
                parsed.put("rowIndex", i);
                preview.add(parsed);
            } catch (Exception e) {
                errors.add("Row " + (i + 2) + ": " + e.getMessage()); // +2 for 1-based + header
            }
        }

        Map<String, Object> result = new HashMap<>();
        result.put("preview", preview);
        result.put("errors", errors);
        result.put("totalRows", rows.size());
        result.put("headers", rows.isEmpty() ? List.of() : new ArrayList<>(rows.get(0).keySet()));
        return result;
    }

    /**
     * Actually imports the transactions after the user has confirmed the preview.
     */
    public Map<String, Object> importCsv(MultipartFile file, Map<String, String> columnMapping, User user) throws Exception {
        List<Map<String, String>> rows = parseCsvRows(file);
        List<Transaction> saved = new ArrayList<>();
        List<String> errors = new ArrayList<>();

        // Cache categories by name to avoid repeated DB hits
        Map<String, Category> categoryCache = new HashMap<>();
        categoryRepository.findAll().forEach(c -> categoryCache.put(c.getName().toLowerCase(), c));

        for (int i = 0; i < rows.size(); i++) {
            Map<String, String> row = rows.get(i);
            try {
                Map<String, Object> parsed = parseRow(row, columnMapping);

                Transaction t = new Transaction();
                t.setUser(user);
                t.setDescription((String) parsed.get("description"));
                t.setAmount((BigDecimal) parsed.get("amount"));
                t.setDate((LocalDate) parsed.get("date"));
                t.setType((String) parsed.get("type"));

                // Find or create category
                String categoryName = (String) parsed.get("category");
                if (categoryName != null && !categoryName.isBlank()) {
                    Category cat = categoryCache.computeIfAbsent(
                            categoryName.toLowerCase(),
                            key -> {
                                Category newCat = new Category(capitalize(categoryName));
                                return categoryRepository.save(newCat);
                            }
                    );
                    t.setCategory(cat);
                }

                saved.add(transactionRepository.save(t));
            } catch (Exception e) {
                errors.add("Row " + (i + 2) + ": " + e.getMessage());
            }
        }

        Map<String, Object> result = new HashMap<>();
        result.put("imported", saved.size());
        result.put("errors", errors);
        result.put("totalRows", rows.size());
        return result;
    }

    /**
     * Reads the CSV file and returns rows as a list of {header -> value} maps.
     */
    private List<Map<String, String>> parseCsvRows(MultipartFile file) throws Exception {
        List<Map<String, String>> rows = new ArrayList<>();
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(file.getInputStream()))) {
            String headerLine = reader.readLine();
            if (headerLine == null) throw new RuntimeException("CSV file is empty");

            String[] headers = parseCsvLine(headerLine);
            String line;
            while ((line = reader.readLine()) != null) {
                if (line.isBlank()) continue;
                String[] values = parseCsvLine(line);
                Map<String, String> row = new LinkedHashMap<>();
                for (int i = 0; i < headers.length; i++) {
                    row.put(headers[i].trim(), i < values.length ? values[i].trim() : "");
                }
                rows.add(row);
            }
        }
        return rows;
    }

    /**
     * Given a row and column mapping, extracts and validates the transaction fields.
     * columnMapping example: {"date":"Date","description":"Description","amount":"Amount","type":"Type","category":"Category"}
     */
    private Map<String, Object> parseRow(Map<String, String> row, Map<String, String> columnMapping) {
        Map<String, Object> result = new HashMap<>();

        // Date
        String dateCol = columnMapping.get("date");
        String dateStr = dateCol != null ? row.get(dateCol) : null;
        if (dateStr == null || dateStr.isBlank()) throw new RuntimeException("Missing date value");
        result.put("date", parseDate(dateStr.trim()));

        // Description
        String descCol = columnMapping.get("description");
        String description = descCol != null ? row.getOrDefault(descCol, "") : "";
        result.put("description", description.isBlank() ? "Imported transaction" : description);

        // Amount — handle negative = expense, positive = income if no type column
        String amountCol = columnMapping.get("amount");
        String amountStr = amountCol != null ? row.get(amountCol) : null;
        if (amountStr == null || amountStr.isBlank()) throw new RuntimeException("Missing amount value");
        // Strip currency symbols and commas
        amountStr = amountStr.replaceAll("[^0-9.\\-]", "");
        BigDecimal amount = new BigDecimal(amountStr);

        // Type — can be explicit column or inferred from amount sign
        String typeCol = columnMapping.get("type");
        String type;
        if (typeCol != null && row.containsKey(typeCol) && !row.get(typeCol).isBlank()) {
            String rawType = row.get(typeCol).trim().toUpperCase();
            // Normalize common bank export labels
            if (rawType.contains("CREDIT") || rawType.contains("INCOME") || rawType.contains("IN")) {
                type = "INCOME";
            } else {
                type = "EXPENSE";
            }
        } else {
            // Infer from sign: negative = expense
            type = amount.compareTo(BigDecimal.ZERO) < 0 ? "EXPENSE" : "INCOME";
        }
        result.put("type", type);
        result.put("amount", amount.abs()); // always store positive

        // Category (optional)
        String categoryCol = columnMapping.get("category");
        String category = categoryCol != null ? row.getOrDefault(categoryCol, "") : "";
        result.put("category", category.isBlank() ? "Other" : category);

        return result;
    }

    private LocalDate parseDate(String dateStr) {
        for (DateTimeFormatter fmt : DATE_FORMATS) {
            try {
                return LocalDate.parse(dateStr, fmt);
            } catch (DateTimeParseException ignored) {}
        }
        throw new RuntimeException("Cannot parse date '" + dateStr + "' — try format yyyy-MM-dd");
    }

    /**
     * Handles quoted CSV fields (e.g., "Smith, John" stays as one field).
     */
    private String[] parseCsvLine(String line) {
        List<String> fields = new ArrayList<>();
        StringBuilder current = new StringBuilder();
        boolean inQuotes = false;

        for (int i = 0; i < line.length(); i++) {
            char c = line.charAt(i);
            if (c == '"') {
                if (inQuotes && i + 1 < line.length() && line.charAt(i + 1) == '"') {
                    current.append('"');
                    i++;
                } else {
                    inQuotes = !inQuotes;
                }
            } else if (c == ',' && !inQuotes) {
                fields.add(current.toString());
                current = new StringBuilder();
            } else {
                current.append(c);
            }
        }
        fields.add(current.toString());
        return fields.toArray(new String[0]);
    }

    private String capitalize(String s) {
        if (s == null || s.isEmpty()) return s;
        return Character.toUpperCase(s.charAt(0)) + s.substring(1).toLowerCase();
    }
}
