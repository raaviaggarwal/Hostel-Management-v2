# API & Integration Reference

## Base URL
- **Local**: `http://localhost:5000/api`
- **Production**: `https://<render-app>.onrender.com/api`
- **Frontend proxy**: Vite proxies `/api` to `http://localhost:5000` in dev

## Authentication
- **Scheme**: JWT Bearer token in `Authorization` header
- **Token payload**: `{ sub: userId, role, ver: tokenVersion, iss, aud, jti, exp }`
- **Token expiry**: 2h default (`JWT_EXPIRES_IN`)
- **Invalidation**: `tokenVersion` increment on logout/password change

## Error Format
```json
{
  "message": "Human-readable error",
  "code": "ERROR_CODE"  // optional
}
```
| Status | Meaning |
|--------|---------|
| 200 | Success |
| 201 | Created |
| 400 | Validation error |
| 401 | Unauthorized (missing/invalid/expired token) |
| 403 | Forbidden (role/hostel scoping/password change required) |
| 404 | Not found |
| 409 | Conflict (capacity, duplicate, quota) |
| 500 | Server error |
| 503 | Not ready (DB down) |

## Pagination
Query params: `page` (default 1), `pageSize` (default 50, max 100)

Response:
```json
{
  "items": [...],
  "total": 100,
  "page": 1,
  "pageSize": 50,
  "totalPages": 2
}
```

---

## Endpoint Reference

### Auth
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/auth/login` | None | Login with username/email + password |
| GET | `/auth/me` | Any | Current user profile |
| POST | `/auth/logout` | Any | Invalidate token (increments tokenVersion) |
| POST | `/auth/change-password` | Any | Change password (requires current + new) |

**POST /auth/login**
```json
// Request
{ "usernameOrEmail": "student", "password": "student123" }
// or
{ "username": "student", "password": "student123" }

// Response 200
{ "token": "eyJ...", "user": { "id": 10, "name": "Aarav Sharma", "username": "231030101", "email": "aarav@hostel.com", "role": "student", "regNo": "231030101", "hostelId": 1, "blockId": 1, "mustChangePassword": false } }

// Response 401
{ "message": "Invalid username/email or password" }
```

**POST /auth/change-password**
```json
// Request
{ "currentPassword": "oldpass", "newPassword": "NewPass123!@#" }

// Response 200
{ "message": "Password changed successfully" }

// Response 400 (wrong current)
{ "message": "Current password is incorrect" }

// Response 403 (mustChangePassword enforced elsewhere)
{ "message": "Password change required", "code": "PASSWORD_CHANGE_REQUIRED" }
```

---

### Notifications
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/notifications` | Any | List notifications (scoped to user) |
| POST | `/notifications/read-all` | Any | Mark all scoped as read |
| POST | `/notifications/:id/read` | Any | Mark one as read |

**GET /notifications** — Scoping by role:
- Admin: all notifications
- Warden: audience in ('all','wardens',`hostel:${hostelId}`, userId)
- Student: audience in ('all','students', userId)
- Others: audience in ('all', role, userId)

```json
// Response
[
  { "id": 1, "title": "Leave request", "description": "Raavi requested leave", "read": false, "date": "2026-11-19", "audience": "wardens", "category": "alert", "userId": null }
]
```

---

### Health & Readiness
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/health` | None | Liveness `{ status: "ok", uptime }` |
| GET | `/ready` | None | Readiness `{ status: "ready", database: "connected" }` or 503 |

---

### Admin Dashboard
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/admin/dashboard` | Admin | System-wide stats + hostel list |

**Response:**
```json
{
  "stats": {
    "totalHostels": 7,
    "campusHostels": 5,
    "offCampusHostels": 2,
    "totalCapacity": 2000,
    "occupiedBeds": 1500,
    "availableBeds": 500,
    "occupancyPct": 75,
    "boysBeds": 1000,
    "girlsBeds": 500,
    "pendingAllocations": 3,
    "waitlisted": 1,
    "openComplaints": 5,
    "totalComplaints": 50,
    "studentsOutside": 2
  },
  "hostels": [
    { "id": 1, "name": "Azad Bhawan", "code": "AZ", "gender": "male", "type": "freshers", "campus": "campus", "seats": 329, "rooms": 175, "occupied": 300, "available": 29, "occupancyPct": 91 }
  ]
}
```

---

### Warden Dashboard
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/warden/dashboard` | Warden roles | Hostel-scoped stats + charts |

**Response:**
```json
{
  "stats": {
    "totalStudents": 50,
    "totalRooms": 100,
    "occupiedRooms": 80,
    "totalBeds": 200,
    "availableBeds": 40,
    "occupancy": 80,
    "studentsOutside": 2,
    "pendingAllocations": 2,
    "waitlisted": 1,
    "pendingLeaves": 3,
    "newComplaints": 1,
    "openComplaints": 4,
    "totalComplaints": 20
  },
  "charts": {
    "complaintsByStatus": { "New": 1, "In Process": 2, "Closed": 17 },
    "leavesByStatus": { "pending": 3, "approved": 5, "active": 2, "completed": 10, "rejected": 1 },
    "blockOccupancy": [ { "name": "A Wing", "total": 50, "occupied": 45 } ]
  }
}
```

---

### Student Dashboard
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/student/dashboard` | Student | Personal stats + allocation + mess + notices |

**Response:**
```json
{
  "stats": {
    "complaintsOpen": 1,
    "leavesPending": 1,
    "attendancePresent": 85,
    "attendanceAbsent": 5,
    "attendancePct": 94,
    "leavesLeft": 10
  },
  "student": { "hostelId": 1, "hostelName": "Azad Bhawan", "roomNo": "AZ-01-001", "floor": 1, "bedNo": 1, "roomType": "double" },
  "allocation": { "id": 1, "status": "occupied", "roomNo": "AZ-01-001", "appliedDate": "2026-08-05" },
  "todayMess": { "day": "Thursday", "breakfast": "Idli Sambhar", "lunch": "Mix Veg", "snacks": "Vada", "dinner": "Egg Curry", "milk": "Milk" },
  "recentComplaints": [...],
  "recentRequests": [...],
  "recentNotices": [...]
}
```

---

### Hostels
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/hostels` | None* | List all hostels with occupancy |
| GET | `/hostels/:id` | Student-read roles | Hostel detail with rooms |
| POST | `/hostels` | Admin | Create hostel |
| PUT | `/hostels/:id` | Admin | Update hostel |
| DELETE | `/hostels/:id` | Admin | Delete hostel |

*No auth on GET /hostels — public endpoint

**GET /hostels** response:
```json
[
  { "id": 1, "code": "AZ", "name": "Azad Bhawan", "gender": "male", "type": "freshers", "campus": "campus", "address": "...", "seats": 329, "roomCount": 175, "rooms": 175, "occupied": 300, "available": 29, "wings": 1 }
]
```

---

### Blocks (Wings)
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/blocks` | None* | List all blocks |
| POST | `/blocks` | Admin | Create block |
| PUT | `/blocks/:id` | Admin | Update block |
| DELETE | `/blocks/:id` | Admin | Delete block |

---

### Rooms
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/rooms` | Admin/Warden | List rooms (warden: scoped to hostel) |
| GET | `/rooms/:id` | Admin/Warden/Student/Mess/Security | Room detail (occupants: admin/warden only; inventory: admin only) |
| POST | `/rooms` | Admin | Create room |
| PUT | `/rooms/:id` | Admin | Update room |
| DELETE | `/rooms/:id` | Admin | Delete room (fails if occupants/inventory) |
| PUT | `/rooms/:id/status` | Admin | Update room status |

**GET /rooms** query params: `hostelId`, `status`, `type`, `search` (roomNo)

---

### Students
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/students` | Admin/Warden/Security/Mess/Student | List students (scoped by role) |
| GET | `/students/:id` | Admin/Warden/Security/Mess/Student | Student detail |
| POST | `/students` | Admin/Warden | Create student (+ user account) |
| PUT | `/students/:id` | Admin | Update student |
| DELETE | `/students/:id` | Admin | Delete student (+ user) |
| PUT | `/students/:id/room` | Admin/Warden | Assign room (with eligibility + locking) |

**POST /students** body:
```json
{
  "regNo": "NEW-001",
  "name": "New Student",
  "gender": "male",
  "year": 1,
  "course": "B.Tech",
  "cgpa": 8.0,
  "contactno": "9999999999",
  "emailid": "new@student.com",
  "password": "Password123!@#",
  "guardianName": "Father",
  "guardianRelation": "Father",
  "guardianContactno": "8888888888",
  "hostelId": 1,  // admin only
  "blockId": 2     // admin only
}
```
**Password rules**: 12+ chars, upper, lower, number, special.

---

### Wardens
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/wardens` | Admin | List wardens (paginated) |
| POST | `/wardens` | Admin | Create warden (generates temp password) |
| PUT | `/wardens/:id` | Admin | Update warden (hostel/block validation) |
| DELETE | `/wardens/:id` | Admin | Delete warden |

**POST /wardens** body:
```json
{ "name": "New Warden", "email": "warden@test.com", "hostelId": 2, "blockId": 4 }
```
**Response**: `{ id, name, email, username, role, hostelId, blockId, mustChangePassword: true, message: "Warden created. Credentials sent to email." }` (temp password NOT returned)

---

### Allocations
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/allocations` | Admin/Warden | List (warden: scoped) |
| GET | `/allocations/:id` | Admin/Warden/Student | Allocation detail |
| GET | `/student/allocation` | Student | Own allocations |
| GET | `/student/application` | Student | Own applications (alias) |
| POST | `/allocations` | Student | Apply for hostel |
| POST | `/allocations/:id/decision` | Admin/Warden | Approve/waitlist/reject |
| POST | `/allocations/:id/allocate` | Admin/Warden | Allocate room (auto or manual) |
| POST | `/allocations/:id/checkin` | Admin/Warden | Check in (allocated → occupied) |
| POST | `/allocations/:id/transfer` | Admin/Warden | Transfer to another room |
| POST | `/allocations/:id/cancel` | Admin/Warden | Cancel allocation |

**POST /allocations** (student):
```json
{ "hostelPrefs": [1, 2], "roomType": "double" }
```

**POST /allocations/:id/decision**:
```json
{ "decision": "approved" }  // or "waitlist", "rejected"
```

**POST /allocations/:id/allocate**:
```json
{ "roomId": 123 }  // optional; auto-assign if omitted
```

---

### Complaints
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/complaints` | Admin/Warden | List (warden: scoped) |
| GET | `/complaints/:id` | Admin/Warden/Student | Detail |
| GET | `/complaints/:id/history` | Admin/Warden/Student | Action history |
| POST | `/complaints` | Student | Create complaint |
| POST | `/complaints/:id/action` | Admin/Warden | Update status + remark |
| GET | `/student/complaints` | Student | Own complaints |

**POST /complaints**:
```json
{ "complaintType": "Electrical", "complaintDetails": "Light not working", "preferredVisitingHours": "10-12" }
```

**POST /complaints/:id/action**:
```json
{ "status": "In Process", "remark": "Electrician assigned" }
```

---

### Leaves / Out-Pass
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/leaves` | Admin/Security/Warden | List (warden: scoped) |
| GET | `/student/leaves` | Student | Own leaves |
| POST | `/leaves` | Student | Create leave/outpass |
| POST | `/leaves/:id/decision` | Admin/Warden | Approve/reject |
| POST | `/leaves/:id/activate` | Admin/Warden | Activate (creates exit EntryExit) |
| POST | `/leaves/:id/complete` | Admin/Warden | Complete (creates entry EntryExit) |

**POST /leaves** (LEAVE):
```json
{ "requestType": "LEAVE", "from": "2026-12-01", "to": "2026-12-03", "reason": "Family", "destination": "Home" }
```

**POST /leaves** (OUTPASS):
```json
{
  "requestType": "OUTPASS",
  "from": "2026-12-01",
  "to": "2026-12-01",
  "reason": "Medical",
  "destination": "Hospital",
  "requestedDepartureAt": "2026-12-01T09:00:00+05:30",
  "expectedReturnAt": "2026-12-01T17:00:00+05:30"
}
```

**Validation (OUTPASS)**: departure < return; both ISO 8601 with timezone; date parts match from/to.

**POST /leaves/:id/decision**:
```json
{ "status": "approved" }  // or "rejected"
```

---

### Entry / Exit
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/entry-exit` | Warden/Security | List (warden: scoped) |
| GET | `/student/entry-exit` | Student | Own records |
| POST | `/entry-exit` | Security/Admin/Warden | Create gate record |

**POST /entry-exit**:
```json
{ "studentId": 40, "type": "entry", "date": "2026-12-01", "time": "21:30", "gate": "Girls Hostel Gate" }
```
**Auto**: late/violation based on gender + in-time settings; links to approved/active leave.

---

### Inventory
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/inventory` | None* | List (filter by hostelId) |
| POST | `/inventory` | Admin | Create item |
| PUT | `/inventory/:id` | Admin | Update item |
| DELETE | `/inventory/:id` | Admin | Delete item |

*No auth on GET /inventory

---

### Housekeeping
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/housekeeping` | Warden/Caretaker/Housekeeping | List (scoped to hostel) |
| POST | `/housekeeping` | Admin/Warden | Create task |
| PUT | `/housekeeping/:id` | Admin/Warden/Caretaker/Housekeeping | Update task |

---

### Mess
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/mess/feedback` | None* | All feedback |
| GET | `/student/mess/feedback` | Student | Own feedback |
| POST | `/mess/feedback` | Student | Submit feedback |
| GET | `/mess/complaints` | None* | All mess complaints |
| GET | `/student/mess/complaints` | Student | Own mess complaints |
| POST | `/mess/complaints` | Student | Submit mess complaint |
| PUT | `/mess/complaints/:id` | Mess Manager/Warden/Admin | Update status |
| GET | `/mess/inspections` | None* | All inspections |
| POST | `/mess/inspections` | Mess Manager/Warden/Admin | Create inspection |

*No auth on GET endpoints

**POST /mess/feedback**:
```json
{ "taste": 4, "quantity": 3, "hygiene": 5, "variety": 4, "temperature": 4, "overall": 4, "comment": "Good" }
```

**POST /mess/complaints**:
```json
{ "subject": "Food quality", "details": "Rice was hard" }
```

---

### Wi-Fi
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/wifi` | None* | List (filter by hostelId) |
| PUT | `/wifi/:id` | Admin | Update access point |

*No auth on GET /wifi

---

### Medical
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/medical` | None* | Dispensary + incidents |
| PUT | `/medical/dispensary` | Admin | Update dispensary |
| POST | `/medical/incidents` | Admin/Warden | Create incident |
| PUT | `/medical/incidents/:id` | None* | Update incident (NO AUTH!) |

*No auth on GET /medical or PUT /medical/incidents/:id

---

### Attendance
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/attendance` | None* | All attendance records |
| GET | `/warden/attendance/register` | Warden | Register view (date + optional block) |
| PUT | `/warden/attendance/register` | Warden | Bulk upsert attendance |
| GET | `/student/attendance` | Student | Own attendance |

*No auth on GET /attendance

---

### Notices
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/notices` | Student/None* | Notices (student: filtered by audience) |
| POST | `/notices` | Admin | Create notice |
| PUT | `/notices/:id` | Admin | Update notice |
| DELETE | `/notices/:id` | Admin | Delete notice |

*No auth but requires student scope (filters audience)

---

### Committee
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/committee` | Admin/Warden | Members + meetings |
| POST | `/committee/meetings` | Admin/Warden | Create meeting |
| PUT | `/committee/meetings/:id` | Admin/Warden | Update meeting |

---

### Audit Logs
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/audit-logs` | Admin | Filterable logs |

---

### Parent Portal
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/parent/ward` | Parent | Ward's room, attendance, leaves, notices |

---

### Admin Reports
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/admin/reports` | None* | System stats (NO AUTH!) |

---

### Settings
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/settings` | None* | System settings |
| PUT | `/settings` | Admin | Update settings |

---

### Mess Menu
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/mess-menu` | None* | Weekly menu |
| PUT | `/mess-menu/:id` | Mess Manager/Warden/Admin | Update day's menu |

*No auth on GET /mess-menu

---

## Public Endpoints (No Auth Required)

**Critical Security Finding** — These endpoints have no authentication:
| Endpoint | Data Exposed |
|----------|--------------|
| `GET /hostels` | All hostel info + occupancy |
| `GET /inventory` | All room inventory |
| `GET /wifi` | All WiFi access points |
| `GET /mess-menu` | Weekly mess menu |
| `GET /attendance` | ALL attendance records |
| `GET /admin/reports` | Complaint stats, occupancy, mess rating |
| `GET /settings` | In-times, leave quota, warden contact |
| `GET /medical` | Dispensary contacts + incidents |
| `GET /notices` | All notices (student-scoped only) |
| `GET /mess/feedback` | All mess feedback |
| `GET /mess/complaints` | All mess complaints |
| `GET /mess/inspections` | All inspections |

---

## Integration Notes

### Vite Proxy (Dev)
```javascript
// frontend/vite.config.js
proxy: {
  '/api': { target: 'http://localhost:5000', changeOrigin: true }
}
```

### Frontend API Client
```javascript
// frontend/src/api/client.js
let API_BASE = import.meta.env.VITE_API_URL || '/api'
if (!API_BASE.endsWith('/api')) API_BASE += '/api'

export async function apiFetch(path, options = {}) {
  const token = localStorage.getItem('token')
  const headers = { ...options.headers }
  if (token) headers.Authorization = `Bearer ${token}`
  if (!(options.body instanceof FormData)) headers['Content-Type'] = 'application/json'
  // fetch, handle 401/403/500, throw Error with .status
}
```

### Rate Limiting
- General: 1000 req/15min per IP
- Login: 10 req/15min per IP

### CORS
- Dev: `http://localhost:5173` + `CORS_ORIGIN` env
- Prod: `CORS_ORIGIN` only
- Credentials: true

---

## Webhooks / External Integrations

**None implemented**. No email, SMS, payment, or third-party webhooks.