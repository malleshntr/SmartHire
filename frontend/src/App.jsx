import { useCallback, useEffect, useState } from 'react'
import './App.css'

const API_URL = 'http://localhost:8080'

// Calls the backend with the saved login token.
// Throws an Error (with .status) when the request fails.
async function apiRequest(path, { method = 'GET', body } = {}) {
  const token = localStorage.getItem('token')
  const headers = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`

  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  })

  const text = await response.text()
  let data = null
  if (text.trim()) {
    try {
      data = JSON.parse(text)
    } catch {
      data = { message: text }
    }
  }

  if (!response.ok) {
    if (response.status === 401 && token) {
      window.dispatchEvent(new Event('smarthire:session-expired'))
    }

    let message = data?.message || data?.error
    if (!message && response.status === 403) {
      message = 'You do not have permission to do this.'
    }

    const error = new Error(message || `Request failed (${response.status})`)
    error.status = response.status
    throw error
  }

  return data
}

function normalizeJob(job) {
  return {
    ...job,
    type: job.jobType || job.type || 'Full-time',
    category: job.category || job.jobType || '',
    salary: job.salary || 'Salary not specified',
    location: job.location || 'Location not specified',
    company: job.company || 'Company not specified'
  }
}

function App() {
  const [page, setPage] = useState('home')
  const [role, setRole] = useState('candidate')
  const [search, setSearch] = useState('')
  const [apiStatus, setApiStatus] = useState('Checking...')
  const [selectedJob, setSelectedJob] = useState(null)
  const [jobs, setJobs] = useState([])
  const [jobsError, setJobsError] = useState('')
  const [myApplications, setMyApplications] = useState([])
  const [applicationsError, setApplicationsError] = useState('')

  // Authentication states
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [authError, setAuthError] = useState('')
  const [loading, setLoading] = useState(false)
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('user')) || null
    } catch {
      return null
    }
  })

  // Check backend connection
  useEffect(() => {
    fetch(`${API_URL}/api/health`)
      .then((response) => {
        if (!response.ok) {
          throw new Error('Backend unavailable')
        }
        return response.text()
      })
      .then(() => setApiStatus('Backend connected'))
      .catch(() => setApiStatus('Backend connection unavailable'))
  }, [])

  // Load real, open jobs from the backend
  const loadJobs = useCallback(async () => {
    try {
      const data = await apiRequest('/api/jobs')
      const backendJobs = Array.isArray(data) ? data : []
      setJobs(backendJobs.map(normalizeJob))
      setJobsError('')
    } catch (error) {
      setJobsError(error.message || 'Could not load jobs.')
    }
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch data on load
    loadJobs()
  }, [loadJobs])

  const isRecruiter = currentUser?.role?.toUpperCase() === 'RECRUITER'
  const isCandidate = currentUser?.role?.toUpperCase() === 'CANDIDATE'

  // Load the jobs this candidate has applied for
  const loadMyApplications = useCallback(async () => {
    if (!isCandidate) {
      setMyApplications([])
      return
    }
    try {
      const data = await apiRequest('/api/applications/my')
      setMyApplications(Array.isArray(data) ? data : [])
      setApplicationsError('')
    } catch (error) {
      setApplicationsError(error.message || 'Could not load your applications.')
    }
  }, [isCandidate])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch data on load
    loadMyApplications()
  }, [loadMyApplications])

  // Token expired or invalid: send the user back to login
  useEffect(() => {
    function handleExpired() {
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      setCurrentUser(null)
      setMyApplications([])
      setSelectedJob(null)
      setPage('login')
      setAuthError('Your session expired. Please log in again.')
    }
    window.addEventListener('smarthire:session-expired', handleExpired)
    return () =>
      window.removeEventListener('smarthire:session-expired', handleExpired)
  }, [])

  const appliedJobIds = myApplications.map((item) => item.jobId)

  const filteredJobs = jobs.filter((job) =>
    `${job.title} ${job.company} ${job.location} ${job.category || job.type}`
      .toLowerCase()
      .includes(search.toLowerCase())
  )

  function navigate(nextPage) {
    setPage(nextPage)
    setSelectedJob(null)
    setAuthError('')
    if (nextPage === 'dashboard') loadMyApplications()
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // Login and registration
  async function handleAuth() {
    setAuthError('')

    if (!email.trim() || !password) {
      setAuthError('Please enter your email and password.')
      return
    }

    if (page === 'register' && !fullName.trim()) {
      setAuthError('Please enter your full name.')
      return
    }

    setLoading(true)

    try {
      const endpoint =
        page === 'login'
          ? `${API_URL}/api/auth/login`
          : `${API_URL}/api/auth/register`

      const requestBody =
        page === 'login'
          ? { email: email.trim(), password }
          : {
              fullName: fullName.trim(),
              email: email.trim(),
              password,
              role: role.toUpperCase()
            }

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(requestBody)
      })

      // const data = await response.json()

      // if (!response.ok) {
      //   throw new Error(data.message || 'Authentication failed.')
      // }
      const responseText = await response.text()

let data = {}

if (responseText.trim()) {
  try {
    data = JSON.parse(responseText)
  } catch {
    data = { message: responseText }
  }
}

if (!response.ok) {
  throw new Error(
    data.message || data.error || `Request failed (${response.status})`
  )
}

if (!responseText.trim()) {
  throw new Error('The backend returned an empty response. Check the backend terminal.')
}
      if (page === 'login') {
        if (!data.token || !data.user) {
          throw new Error('Invalid login response from server.')
        }

        localStorage.setItem('token', data.token)
        localStorage.setItem('user', JSON.stringify(data.user))

        setCurrentUser(data.user)

        setRole(
          data.user.role?.toLowerCase() === 'recruiter'
            ? 'recruiter'
            : 'candidate'
        )

        setEmail('')
        setPassword('')
        navigate('dashboard')
      } else {
        setEmail('')
        setPassword('')
        setFullName('')
        alert('Registration successful! Please log in.')
        navigate('login')
      }
    } catch (error) {
      setAuthError(
        error.message || 'Unable to connect to the backend.'
      )
    } finally {
      setLoading(false)
    }
  }

  // Logout
  function handleLogout() {
    localStorage.removeItem('token')
    localStorage.removeItem('user')

    setCurrentUser(null)
    setMyApplications([])
    setEmail('')
    setPassword('')
    setFullName('')
    setRole('candidate')

    navigate('home')
  }

  return (
    <div className="app">
      <header className="navbar">
        <button className="brand" onClick={() => navigate('home')}>
          <span className="brand-icon">S</span>
          Smart<span>Hire</span>
        </button>

        <nav>
          <button
            className={page === 'home' ? 'nav-link active' : 'nav-link'}
            onClick={() => navigate('home')}
          >
            Home
          </button>

          <button
            className={page === 'jobs' ? 'nav-link active' : 'nav-link'}
            onClick={() => navigate('jobs')}
          >
            Find Jobs
          </button>

          <button
            className={page === 'dashboard' ? 'nav-link active' : 'nav-link'}
            onClick={() => navigate('dashboard')}
          >
            Dashboard
          </button>
        </nav>

        <div className="nav-actions">
          {currentUser ? (
            <>
              <span>{currentUser.fullName}</span>
              <button className="login-link" onClick={handleLogout}>
                Logout
              </button>
            </>
          ) : (
            <>
              <button
                className="login-link"
                onClick={() => navigate('login')}
              >
                Log in
              </button>

              <button
                className="primary-button small"
                onClick={() => navigate('register')}
              >
                Get Started
              </button>
            </>
          )}
        </div>
      </header>

      <main>
        {/* HOME PAGE */}
        {page === 'home' && (
          <>
            <section className="hero-section">
              <div className="hero-content">
                <div className="eyebrow">
                  <span className="eyebrow-dot" />
                  YOUR CAREER, YOUR FUTURE
                </div>

                <h1>
                  Find the work
                  <br />
                  that <span>moves you forward.</span>
                </h1>

                <p className="hero-description">
                  Discover opportunities, connect with great companies,
                  and take the next step in your career with SmartHire.
                </p>

                <div className="search-box">
                  <span className="search-icon">⌕</span>

                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={(e) =>
                      e.key === 'Enter' && navigate('jobs')
                    }
                    placeholder="Job title, company or keyword"
                  />

                  <button
                    className="primary-button"
                    onClick={() => navigate('jobs')}
                  >
                    Search Jobs
                  </button>
                </div>

                <div className="popular-searches">
                  <span>Popular:</span>

                  {['Developer', 'Designer', 'Data Analyst'].map((term) => (
                    <button
                      key={term}
                      onClick={() => {
                        setSearch(term)
                        navigate('jobs')
                      }}
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </div>

              <div className="hero-art">
                <div className="art-circle">
                  <div className="art-inner">
                    <div className="art-person">✦</div>

                    <div className="art-card art-card-one">
                      <span>✓</span>
                      <div>
                        <b>Great match!</b>
                        <small>Your next opportunity</small>
                      </div>
                    </div>

                    <div className="art-card art-card-two">
                      <span>↗</span>
                      <div>
                        <b>Career growth</b>
                        <small>Start something new</small>
                      </div>
                    </div>

                    <div className="art-sparkle">✳</div>
                  </div>
                </div>
              </div>
            </section>

            <section className="stats-strip">
              <div>
                <strong>1,200+</strong>
                <span>Career opportunities</span>
              </div>
              <div>
                <strong>350+</strong>
                <span>Partner companies</span>
              </div>
              <div>
                <strong>8,000+</strong>
                <span>Job seekers</span>
              </div>
              <div>
                <strong>Simple</strong>
                <span>One place to get started</span>
              </div>
            </section>

            <section className="section">
              <div className="section-heading">
                <div>
                  <div className="eyebrow">EXPLORE OPPORTUNITIES</div>
                  <h2>Featured jobs</h2>
                  <p>
                    Take a look at opportunities to get your career moving.
                  </p>
                </div>

                <button
                  className="text-button"
                  onClick={() => navigate('jobs')}
                >
                  View all jobs →
                </button>
              </div>

              <JobGrid
                jobs={jobs.slice(0, 3)}
                onSelect={setSelectedJob}
                appliedJobIds={appliedJobIds}
              />

              {selectedJob && (
                <JobDetails
                  job={selectedJob}
                  onClose={() => setSelectedJob(null)}
                  onLogin={() => navigate('login')}
                currentUser={currentUser}
                appliedJobIds={appliedJobIds}
                onApplied={loadMyApplications}
                />
              )}
            </section>

            <section className="cta-section">
              <div>
                <div className="eyebrow light">
                  READY FOR YOUR NEXT STEP?
                </div>
                <h2>Your next opportunity starts here.</h2>
                <p>Create an account and explore the possibilities.</p>
              </div>

              <button
                className="light-button"
                onClick={() => navigate('register')}
              >
                Create free account →
              </button>
            </section>
          </>
        )}

        {/* JOBS PAGE */}
        {page === 'jobs' && (
          <section className="section page-section">
            <div className="eyebrow">CAREER OPPORTUNITIES</div>

            <h1 className="page-title">Find your next job.</h1>

            <p className="page-subtitle">
              Explore opportunities from companies looking for talent.
            </p>

            <div className="search-box job-search">
              <span className="search-icon">⌕</span>

              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search job title, company or location"
              />

              <button
                className="primary-button"
                onClick={() => setSearch('')}
              >
                Clear
              </button>
            </div>

            <div className="results-label">
              {filteredJobs.length} opportunities shown
            </div>

            {jobsError && <p className="error-message" role="alert">{jobsError}</p>}

            <JobGrid
              jobs={filteredJobs}
              onSelect={setSelectedJob}
                appliedJobIds={appliedJobIds}
            />

            {filteredJobs.length === 0 && (
              <p className="empty-state">
                No matching jobs found. Try another search.
              </p>
            )}

            {selectedJob && (
              <JobDetails
                job={selectedJob}
                onClose={() => setSelectedJob(null)}
                onLogin={() => navigate('login')}
                currentUser={currentUser}
                appliedJobIds={appliedJobIds}
                onApplied={loadMyApplications}
              />
            )}
          </section>
        )}

        {/* LOGIN AND REGISTER */}
        {(page === 'login' || page === 'register') && (
          <section className="auth-section">
            <div className="auth-card">
              <div className="brand auth-brand">
                <span className="brand-icon">S</span>
                Smart<span>Hire</span>
              </div>

              <div className="eyebrow">
                {page === 'login' ? 'WELCOME BACK' : 'JOIN SMARTHIRE'}
              </div>

              <h1>
                {page === 'login'
                  ? 'Welcome back.'
                  : 'Create your account.'}
              </h1>

              <p className="muted">
                {page === 'login'
                  ? 'Sign in to continue your journey.'
                  : 'Choose how you want to use SmartHire.'}
              </p>

              <div className="role-switch">
                <button
                  className={role === 'candidate' ? 'selected' : ''}
                  onClick={() => setRole('candidate')}
                >
                  I'm a Candidate
                </button>

                <button
                  className={role === 'recruiter' ? 'selected' : ''}
                  onClick={() => setRole('recruiter')}
                >
                  I'm a Recruiter
                </button>
              </div>

              {page === 'register' && (
                <label>
                  Full name
                  <input
                    className="form-input"
                    type="text"
                    placeholder="Your full name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </label>
              )}

              <label>
                Email address
                <input
                  className="form-input"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>

              <label>
                Password
                <input
                  className="form-input"
                  type="password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>

              {authError && (
                <p className="error-message" role="alert">
                  {authError}
                </p>
              )}

              <button
                className="primary-button full-button"
                onClick={handleAuth}
                disabled={loading}
              >
                {loading
                  ? 'Please wait...'
                  : page === 'login'
                    ? 'Log in'
                    : 'Create account'}
              </button>

              <p className="auth-switch">
                {page === 'login'
                  ? "Don't have an account? "
                  : 'Already registered? '}

                <button
                  onClick={() =>
                    navigate(page === 'login' ? 'register' : 'login')
                  }
                >
                  {page === 'login' ? 'Sign up' : 'Log in'}
                </button>
              </p>

              <button
                className="back-home"
                onClick={() => navigate('home')}
              >
                ← Back to home
              </button>
            </div>
          </section>
        )}

        {/* DASHBOARD */}
        {page === 'dashboard' && (
          <section className="section page-section">
            <div className="eyebrow">YOUR WORKSPACE</div>

            {!currentUser ? (
              <>
                <h1 className="page-title">Your dashboard</h1>
                <p className="page-subtitle">
                  Log in to post jobs, apply for jobs and track applications.
                </p>
                <button
                  className="primary-button"
                  onClick={() => navigate('login')}
                >
                  Log in
                </button>
              </>
            ) : (
              <>
                <h1 className="page-title">
                  Welcome, {currentUser.fullName}.
                </h1>
                <p className="page-subtitle">
                  {isRecruiter
                    ? 'Manage your jobs and review candidates.'
                    : 'Your career activity at a glance.'}
                </p>

                {isRecruiter ? (
                  <RecruiterDashboard
                    user={currentUser}
                    onJobsChanged={loadJobs}
                  />
                ) : (
                  <CandidateDashboard
                    user={currentUser}
                    applications={myApplications}
                    applicationsError={applicationsError}
                    onRefresh={loadMyApplications}
                    jobs={jobs}
                    appliedJobIds={appliedJobIds}
                    onSelectJob={setSelectedJob}
                  />
                )}
              </>
            )}

            {selectedJob && (
              <JobDetails
                job={selectedJob}
                onClose={() => setSelectedJob(null)}
                onLogin={() => navigate('login')}
                currentUser={currentUser}
                appliedJobIds={appliedJobIds}
                onApplied={loadMyApplications}
              />
            )}
          </section>
        )}
      </main>

      <footer className="footer">
        <button
          className="brand footer-brand"
          onClick={() => navigate('home')}
        >
          <span className="brand-icon">S</span>
          Smart<span>Hire</span>
        </button>

        <p>Connecting talent with opportunity.</p>

        <span className="api-status">
          <i
            className={
              apiStatus === 'Backend connected'
                ? 'status-dot online'
                : 'status-dot'
            }
          />
          {apiStatus}
        </span>

        <small>
          © {new Date().getFullYear()} SmartHire. All rights reserved.
        </small>
      </footer>
    </div>
  )
}

// JOB GRID
function JobGrid({ jobs, onSelect, appliedJobIds = [] }) {
  if (!jobs.length) return null

  return (
    <div className="job-grid">
      {jobs.map((job) => (
        <article className="job-card" key={job.id}>
          <div className="job-card-top">
            <div className="company-mark">
              {job.company.charAt(0)}
            </div>
            <span className="job-type">{job.type}</span>
            {appliedJobIds.includes(job.id) && (
              <span className="applied-tag">✓ Applied</span>
            )}
          </div>

          <h3>{job.title}</h3>

          <p className="company-name">{job.company}</p>

          <div className="job-meta">
            <span>⌖ {job.location}</span>
            <span>◷ {job.salary}</span>
          </div>

          <button
            className="job-view"
            onClick={() => onSelect(job)}
          >
            View details →
          </button>
        </article>
      ))}
    </div>
  )
}

// ---------- helpers ----------
const STATUS_LABELS = {
  APPLIED: 'Applied',
  SHORTLISTED: 'Shortlisted',
  INTERVIEW: 'Interview',
  HIRED: 'Hired',
  REJECTED: 'Rejected'
}

function formatDate(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  })
}

function StatusBadge({ status }) {
  const key = (status || 'APPLIED').toUpperCase()
  return (
    <span className={`status-badge status-${key.toLowerCase()}`}>
      {STATUS_LABELS[key] || key}
    </span>
  )
}

// ---------- CANDIDATE DASHBOARD ----------
function CandidateDashboard({
  user,
  applications,
  applicationsError,
  onRefresh,
  jobs,
  appliedJobIds,
  onSelectJob
}) {
  const shortlisted = applications.filter(
    (item) => item.status === 'SHORTLISTED'
  ).length
  const interviews = applications.filter(
    (item) => item.status === 'INTERVIEW'
  ).length

  const recommended = jobs
    .filter((job) => !appliedJobIds.includes(job.id))
    .slice(0, 3)

  return (
    <>
      <div className="dashboard-panel">
        <div className="panel-header">
          <div>
            <h2>Candidate dashboard</h2>
            <p className="muted">
              Welcome, {user.fullName}. Track every job you applied for.
            </p>
          </div>
          <button className="outline-button" onClick={onRefresh}>
            ↻ Refresh
          </button>
        </div>

        <div className="dashboard-stats">
          <div>
            <strong>{applications.length}</strong>
            <span>Applications</span>
          </div>
          <div>
            <strong>{shortlisted}</strong>
            <span>Shortlisted</span>
          </div>
          <div>
            <strong>{interviews}</strong>
            <span>Interviews</span>
          </div>
        </div>

        <h3>My applied jobs</h3>

        {applicationsError && (
          <p className="error-message" role="alert">{applicationsError}</p>
        )}

        {applications.length === 0 ? (
          <p className="empty-state">
            You have not applied for any jobs yet. Open{' '}
            <b>Find Jobs</b> and click <b>Apply now</b>.
          </p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Job title</th>
                  <th>Company</th>
                  <th>Location</th>
                  <th>Applied on</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {applications.map((item) => (
                  <tr key={item.applicationId}>
                    <td><b>{item.title}</b></td>
                    <td>{item.company}</td>
                    <td>{item.location || '—'}</td>
                    <td>{formatDate(item.appliedAt)}</td>
                    <td><StatusBadge status={item.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <CandidateProfileForm />

      {recommended.length > 0 && (
        <div className="dashboard-panel">
          <h3 className="no-top-margin">Recommended opportunities</h3>
          <JobGrid
            jobs={recommended}
            onSelect={onSelectJob}
            appliedJobIds={appliedJobIds}
          />
        </div>
      )}
    </>
  )
}

// ---------- CANDIDATE PROFILE (shown to recruiters) ----------
const emptyProfile = {
  phone: '',
  location: '',
  skills: '',
  education: '',
  experience: '',
  bio: '',
  resumeUrl: ''
}

function CandidateProfileForm() {
  const [profile, setProfile] = useState(emptyProfile)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    apiRequest('/api/candidate/profile')
      .then((data) => {
        if (data) {
          setProfile({
            phone: data.phone || '',
            location: data.location || '',
            skills: data.skills || '',
            education: data.education || '',
            experience: data.experience || '',
            bio: data.bio || '',
            resumeUrl: data.resumeUrl || ''
          })
        }
      })
      .catch((err) => {
        // 404 just means the profile has not been created yet
        if (err.status !== 404) setError(err.message)
      })
  }, [])

  function update(field, value) {
    setProfile((current) => ({ ...current, [field]: value }))
  }

  async function handleSave(event) {
    event.preventDefault()
    setMessage('')
    setError('')
    setSaving(true)
    try {
      await apiRequest('/api/candidate/profile', {
        method: 'PUT',
        body: profile
      })
      setMessage('Profile saved. Recruiters can now see these details.')
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="dashboard-panel">
      <h3 className="no-top-margin">My profile</h3>
      <p className="muted">
        Recruiters see this information when you apply for their jobs.
      </p>

      <form className="stack-form" onSubmit={handleSave}>
        <div className="form-row">
          <label>
            Phone
            <input
              className="form-input"
              value={profile.phone}
              onChange={(e) => update('phone', e.target.value)}
              placeholder="+91 98765 43210"
            />
          </label>
          <label>
            Location
            <input
              className="form-input"
              value={profile.location}
              onChange={(e) => update('location', e.target.value)}
              placeholder="Hyderabad"
            />
          </label>
        </div>

        <label>
          Skills
          <input
            className="form-input"
            value={profile.skills}
            onChange={(e) => update('skills', e.target.value)}
            placeholder="Java, Spring Boot, React, MySQL"
          />
        </label>

        <label>
          Education
          <input
            className="form-input"
            value={profile.education}
            onChange={(e) => update('education', e.target.value)}
            placeholder="B.Tech Computer Science, 2025"
          />
        </label>

        <label>
          Experience
          <textarea
            className="form-input"
            rows={3}
            value={profile.experience}
            onChange={(e) => update('experience', e.target.value)}
            placeholder="Internships, projects, previous jobs"
          />
        </label>

        <label>
          About me
          <textarea
            className="form-input"
            rows={3}
            value={profile.bio}
            onChange={(e) => update('bio', e.target.value)}
            placeholder="A short introduction"
          />
        </label>

        <label>
          Resume link
          <input
            className="form-input"
            value={profile.resumeUrl}
            onChange={(e) => update('resumeUrl', e.target.value)}
            placeholder="https://drive.google.com/your-resume"
          />
        </label>

        {error && <p className="error-message" role="alert">{error}</p>}
        {message && <p className="success-message" role="status">{message}</p>}

        <button className="primary-button" type="submit" disabled={saving}>
          {saving ? 'Saving...' : 'Save profile'}
        </button>
      </form>
    </div>
  )
}

// ---------- RECRUITER DASHBOARD ----------
const emptyJobForm = {
  title: '',
  company: '',
  location: '',
  jobType: 'Full-time',
  salary: '',
  description: ''
}

const APPLICATION_ACTIONS = [
  { status: 'SHORTLISTED', label: 'Shortlist' },
  { status: 'INTERVIEW', label: 'Interview' },
  { status: 'HIRED', label: 'Hire' },
  { status: 'REJECTED', label: 'Reject' }
]

function RecruiterDashboard({ user, onJobsChanged }) {
  const [myJobs, setMyJobs] = useState([])
  const [applications, setApplications] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(emptyJobForm)
  const [posting, setPosting] = useState(false)
  const [postError, setPostError] = useState('')
  const [postSuccess, setPostSuccess] = useState('')

  const [statusFilter, setStatusFilter] = useState('ALL')
  const [expandedId, setExpandedId] = useState(null)
  const [busyId, setBusyId] = useState(null)
  const [actionError, setActionError] = useState('')

  const loadAll = useCallback(async () => {
    try {
      const [jobsData, applicationsData] = await Promise.all([
        apiRequest('/api/recruiter/jobs'),
        apiRequest('/api/recruiter/applications')
      ])
      setMyJobs(Array.isArray(jobsData) ? jobsData : [])
      setApplications(Array.isArray(applicationsData) ? applicationsData : [])
      setError('')
    } catch (err) {
      setError(err.message || 'Could not load your recruiter data.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch data on load
    loadAll()
  }, [loadAll])

  function updateForm(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  async function handlePostJob(event) {
    event.preventDefault()
    setPostError('')
    setPostSuccess('')

    if (!form.title.trim() || !form.company.trim() || !form.description.trim()) {
      setPostError('Job title, company and description are required.')
      return
    }

    setPosting(true)
    try {
      await apiRequest('/api/recruiter/jobs', {
        method: 'POST',
        body: {
          title: form.title.trim(),
          company: form.company.trim(),
          location: form.location.trim(),
          jobType: form.jobType,
          salary: form.salary.trim(),
          description: form.description.trim()
        }
      })

      setPostSuccess('Job posted successfully. Candidates can now see it.')
      setForm({ ...emptyJobForm, company: form.company })
      setShowForm(false)
      await loadAll()
      onJobsChanged()
    } catch (err) {
      setPostError(err.message || 'Could not post the job.')
    } finally {
      setPosting(false)
    }
  }

  async function changeApplicationStatus(applicationId, status) {
    setActionError('')
    setBusyId(applicationId)
    try {
      const updated = await apiRequest(
        `/api/recruiter/applications/${applicationId}/status`,
        { method: 'PUT', body: { status } }
      )
      setApplications((current) =>
        current.map((item) =>
          item.applicationId === applicationId ? updated : item
        )
      )
    } catch (err) {
      setActionError(err.message || 'Could not update this application.')
    } finally {
      setBusyId(null)
    }
  }

  async function toggleJobStatus(job) {
    setActionError('')
    try {
      const updated = await apiRequest(
        `/api/recruiter/jobs/${job.id}/status`,
        {
          method: 'PUT',
          body: { status: job.status === 'OPEN' ? 'CLOSED' : 'OPEN' }
        }
      )
      setMyJobs((current) =>
        current.map((item) => (item.id === job.id ? updated : item))
      )
      onJobsChanged()
    } catch (err) {
      setActionError(err.message || 'Could not update this job.')
    }
  }

  const activeJobs = myJobs.filter((job) => job.status === 'OPEN').length
  const shortlisted = applications.filter(
    (item) => item.status === 'SHORTLISTED'
  ).length

  const visibleApplications =
    statusFilter === 'ALL'
      ? applications
      : applications.filter((item) => item.status === statusFilter)

  return (
    <>
      <div className="dashboard-panel">
        <div className="panel-header">
          <div>
            <h2>Recruiter dashboard</h2>
            <p className="muted">
              Welcome, {user.fullName}. Post jobs and manage applicants.
            </p>
          </div>
          <button
            className="primary-button"
            onClick={() => {
              setShowForm((open) => !open)
              setPostError('')
              setPostSuccess('')
            }}
          >
            {showForm ? '× Cancel' : '＋ Post a job'}
          </button>
        </div>

        <div className="dashboard-stats">
          <div>
            <strong>{activeJobs}</strong>
            <span>Active jobs</span>
          </div>
          <div>
            <strong>{applications.length}</strong>
            <span>Applications</span>
          </div>
          <div>
            <strong>{shortlisted}</strong>
            <span>Shortlisted</span>
          </div>
        </div>

        {postSuccess && (
          <p className="success-message" role="status">{postSuccess}</p>
        )}
        {error && <p className="error-message" role="alert">{error}</p>}
        {actionError && (
          <p className="error-message" role="alert">{actionError}</p>
        )}

        {showForm && (
          <form className="stack-form post-job-form" onSubmit={handlePostJob}>
            <h3 className="no-top-margin">Post a new job</h3>

            <div className="form-row">
              <label>
                Job title *
                <input
                  className="form-input"
                  value={form.title}
                  onChange={(e) => updateForm('title', e.target.value)}
                  placeholder="Java Backend Developer"
                />
              </label>
              <label>
                Company *
                <input
                  className="form-input"
                  value={form.company}
                  onChange={(e) => updateForm('company', e.target.value)}
                  placeholder="Your company name"
                />
              </label>
            </div>

            <div className="form-row">
              <label>
                Location
                <input
                  className="form-input"
                  value={form.location}
                  onChange={(e) => updateForm('location', e.target.value)}
                  placeholder="Hyderabad / Remote"
                />
              </label>
              <label>
                Job type
                <select
                  className="form-input"
                  value={form.jobType}
                  onChange={(e) => updateForm('jobType', e.target.value)}
                >
                  <option>Full-time</option>
                  <option>Part-time</option>
                  <option>Internship</option>
                  <option>Contract</option>
                </select>
              </label>
            </div>

            <label>
              Salary
              <input
                className="form-input"
                value={form.salary}
                onChange={(e) => updateForm('salary', e.target.value)}
                placeholder="₹6–10 LPA"
              />
            </label>

            <label>
              Description *
              <textarea
                className="form-input"
                rows={5}
                value={form.description}
                onChange={(e) => updateForm('description', e.target.value)}
                placeholder="Responsibilities, required skills, experience..."
              />
            </label>

            {postError && (
              <p className="error-message" role="alert">{postError}</p>
            )}

            <button className="primary-button" type="submit" disabled={posting}>
              {posting ? 'Posting...' : 'Publish job'}
            </button>
          </form>
        )}
      </div>

      <div className="dashboard-panel">
        <h3 className="no-top-margin">My posted jobs</h3>

        {loading ? (
          <p className="muted">Loading...</p>
        ) : myJobs.length === 0 ? (
          <p className="empty-state">
            You have not posted any jobs yet. Click <b>Post a job</b> to start.
          </p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Job title</th>
                  <th>Location</th>
                  <th>Posted</th>
                  <th>Applicants</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {myJobs.map((job) => (
                  <tr key={job.id}>
                    <td>
                      <b>{job.title}</b>
                      <br />
                      <small className="muted">{job.company}</small>
                    </td>
                    <td>{job.location || '—'}</td>
                    <td>{formatDate(job.createdAt)}</td>
                    <td>{job.applicationCount ?? 0}</td>
                    <td>
                      <span
                        className={`status-badge ${
                          job.status === 'OPEN'
                            ? 'status-shortlisted'
                            : 'status-rejected'
                        }`}
                      >
                        {job.status === 'OPEN' ? 'Open' : 'Closed'}
                      </span>
                    </td>
                    <td>
                      <button
                        className="outline-button"
                        onClick={() => toggleJobStatus(job)}
                      >
                        {job.status === 'OPEN' ? 'Close job' : 'Reopen'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="dashboard-panel">
        <div className="panel-header">
          <h3 className="no-top-margin">Candidate applications</h3>

          <div className="panel-tools">
            <select
              className="form-input compact"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter applications by status"
            >
              <option value="ALL">All statuses</option>
              {Object.entries(STATUS_LABELS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
            <button className="outline-button" onClick={loadAll}>
              ↻ Refresh
            </button>
          </div>
        </div>

        {visibleApplications.length === 0 ? (
          <p className="empty-state">
            {applications.length === 0
              ? 'No candidates have applied yet. Applications for your jobs will appear here.'
              : 'No applications match this filter.'}
          </p>
        ) : (
          <div className="application-list">
            {visibleApplications.map((item) => {
              const expanded = expandedId === item.applicationId
              return (
                <article className="application-card" key={item.applicationId}>
                  <div className="application-top">
                    <div className="candidate-avatar">
                      {(item.candidateName || '?').charAt(0).toUpperCase()}
                    </div>

                    <div className="application-info">
                      <h4>{item.candidateName}</h4>
                      <p className="muted">{item.candidateEmail}</p>
                      <p className="applied-for">
                        Applied for <b>{item.jobTitle}</b> · {item.company} ·{' '}
                        {formatDate(item.appliedAt)}
                      </p>
                    </div>

                    <StatusBadge status={item.status} />
                  </div>

                  <div className="application-actions">
                    {APPLICATION_ACTIONS.map((action) => (
                      <button
                        key={action.status}
                        className={`action-button action-${action.status.toLowerCase()}`}
                        disabled={
                          busyId === item.applicationId ||
                          item.status === action.status
                        }
                        onClick={() =>
                          changeApplicationStatus(
                            item.applicationId,
                            action.status
                          )
                        }
                      >
                        {action.label}
                      </button>
                    ))}

                    <button
                      className="text-button"
                      onClick={() =>
                        setExpandedId(expanded ? null : item.applicationId)
                      }
                    >
                      {expanded ? 'Hide profile ▲' : 'View profile ▼'}
                    </button>
                  </div>

                  {expanded && (
                    <dl className="candidate-details">
                      <div><dt>Phone</dt><dd>{item.phone || 'Not provided'}</dd></div>
                      <div><dt>Location</dt><dd>{item.location || 'Not provided'}</dd></div>
                      <div><dt>Skills</dt><dd>{item.skills || 'Not provided'}</dd></div>
                      <div><dt>Education</dt><dd>{item.education || 'Not provided'}</dd></div>
                      <div><dt>Experience</dt><dd>{item.experience || 'Not provided'}</dd></div>
                      <div><dt>About</dt><dd>{item.bio || 'Not provided'}</dd></div>
                      <div>
                        <dt>Resume</dt>
                        <dd>
                          {item.resumeUrl ? (
                            <a
                              href={item.resumeUrl}
                              target="_blank"
                              rel="noreferrer"
                            >
                              Open resume ↗
                            </a>
                          ) : (
                            'Not provided'
                          )}
                        </dd>
                      </div>
                    </dl>
                  )}
                </article>
              )
            })}
          </div>
        )}
      </div>
    </>
  )
}

// ---------- JOB DETAILS + APPLICATION ----------
function JobDetails({
  job,
  onClose,
  onLogin,
  currentUser,
  appliedJobIds = [],
  onApplied
}) {
  const [applying, setApplying] = useState(false)
  const [applyMessage, setApplyMessage] = useState('')
  const [applyError, setApplyError] = useState('')

  const isRecruiter = currentUser?.role?.toUpperCase() === 'RECRUITER'
  const alreadyApplied = appliedJobIds.includes(job.id) || Boolean(applyMessage)

  async function handleApply() {
    setApplyMessage('')
    setApplyError('')

    if (!currentUser || !localStorage.getItem('token')) {
      setApplyError('Please log in as a candidate before applying.')
      return
    }

    setApplying(true)
    try {
      const data = await apiRequest(`/api/applications/${job.id}`, {
        method: 'POST'
      })
      setApplyMessage(
        data?.message || 'You have successfully applied for this job!'
      )
      // Refresh "My applied jobs" so the new application appears
      if (onApplied) await onApplied()
    } catch (error) {
      if (error.status === 409) {
        setApplyMessage('You have already applied for this job.')
        if (onApplied) await onApplied()
      } else {
        setApplyError(
          error.message || 'Could not submit your application. Please try again.'
        )
      }
    } finally {
      setApplying(false)
    }
  }

  return (
    <div className="detail-overlay">
      <div className="detail-card">
        <button className="close-button" onClick={onClose} aria-label="Close job details">
          ×
        </button>

        <div className="company-mark">
          {(job.company || 'C').charAt(0)}
        </div>

        <div className="eyebrow">JOB OPPORTUNITY</div>

        <h2>{job.title}</h2>

        <p className="company-name">{job.company}</p>

        <p className="job-meta">
          {job.location} · {job.type || job.jobType || 'Job type not specified'} · {job.salary || 'Salary not specified'}
        </p>

        {job.description && <p>{job.description}</p>}

        {applyMessage && <p className="success-message" role="status">{applyMessage}</p>}
        {applyError && <p className="error-message" role="alert">{applyError}</p>}

        {isRecruiter ? (
          <p className="muted">Recruiter accounts cannot apply for jobs.</p>
        ) : (
          <button
            className="primary-button"
            onClick={handleApply}
            disabled={applying || alreadyApplied}
          >
            {applying
              ? 'Submitting application...'
              : alreadyApplied
                ? '✓ Applied'
                : 'Apply now'}
          </button>
        )}

        {applyError.includes('log in') && (
          <button className="text-button" onClick={onLogin}>Go to login →</button>
        )}
      </div>
    </div>
  )
}

export default App
