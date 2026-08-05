package com.cherzhen.personalbudgettracker.repository;

import com.cherzhen.personalbudgettracker.model.User;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserRepository extends JpaRepository<User, Long> {
    User findByEmail(String email);
}