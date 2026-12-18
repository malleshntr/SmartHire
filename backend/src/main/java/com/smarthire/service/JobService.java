package com.smarthire.service;

import com.smarthire.dto.JobRequest;
import com.smarthire.dto.JobResponse;
import com.smarthire.entity.AppUser;
import com.smarthire.entity.Job;
import com.smarthire.repository.AppUserRepository;
import com.smarthire.repository.JobApplicationRepository;
import com.smarthire.repository.JobRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Locale;

@Service
public class JobService {

    private final JobRepository jobRepository;
    private final AppUserRepository userRepository;
    private final JobApplicationRepository applicationRepository;

    public JobService(JobRepository jobRepository,
                      AppUserRepository userRepository,
                      JobApplicationRepository applicationRepository) {
        this.jobRepository = jobRepository;
        this.userRepository = userRepository;
        this.applicationRepository = applicationRepository;
    }

    // Public list of open jobs
    @Transactional(readOnly = true)
    public List<JobResponse> getOpenJobs() {
        return jobRepository.findByStatusOrderByCreatedAtDesc("OPEN")
                .stream()
                .map(job -> JobResponse.from(job))
                .toList();
    }

    // Recruiter posts a new job
    @Transactional
    public JobResponse createJob(JobRequest request, String email) {
        AppUser recruiter = findUser(email);

        Job job = new Job();
        job.setTitle(request.title().trim());
        job.setCompany(request.company().trim());
        job.setDescription(request.description().trim());
        job.setLocation(clean(request.location()));
        job.setJobType(clean(request.jobType()));
        job.setSalary(clean(request.salary()));
        job.setStatus("OPEN");
        job.setPostedBy(recruiter);

        Job saved = jobRepository.save(job);
        return JobResponse.from(saved, 0L);
    }

    // Jobs posted by this recruiter (open and closed) with applicant counts
    @Transactional(readOnly = true)
    public List<JobResponse> getRecruiterJobs(String email) {
        AppUser recruiter = findUser(email);

        return jobRepository
                .findByPostedByIdOrderByCreatedAtDesc(recruiter.getId())
                .stream()
                .map(job -> JobResponse.from(
                        job, applicationRepository.countByJobId(job.getId())))
                .toList();
    }

    // Close or reopen a job
    @Transactional
    public JobResponse updateJobStatus(Long jobId, String status,
                                       String email) {
        AppUser recruiter = findUser(email);

        Job job = jobRepository.findById(jobId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Job not found"));

        if (job.getPostedBy() == null
                || !job.getPostedBy().getId().equals(recruiter.getId())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You can only change jobs that you posted");
        }

        String newStatus = status == null
                ? "" : status.trim().toUpperCase(Locale.ROOT);

        if (!newStatus.equals("OPEN") && !newStatus.equals("CLOSED")) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Status must be OPEN or CLOSED");
        }

        job.setStatus(newStatus);
        Job saved = jobRepository.save(job);

        return JobResponse.from(
                saved, applicationRepository.countByJobId(saved.getId()));
    }

    private AppUser findUser(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED, "User not found"));
    }

    private String clean(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
