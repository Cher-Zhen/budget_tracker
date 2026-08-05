package com.cherzhen.personalbudgettracker.repository;

import com.cherzhen.personalbudgettracker.model.Transaction;
import com.cherzhen.personalbudgettracker.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface TransactionRepository extends JpaRepository<Transaction, Long> {
    List<Transaction> findByUser(User user);
}