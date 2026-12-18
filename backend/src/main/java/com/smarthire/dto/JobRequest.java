package com.smarthire.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record JobRequest(

    @NotBlank(message = "Job title is required")
    @Size(max = 200, message = "Job title must be at most 200 characters")
    String title,

    @NotBlank(message = "Company name is required")
    @Size(max = 200, message = "Company name must be at most 200 characters")
    String company,

    @NotBlank(message = "Job description is required")
    @Size(max = 2000,
          message = "Description must be at most 2000 characters")
    String description,

    @Size(max = 200, message = "Location must be at most 200 characters")
    String location,

    @Size(max = 100, message = "Job type must be at most 100 characters")
    String jobType,

    @Size(max = 100, message = "Salary must be at most 100 characters")
    String salary
) {
}
