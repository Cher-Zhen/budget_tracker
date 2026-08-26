package com.cherzhen.personalbudgettracker.repository;

import com.cherzhen.personalbudgettracker.model.Transaction;
import com.cherzhen.personalbudgettracker.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;

public interface TransactionRepository extends JpaRepository<Transaction, Long> {
    List<Transaction> findByUser(User user);

    @Query("SELECT t FROM Transaction t WHERE t.user = :user AND FUNCTION('TO_CHAR', t.date, 'YYYY-MM') = :month")
    List<Transaction> findByUserAndMonth(@Param("user") User user, @Param("month") String month);

    List<Transaction> findByUserAndRecurring(User user, boolean recurring);
}
