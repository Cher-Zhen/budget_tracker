package com.cherzhen.personalbudgettracker.controller;

import com.cherzhen.personalbudgettracker.model.Category;
import com.cherzhen.personalbudgettracker.model.Transaction;
import com.cherzhen.personalbudgettracker.model.User;
import com.cherzhen.personalbudgettracker.repository.CategoryRepository;
import com.cherzhen.personalbudgettracker.service.BudgetService;
import com.cherzhen.personalbudgettracker.service.TransactionService;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.io.PrintWriter;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/transactions")
public class TransactionController {

    private final TransactionService transactionService;
    private final BudgetService budgetService;
    private final CategoryRepository categoryRepository;

    public TransactionController(TransactionService transactionService, BudgetService budgetService,
                                 CategoryRepository categoryRepository) {
        this.transactionService = transactionService;
        this.budgetService = budgetService;
        this.categoryRepository = categoryRepository;
    }

    @GetMapping
    public List<Transaction> getUserTransactions(@AuthenticationPrincipal User user) {
        return transactionService.getUserTransactions(user);
    }

    @PostMapping
    public Transaction addTransaction(@AuthenticationPrincipal User user,
                                      @RequestBody Transaction transaction) {
        transaction.setUser(user);
        if (transaction.getCategory() != null && transaction.getCategory().getId() != null) {
            Category category = categoryRepository.findById(transaction.getCategory().getId())
                    .orElseThrow(() -> new RuntimeException("Category not found"));
            transaction.setCategory(category);
        }
        return transactionService.addTransaction(transaction);
    }

    @PutMapping("/{id}")
    public Transaction updateTransaction(@PathVariable Long id,
                                         @RequestBody Transaction updated) {
        return transactionService.updateTransaction(id, updated);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteTransaction(@PathVariable Long id) {
        transactionService.deleteTransaction(id);
        return ResponseEntity.ok().build();
    }

    @GetMapping("/export")
    public void exportCsv(@AuthenticationPrincipal User user,
                          @RequestParam(required = false) String month,
                          HttpServletResponse response) throws Exception {
        response.setContentType("text/csv");
        response.setHeader("Content-Disposition", "attachment; filename=transactions.csv");

        List<Transaction> transactions = transactionService.getUserTransactions(user);
        if (month != null) {
            transactions = transactions.stream()
                    .filter(t -> t.getDate() != null && t.getDate().toString().startsWith(month))
                    .toList();
        }

        PrintWriter writer = response.getWriter();
        writer.println("Date,Description,Type,Category,Amount");
        for (Transaction t : transactions) {
            writer.printf("%s,%s,%s,%s,%s%n",
                    t.getDate(),
                    escapeCsv(t.getDescription()),
                    t.getType(),
                    t.getCategory() != null ? escapeCsv(t.getCategory().getName()) : "",
                    t.getAmount());
        }
        writer.flush();
    }

    @GetMapping("/recurring")
    public List<Transaction> getRecurringTransactions(@AuthenticationPrincipal User user) {
        return transactionService.getRecurringTransactions(user);
    }

    @GetMapping("/summary")
    public Map<String, Object> getMonthlySummary(@AuthenticationPrincipal User user,
                                                  @RequestParam String month) {
        return budgetService.getMonthlySummary(user, month);
    }

    private String escapeCsv(String value) {
        if (value == null) return "";
        if (value.contains(",") || value.contains("\"") || value.contains("\n")) {
            return "\"" + value.replace("\"", "\"\"") + "\"";
        }
        return value;
    }
}
