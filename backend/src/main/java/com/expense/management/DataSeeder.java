package com.expense.management;

import com.expense.management.model.AppUser;
import com.expense.management.model.Category;
import com.expense.management.model.BankAccount;
import com.expense.management.repository.AppUserRepository;
import com.expense.management.repository.CategoryRepository;
import com.expense.management.repository.BankAccountRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import java.util.List;

@Configuration
public class DataSeeder {
    @Bean
    CommandLineRunner initDatabase(AppUserRepository userRepository, CategoryRepository categoryRepository, BankAccountRepository bankAccountRepository) {
        return args -> {
            if (userRepository.count() == 0) {
                AppUser me = userRepository.save(new AppUser(null, "Me (Harish)", "harish@example.com"));
                userRepository.save(new AppUser(null, "John", "john@example.com"));
                userRepository.save(new AppUser(null, "Alice", "alice@example.com"));
                
                if (bankAccountRepository.count() == 0) {
                    bankAccountRepository.save(new BankAccount(null, me, "Chase Checking", true, new java.math.BigDecimal("1500.00")));
                    bankAccountRepository.save(new BankAccount(null, me, "Amex Credit Card", false, new java.math.BigDecimal("500.00")));
                }
            }
            if (categoryRepository.count() == 0) {
                categoryRepository.saveAll(List.of(
                    new Category(null, "Groceries"),
                    new Category(null, "Utilities"),
                    new Category(null, "Rent"),
                    new Category(null, "Entertainment"),
                    new Category(null, "Dining"),
                    new Category(null, "Transport"),
                    new Category(null, "Health"),
                    new Category(null, "Other")
                ));
            }
        };
    }
}
