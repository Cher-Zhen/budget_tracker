package com.cherzhen.personalbudgettracker.service;

import com.cherzhen.personalbudgettracker.model.*;
import com.cherzhen.personalbudgettracker.repository.*;
import org.springframework.stereotype.Service;
import java.math.BigDecimal;
import java.util.*;

@Service
public class BudgetService {

    private final BudgetRepository budgetRepository;
    private final TransactionRepository transactionRepository;

    public BudgetService(BudgetRepository budgetRepository, TransactionRepository transactionRepository) {
        this.budgetRepository = budgetRepository;
        this.transactionRepository = transactionRepository;
    }

    public List<Budget> getUserBudgets(User user, String month) {
        return budgetRepository.findByUserAndMonth(user, month);
    }

    public Budget setBudget(User user, Long categoryId, BigDecimal limitAmount, String month) {
        Optional<Budget> existing = budgetRepository.findByUserAndCategory_IdAndMonth(user, categoryId, month);
        if (existing.isPresent()) {
            Budget budget = existing.get();
            budget.setLimitAmount(limitAmount);
            return budgetRepository.save(budget);
        }
        Category category = new Category();
        category.setId(categoryId);
        Budget budget = new Budget(user, category, limitAmount, month);
        return budgetRepository.save(budget);
    }

    public void deleteBudget(Long id) {
        budgetRepository.deleteById(id);
    }

    public List<Map<String, Object>> getBudgetProgress(User user, String month) {
        List<Budget> budgets = budgetRepository.findByUserAndMonth(user, month);
        List<Transaction> transactions = transactionRepository.findByUserAndMonth(user, month);

        Map<Long, BigDecimal> spentByCategory = new HashMap<>();
        for (Transaction t : transactions) {
            if ("EXPENSE".equals(t.getType()) && t.getCategory() != null) {
                Long catId = t.getCategory().getId();
                spentByCategory.merge(catId, t.getAmount(), BigDecimal::add);
            }
        }

        List<Map<String, Object>> progress = new ArrayList<>();
        for (Budget b : budgets) {
            BigDecimal spent = spentByCategory.getOrDefault(b.getCategory().getId(), BigDecimal.ZERO);
            BigDecimal limit = b.getLimitAmount();
            int percentage = limit.compareTo(BigDecimal.ZERO) > 0
                    ? spent.multiply(BigDecimal.valueOf(100)).divide(limit, 0, java.math.RoundingMode.HALF_UP).intValue()
                    : 0;

            Map<String, Object> entry = new LinkedHashMap<>();
            entry.put("budgetId", b.getId());
            entry.put("categoryId", b.getCategory().getId());
            entry.put("categoryName", b.getCategory().getName());
            entry.put("limit", limit);
            entry.put("spent", spent);
            entry.put("percentage", Math.min(percentage, 100));
            entry.put("overBudget", spent.compareTo(limit) > 0);
            entry.put("remaining", limit.subtract(spent));
            progress.add(entry);
        }
        return progress;
    }

    public Map<String, Object> getMonthlySummary(User user, String month) {
        List<Transaction> transactions = transactionRepository.findByUserAndMonth(user, month);

        BigDecimal totalIncome = BigDecimal.ZERO;
        BigDecimal totalExpense = BigDecimal.ZERO;
        Map<String, BigDecimal> expenseByCategory = new LinkedHashMap<>();

        for (Transaction t : transactions) {
            if ("INCOME".equals(t.getType())) {
                totalIncome = totalIncome.add(t.getAmount());
            } else {
                totalExpense = totalExpense.add(t.getAmount());
                String catName = t.getCategory() != null ? t.getCategory().getName() : "Uncategorized";
                expenseByCategory.merge(catName, t.getAmount(), BigDecimal::add);
            }
        }

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("month", month);
        summary.put("totalIncome", totalIncome);
        summary.put("totalExpense", totalExpense);
        summary.put("balance", totalIncome.subtract(totalExpense));
        summary.put("transactionCount", transactions.size());
        summary.put("expenseByCategory", expenseByCategory);
        return summary;
    }
}
