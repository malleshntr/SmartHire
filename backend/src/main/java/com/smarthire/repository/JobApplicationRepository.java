package com.smarthire.repository;

import com.smarthire.entity.JobApplication;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface JobApplicationRepository
        extends JpaRepository<JobApplication, Long> {

    boolean existsByJobIdAndUserId(Long jobId, Long userId);

    List<JobApplication> findByUserIdOrderByAppliedAtDesc(Long userId);

    Optional<JobApplication> findByJobIdAndUserId(Long jobId, Long userId);

    // All applications received for jobs posted by one recruiter
    List<JobApplication> findByJobPostedByIdOrderByAppliedAtDesc(
            Long recruiterId);

    long countByJobId(Long jobId);
}
