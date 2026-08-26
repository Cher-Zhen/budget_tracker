package com.cherzhen.personalbudgettracker.controller;

import com.cherzhen.personalbudgettracker.model.Budget;
import com.cherzhen.personalbudgettracker.model.User;
import com.cherzhen.personalbudgettracker.service.BudgetService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/budgets")
public class BudgetController {

    private final BudgetService budgetService;

    public BudgetController(BudgetService budgetService) {
        this.budgetService = budgetService;
    }

    @GetMapping
    public List<Budget> getBudgets(@AuthenticationPrincipal User user,
                                   @RequestParam String month) {
        return budgetService.getUserBudgets(user, month);
    }

    @PostMapping
    public Budget setBudget(@AuthenticationPrincipal User user,
                            @RequestBody Map<String, Object> body) {
        Long categoryId = Long.valueOf(body.get("categoryId").toString());
        BigDecimal limitAmount = new BigDecimal(body.get("limitAmount").toString());
        String month = body.get("month").toString();
        return budgetService.setBudget(user, categoryId, limitAmount, month);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteBudget(@PathVariable Long id) {
        budgetService.deleteBudget(id);
        return ResponseEntity.ok().build();
    }

    @GetMapping("/progress")
    public List<Map<String, Object>> getBudgetProgress(@AuthenticationPrincipal User user,
                                                       @RequestParam String month) {
        return budgetService.getBudgetProgress(user, month);
    }
}
