package com.smarthire.controller;

import com.smarthire.dto.LoginRequest;
import com.smarthire.dto.RegisterRequest;
import com.smarthire.entity.AppUser;
import com.smarthire.repository.AppUserRepository;
import com.smarthire.service.JwtService;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.core.Authentication;

import java.util.Locale;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AppUserRepository userRepository;
    private final BCryptPasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthController(
            AppUserRepository userRepository,
            BCryptPasswordEncoder passwordEncoder,
            JwtService jwtService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    @PostMapping("/register")
    public ResponseEntity<Map<String, String>> register(
            @Valid @RequestBody RegisterRequest request) {

        String email = request.email()
                .trim().toLowerCase(Locale.ROOT);

        if (userRepository.existsByEmail(email)) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of(
                        "message",
                        "An account with this email already exists"));
        }

        AppUser user = new AppUser();
        user.setFullName(request.fullName().trim());
        user.setEmail(email);
        String role = request.role() == null || request.role().isBlank()
                ? "CANDIDATE"
                : request.role().trim().toUpperCase(Locale.ROOT);
        if (!role.equals("CANDIDATE") && !role.equals("RECRUITER")) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message",
                        "Role must be CANDIDATE or RECRUITER"));
        }
        user.setRole(role);
        user.setPasswordHash(
                passwordEncoder.encode(request.password()));

        userRepository.save(user);

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(Map.of(
                    "message", "Registration successful",
                    "email", user.getEmail()));
    }

    @PostMapping("/login")
    public ResponseEntity<Map<String, Object>> login(
            @Valid @RequestBody LoginRequest request) {

        String email = request.email()
                .trim().toLowerCase(Locale.ROOT);

        var optionalUser = userRepository.findByEmail(email);

        if (optionalUser.isEmpty()
                || !passwordEncoder.matches(
                    request.password(),
                    optionalUser.get().getPasswordHash())) {

            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of(
                        "message",
                        "Invalid email or password"));
        }

        AppUser user = optionalUser.get();

        String token = jwtService.generateToken(
                user.getEmail(), user.getRole());

        return ResponseEntity.ok(Map.of(
                "message", "Login successful",
                "token", token,
                "tokenType", "Bearer",
                "expiresIn", jwtService.getExpirationSeconds(),
                "user", Map.of(
                    "id", user.getId(),
                    "fullName", user.getFullName(),
                    "email", user.getEmail(),
                    "role", user.getRole()
                )
        ));
}
        @GetMapping("/me")
        public ResponseEntity<Map<String, Object>> getCurrentUser(
        Authentication authentication) {

        String email = authentication.getName();

        var optionalUser = userRepository.findByEmail(email);

        if (optionalUser.isEmpty()) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND)
        .body(Map.of("message", "User not found"));
        }

        AppUser user = optionalUser.get();

        return ResponseEntity.ok(Map.of(
        "id", user.getId(),
        "fullName", user.getFullName(),
        "email", user.getEmail(),
        "role", user.getRole()
        ));
}
    }

