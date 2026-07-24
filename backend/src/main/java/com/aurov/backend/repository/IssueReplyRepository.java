package com.aurov.backend.repository;

import com.aurov.backend.entity.IssueReply;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface IssueReplyRepository extends JpaRepository<IssueReply, Long> {
    List<IssueReply> findByIssueIdOrderByCreatedAtAsc(String issueId);
}
