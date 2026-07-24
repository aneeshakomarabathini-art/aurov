package com.aurov.backend.entity;
import jakarta.persistence.*;import java.time.*;
@Entity
@Table(name="manager_reports",indexes={@Index(name="idx_manager_reports_department_created",columnList="department,created_at"),@Index(name="idx_manager_reports_manager",columnList="manager_user_id,created_at"),@Index(name="idx_manager_reports_period",columnList="period_type,report_date")})
public class ManagerReport {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id; @Column(name="report_id",nullable=false,unique=true,length=90) public String reportId;
 @Column(name="manager_user_id",nullable=false) public Long managerUserId; @Column(name="manager_name",nullable=false,length=160) public String managerName; @Column(name="manager_role",nullable=false,length=60) public String managerRole;
 @Column(nullable=false,length=40) public String department; @Column(name="period_type",nullable=false,length=20) public String periodType; @Column(name="report_date",nullable=false) public LocalDate reportDate;
 @Column(nullable=false,length=220) public String title; @Column(columnDefinition="TEXT") public String summary;
 @Column(name="original_file_name",nullable=false,length=255) public String originalFileName; @Column(name="stored_file_name",nullable=false,unique=true,length=255) public String storedFileName;
 @Column(name="mime_type",nullable=false,length=120) public String mimeType; @Column(name="file_size",nullable=false) public Long fileSize; @Column(name="file_path",nullable=false,length=700) public String filePath;
 @Column(nullable=false,length=30) public String status; @Column(name="created_at",nullable=false) public LocalDateTime createdAt; @Column(name="updated_at",nullable=false) public LocalDateTime updatedAt; @Version @Column(nullable=false) public Long version;
 @PrePersist public void prePersist(){LocalDateTime now=LocalDateTime.now();createdAt=now;updatedAt=now;} @PreUpdate public void preUpdate(){updatedAt=LocalDateTime.now();}
}
