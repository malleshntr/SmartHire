package com.smarthire.controller;

import com.smarthire.dto.ApplicationStatusRequest;
import com.smarthire.dto.RecruiterApplicationResponse;
import com.smarthire.service.JobApplicationService;
import jakarta.validation.Valid;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/recruiter/applications")
public class RecruiterApplicationController {

    private final JobApplicationService applicationService;

    public RecruiterApplicationController(
            JobApplicationService applicationService) {
        this.applicationService = applicationService;
    }

    // All applications received for the recruiter's jobs
    @GetMapping
    public List<RecruiterApplicationResponse> getApplications(
            Authentication authentication) {
        return applicationService.getApplicationsForRecruiter(
                authentication.getName());
    }

    // Take action: SHORTLISTED, INTERVIEW, HIRED, REJECTED
    @PutMapping("/{applicationId}/status")
    public RecruiterApplicationResponse updateStatus(
            @PathVariable Long applicationId,
            @Valid @RequestBody ApplicationStatusRequest request,
            Authentication authentication) {
        return applicationService.updateApplicationStatus(
                applicationId, request.status(), authentication.getName());
    }
}
