package com.smarthire.controller;

import com.smarthire.dto.ApplicationStatusRequest;
import com.smarthire.dto.JobRequest;
import com.smarthire.dto.JobResponse;
import com.smarthire.service.JobService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/recruiter/jobs")
public class RecruiterJobController {

    private final JobService jobService;

    public RecruiterJobController(JobService jobService) {
        this.jobService = jobService;
    }

    // Jobs posted by the logged-in recruiter
    @GetMapping
    public List<JobResponse> getMyJobs(Authentication authentication) {
        return jobService.getRecruiterJobs(authentication.getName());
    }

    // Post a new job
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public JobResponse createJob(
            @Valid @RequestBody JobRequest request,
            Authentication authentication) {
        return jobService.createJob(request, authentication.getName());
    }

    // Close or reopen a job: body {"status": "OPEN" | "CLOSED"}
    @PutMapping("/{jobId}/status")
    public JobResponse updateStatus(
            @PathVariable Long jobId,
            @Valid @RequestBody ApplicationStatusRequest request,
            Authentication authentication) {
        return jobService.updateJobStatus(
                jobId, request.status(), authentication.getName());
    }
}
