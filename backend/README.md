# SmartHire Backend – Setup

## Why the app failed to start
`Access denied for user 'root'@'localhost' (using password: YES)` means the
`DB_PASSWORD` environment variable does not match your MySQL root password.

## Run it
Set the variables in the SAME terminal you start Maven from.

PowerShell:
```
$env:DB_PASSWORD="your_mysql_root_password"
$env:JWT_SECRET="<base64 string, 32+ bytes>"
.\mvnw spring-boot:run
```
Linux/macOS:
```
export DB_PASSWORD='your_mysql_root_password'
export JWT_SECRET="$(openssl rand -base64 48)"
./mvnw spring-boot:run
```
Generate a secret on Windows (PowerShell):
`[Convert]::ToBase64String((1..48 | % { Get-Random -Max 256 }))`

Optional: `DB_USERNAME` (default `root`), `DB_URL`.
The `smarthire` database is created automatically.
Test: http://localhost:8080/api/health

## Roles
`POST /api/auth/register` accepts an optional `"role": "CANDIDATE" | "RECRUITER"`
(default CANDIDATE). `/api/recruiter/**` and `POST /api/jobs` need RECRUITER.

## Features / API
| Who | Endpoint | What it does |
|---|---|---|
| Public | `GET /api/jobs` | List open jobs |
| Recruiter | `POST /api/recruiter/jobs` | Post a job (title, company, description required) |
| Recruiter | `GET /api/recruiter/jobs` | My posted jobs with applicant counts |
| Recruiter | `PUT /api/recruiter/jobs/{id}/status` | Close / reopen a job (`OPEN` / `CLOSED`) |
| Recruiter | `GET /api/recruiter/applications` | All applications for my jobs with candidate details |
| Recruiter | `PUT /api/recruiter/applications/{id}/status` | `SHORTLISTED`, `INTERVIEW`, `HIRED`, `REJECTED` |
| Candidate | `POST /api/applications/{jobId}` | Apply for a job |
| Candidate | `GET /api/applications/my` | My applied jobs and their status |
| Candidate | `GET/PUT /api/candidate/profile` | Profile shown to recruiters |

Jobs posted before this update have no owner, so they do not appear in a
recruiter's "My posted jobs". Post them again, or set `posted_by_id` in MySQL.
