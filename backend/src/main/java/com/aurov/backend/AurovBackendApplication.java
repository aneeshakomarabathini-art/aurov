package com.aurov.backend;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class AurovBackendApplication {
    public static void main(String[] args) {
        SpringApplication.run(AurovBackendApplication.class, args);
    }
}
