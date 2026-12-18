package com.smarthire.dto;

import com.smarthire.entity.Job;

import java.time.LocalDateTime;

public record JobResponse(
        Long id,
        String title,
        String description,
        String company,
        String location,
        String jobType,
        String salary,
        String status,
        LocalDateTime createdAt,
        Long applicationCount
) {

    // Public view (no applicant count)
    public static JobResponse from(Job job) {
        return from(job, null);
    }

    public static JobResponse from(Job job, Long applicationCount) {
        return new JobResponse(
                job.getId(),
                job.getTitle(),
                job.getDescription(),
                job.getCompany(),
                job.getLocation(),
                job.getJobType(),
                job.getSalary(),
                job.getStatus(),
                job.getCreatedAt(),
                applicationCount
        );
    }
}
