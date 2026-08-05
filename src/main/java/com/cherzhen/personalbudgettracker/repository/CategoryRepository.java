package com.cherzhen.personalbudgettracker.repository;

import com.cherzhen.personalbudgettracker.model.Category;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CategoryRepository extends JpaRepository<Category, Long> {
}