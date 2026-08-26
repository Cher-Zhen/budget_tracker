package com.cherzhen.personalbudgettracker.config;

import com.cherzhen.personalbudgettracker.model.Category;
import com.cherzhen.personalbudgettracker.repository.CategoryRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class DataSeeder {

    @Bean
    CommandLineRunner seedCategories(CategoryRepository categoryRepository) {
        return args -> {
            if (categoryRepository.count() == 0) {
                String[] defaults = {"Food", "Rent", "Transport", "Entertainment", "Shopping", "Utilities", "Health", "Salary", "Freelance", "Other"};
                for (String name : defaults) {
                    categoryRepository.save(new Category(name));
                }
            }
        };
    }
}
