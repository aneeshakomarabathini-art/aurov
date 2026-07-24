package com.aurov.backend.repository;
import com.aurov.backend.entity.ManagerReport;import org.springframework.data.jpa.repository.JpaRepository;import java.util.*;
public interface ManagerReportRepository extends JpaRepository<ManagerReport,Long>{Optional<ManagerReport> findByReportId(String reportId);List<ManagerReport> findByDepartmentOrderByCreatedAtDesc(String department);List<ManagerReport> findByManagerUserIdOrderByCreatedAtDesc(Long managerUserId);List<ManagerReport> findAllByOrderByCreatedAtDesc();}
