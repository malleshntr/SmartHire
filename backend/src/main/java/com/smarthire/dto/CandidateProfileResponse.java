package com.smarthire.dto;

public record CandidateProfileResponse(
        Long id,
        String phone,
        String location,
        String bio,
        String skills,
        String education,
        String experience,
        String resumeUrl
) {
}
