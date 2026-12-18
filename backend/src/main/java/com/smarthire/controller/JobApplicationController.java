package com.smarthire.controller;

import com.smarthire.entity.JobApplication;
import com.smarthire.service.JobApplicationService;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/applications")
public class JobApplicationController {

    private final JobApplicationService applicationService;

    public JobApplicationController(
            JobApplicationService applicationService) {
        this.applicationService = applicationService;
    }

    @PostMapping("/{jobId}")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> applyForJob(
            @PathVariable Long jobId,
            Authentication authentication) {

        JobApplication application =
                applicationService.applyForJob(
                        jobId, authentication.getName());

        Map<String, Object> response = new HashMap<>();
        response.put("message", "Application submitted successfully");
        response.put("applicationId", application.getId());
        response.put("jobId", application.getJob().getId());
        response.put("status", application.getStatus());

        return response;
    }

    @GetMapping("/my")
    public List<Map<String, Object>> getMyApplications(
            Authentication authentication) {

        return applicationService
                .getMyApplications(authentication.getName())
                .stream()
                .map(application -> {
                    Map<String, Object> item = new HashMap<>();
                    item.put("applicationId", application.getId());
                    item.put("jobId", application.getJob().getId());
                    item.put("title", application.getJob().getTitle());
                    item.put("company", application.getJob().getCompany());
                    item.put("location", application.getJob().getLocation());
                    item.put("status", application.getStatus());
                    item.put("appliedAt", application.getAppliedAt());
                    return item;
                })
                .toList();
    }
}
