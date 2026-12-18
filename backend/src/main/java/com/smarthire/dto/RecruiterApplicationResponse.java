package com.smarthire.dto;

import java.time.LocalDateTime;

public record RecruiterApplicationResponse(
        Long applicationId,
        Long jobId,
        String jobTitle,
        String company,
        String status,
        LocalDateTime appliedAt,
        String candidateName,
        String candidateEmail,
        String phone,
        String location,
        String bio,
        String skills,
        String education,
        String experience,
        String resumeUrl
) {
}
