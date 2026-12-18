package com.smarthire.service;

import com.smarthire.dto.RecruiterApplicationResponse;
import com.smarthire.entity.AppUser;
import com.smarthire.entity.CandidateProfile;
import com.smarthire.entity.Job;
import com.smarthire.entity.JobApplication;
import com.smarthire.repository.AppUserRepository;
import com.smarthire.repository.CandidateProfileRepository;
import com.smarthire.repository.JobApplicationRepository;
import com.smarthire.repository.JobRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
public class JobApplicationService {

    private static final Set<String> ALLOWED_STATUSES = Set.of(
            "APPLIED", "SHORTLISTED", "INTERVIEW", "HIRED", "REJECTED");

    private final JobApplicationRepository applicationRepository;
    private final JobRepository jobRepository;
    private final AppUserRepository userRepository;
    private final CandidateProfileRepository profileRepository;

    public JobApplicationService(
            JobApplicationRepository applicationRepository,
            JobRepository jobRepository,
            AppUserRepository userRepository,
            CandidateProfileRepository profileRepository) {
        this.applicationRepository = applicationRepository;
        this.jobRepository = jobRepository;
        this.userRepository = userRepository;
        this.profileRepository = profileRepository;
    }

    // ---------- Candidate ----------

    @Transactional
    public JobApplication applyForJob(Long jobId, String email) {
        AppUser user = findUser(email);

        Job job = jobRepository.findById(jobId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Job not found"));

        if (!"OPEN".equalsIgnoreCase(job.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "This job is not open for applications");
        }

        if (applicationRepository.existsByJobIdAndUserId(
                job.getId(), user.getId())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "You have already applied for this job");
        }

        JobApplication application = new JobApplication();
        application.setJob(job);
        application.setUser(user);

        return applicationRepository.save(application);
    }

    @Transactional(readOnly = true)
    public List<JobApplication> getMyApplications(String email) {
        AppUser user = findUser(email);
        return applicationRepository.findByUserIdOrderByAppliedAtDesc(
                user.getId());
    }

    // ---------- Recruiter ----------

    // Every application received for this recruiter's jobs
    @Transactional(readOnly = true)
    public List<RecruiterApplicationResponse> getApplicationsForRecruiter(
            String email) {

        AppUser recruiter = findUser(email);

        return applicationRepository
                .findByJobPostedByIdOrderByAppliedAtDesc(recruiter.getId())
                .stream()
                .map(this::toRecruiterResponse)
                .toList();
    }

    // Shortlist, schedule interview, hire or reject an application
    @Transactional
    public RecruiterApplicationResponse updateApplicationStatus(
            Long applicationId, String status, String email) {

        AppUser recruiter = findUser(email);

        JobApplication application = applicationRepository
                .findById(applicationId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Application not found"));

        Job job = application.getJob();

        if (job.getPostedBy() == null
                || !job.getPostedBy().getId().equals(recruiter.getId())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You can only manage applications for your own jobs");
        }

        String newStatus = status == null
                ? "" : status.trim().toUpperCase(Locale.ROOT);

        if (!ALLOWED_STATUSES.contains(newStatus)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Status must be one of: APPLIED, SHORTLISTED, "
                            + "INTERVIEW, HIRED, REJECTED");
        }

        application.setStatus(newStatus);

        return toRecruiterResponse(applicationRepository.save(application));
    }

    // ---------- helpers ----------

    private RecruiterApplicationResponse toRecruiterResponse(
            JobApplication application) {

        AppUser candidate = application.getUser();
        Job job = application.getJob();

        CandidateProfile profile = profileRepository
                .findByUserId(candidate.getId())
                .orElse(null);

        return new RecruiterApplicationResponse(
                application.getId(),
                job.getId(),
                job.getTitle(),
                job.getCompany(),
                application.getStatus(),
                application.getAppliedAt(),
                candidate.getFullName(),
                candidate.getEmail(),
                profile == null ? null : profile.getPhone(),
                profile == null ? null : profile.getLocation(),
                profile == null ? null : profile.getBio(),
                profile == null ? null : profile.getSkills(),
                profile == null ? null : profile.getEducation(),
                profile == null ? null : profile.getExperience(),
                profile == null ? null : profile.getResumeUrl()
        );
    }

    private AppUser findUser(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED, "User not found"));
    }
}
