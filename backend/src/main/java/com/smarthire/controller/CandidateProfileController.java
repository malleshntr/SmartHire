package com.smarthire.controller;

import com.smarthire.dto.CandidateProfileRequest;
import com.smarthire.dto.CandidateProfileResponse;
import com.smarthire.service.CandidateProfileService;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/candidate/profile")
public class CandidateProfileController {

    private final CandidateProfileService profileService;

    public CandidateProfileController(
            CandidateProfileService profileService) {
        this.profileService = profileService;
    }

    @GetMapping
    public ResponseEntity<CandidateProfileResponse> getProfile(
            Authentication authentication) {
        return ResponseEntity.ok(
                profileService.getProfile(
                        authentication.getName()));
    }

    @PutMapping
    public ResponseEntity<CandidateProfileResponse> saveProfile(
            Authentication authentication,
            @RequestBody CandidateProfileRequest request) {
        return ResponseEntity.ok(
                profileService.saveProfile(
                        authentication.getName(), request));
    }
}
