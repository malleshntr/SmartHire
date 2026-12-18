package com.smarthire.dto;

import jakarta.validation.constraints.NotBlank;

public record ApplicationStatusRequest(

    @NotBlank(message = "Status is required")
    String status
) {
}
