package com.cherzhen.personalbudgettracker.repository;

import com.cherzhen.personalbudgettracker.model.Budget;
import com.cherzhen.personalbudgettracker.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface BudgetRepository extends JpaRepository<Budget, Long> {
    List<Budget> findByUserAndMonth(User user, String month);
    Optional<Budget> findByUserAndCategory_IdAndMonth(User user, Long categoryId, String month);
}
