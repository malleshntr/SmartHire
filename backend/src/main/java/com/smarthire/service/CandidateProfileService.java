package com.smarthire.service;

import com.smarthire.dto.CandidateProfileRequest;
import com.smarthire.dto.CandidateProfileResponse;
import com.smarthire.entity.AppUser;
import com.smarthire.entity.CandidateProfile;
import com.smarthire.repository.AppUserRepository;
import com.smarthire.repository.CandidateProfileRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class CandidateProfileService {

    private final CandidateProfileRepository profileRepository;
    private final AppUserRepository userRepository;

    public CandidateProfileService(
            CandidateProfileRepository profileRepository,
            AppUserRepository userRepository) {
        this.profileRepository = profileRepository;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public CandidateProfileResponse getProfile(String email) {
        AppUser user = findUser(email);

        CandidateProfile profile = profileRepository
                .findByUserId(user.getId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Candidate profile not found"));

        return toResponse(profile);
    }

    @Transactional
    public CandidateProfileResponse saveProfile(
            String email,
            CandidateProfileRequest request) {

        AppUser user = findUser(email);

        CandidateProfile profile = profileRepository
                .findByUserId(user.getId())
                .orElseGet(() -> {
                    CandidateProfile newProfile =
                            new CandidateProfile();
                    newProfile.setUser(user);
                    return newProfile;
                });

        profile.setPhone(request.phone());
        profile.setLocation(request.location());
        profile.setBio(request.bio());
        profile.setSkills(request.skills());
        profile.setEducation(request.education());
        profile.setExperience(request.experience());
        profile.setResumeUrl(request.resumeUrl());

        return toResponse(profileRepository.save(profile));
    }

    private AppUser findUser(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found"));
    }

    private CandidateProfileResponse toResponse(
            CandidateProfile profile) {
        return new CandidateProfileResponse(
                profile.getId(),
                profile.getPhone(),
                profile.getLocation(),
                profile.getBio(),
                profile.getSkills(),
                profile.getEducation(),
                profile.getExperience(),
                profile.getResumeUrl()
        );
    }
}
