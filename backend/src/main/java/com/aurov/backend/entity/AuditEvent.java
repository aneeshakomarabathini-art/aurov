package com.aurov.backend.entity;
import jakarta.persistence.*;
import java.time.LocalDateTime;
@Entity
@Table(name="audit_events",indexes={@Index(name="idx_audit_actor_created",columnList="actor_user_id,created_at"),@Index(name="idx_audit_target",columnList="target_type,target_id"),@Index(name="idx_audit_action_created",columnList="action,created_at")})
public class AuditEvent {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
 @Column(name="actor_user_id") public Long actorUserId; @Column(name="actor_name",length=160) public String actorName; @Column(name="actor_role",length=60) public String actorRole;
 @Column(nullable=false,length=100) public String action; @Column(name="target_type",nullable=false,length=80) public String targetType; @Column(name="target_id",length=160) public String targetId;
 @Column(columnDefinition="TEXT") public String details; @Column(name="created_at",nullable=false) public LocalDateTime createdAt;
 @PrePersist public void prePersist(){createdAt=LocalDateTime.now();}
}
