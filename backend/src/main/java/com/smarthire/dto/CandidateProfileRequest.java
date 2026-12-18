package com.smarthire.dto;

public record CandidateProfileRequest(
        String phone,
        String location,
        String bio,
        String skills,
        String education,
        String experience,
        String resumeUrl
) {
}
