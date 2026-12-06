# Product & Business Logic

## Problem Solved

Universities with residential hostels face operational challenges:
- Manual room allocation using spreadsheets/paper records
- Leave/out-pass requests via physical forms with slow approval chains
- No centralized visibility into occupancy, complaints, attendance
- Wardens lack hostel-scoped tooling (see only their hostel's data)
- Students have no self-service portal for requests or status tracking
- Audit trail is non-existent or scattered

**This system digitizes the entire hostel operations lifecycle** — from student admission to room allocation, daily attendance, leave management, complaint resolution, and administrative oversight.

---

## Intended Users & Roles

| Role | Description | Primary Portal |
|------|-------------|----------------|
| **Admin** | University-level administrator with full system access | `/admin` |
| **Warden** | Hostel supervisor (assigned to one hostel) | `/warden` |
| **Chief Warden** | Oversees all hostels, cross-hostel visibility | `/warden` |
| **Deputy/Assistant Warden** | Sub-warden roles, same scope as Warden | `/warden` |
| **Student** | Hostel resident, self-service portal | `/student` |
| **Caretaker** | Inventory & room upkeep staff | `/caretaker` |
| **Mess Manager** | Food service operations | `/mess` |
| **Security** | Gate entry/exit logging | `/security` |
| **Housekeeping** | Cleaning task management | `/housekeeping` |
| **Parent** | Ward's leave/attendance visibility | `/parent` |

---

## Main Features by Role

### Admin Portal (Full System Control)

**Dashboard** (`/admin/dashboard`)
- System-wide occupancy stats (7 hostels, gender-segregated)
- Allocation pipeline: pending, waitlisted, occupied
- Complaint & leave overview
- Real-time refresh (30s interval)

**Hostel Management** (`/admin/hostels`, `/admin/hostels/:id`)
- CRUD hostels (code, name, gender, type: freshers/seniors, campus, address, seats)
- Wing/block management
- Occupancy tracking per hostel

**Room Management** (`/admin/rooms`, `/admin/rooms/:id`)
- CRUD rooms (hostel, block, floor, roomNo, type, seater, status)
- Statuses: available, partially_occupied, full, maintenance, medical_reserved, cleaning, blocked
- Occupancy & inventory per room

**Student Management** (`/admin/students`)
- Create students with auto-generated user accounts (username=regNo)
- Password policy: 12+ chars, upper, lower, number, special
- Search/filter, bulk operations
- Room assignment with eligibility validation (gender + year ↔ hostel type)

**Warden Management** (`/admin/wardens`)
- Create wardens with cryptographically secure temp passwords (24-char base64url)
- Assign hostel/block, enforce mustChangePassword on first login
- Chief warden = no hostelId (cross-hostel access)

**Allocation Workflow** (`/admin/allocation`, `/admin/allocation/waitlist`, `/admin/allocation/history`)
- View all applications across hostels
- Decision: approve, waitlist, reject
- Auto-assign or manual room selection
- Check-in (allocated → occupied), transfer, cancel

**Complaints** (`/admin/complaints`)
- View all complaints, status filter (new/in-process/closed)
- Action with remarks, audit trail

**Attendance** (`/admin/attendance`)
- Global attendance records

**Entry/Exit** (`/admin/entry-exit`)
- Gate logs with late/violation detection

**Reports** (`/admin/reports`)
- Complaint stats, attendance summary, occupancy by hostel, mess rating

**Settings** (`/admin/settings`)
- Hostel name, mess dinner time, warden contact, in-times (summer/winter/girls), leave quota

**Notifications** (`/admin/notifications`)
- System-wide notification center

**Audit Logs** (`/admin/audit-logs`)
- Filterable by actor, entity, action, date

---

### Warden Portal (Hostel-Scoped Operations)

**Dashboard** (`/warden/dashboard`)
- Hostel-scoped stats: students, rooms, occupancy, pending allocations, complaints, leaves
- Charts: complaints by status, leaves by status, block occupancy

**Allocations** (`/warden/allocations`)
- Only shows applications for warden's hostel (or preferring it)
- Same decision/actions as admin but scoped

**Students** (`/warden/students`)
- Only students in warden's hostel
- Room assignment within hostel

**Rooms** (`/warden/rooms`)
- Hostel-scoped room list with occupancy

**Leaves/Out-Pass** (`/warden/leaves`)
- Pending/approved/active/completed/rejected tabs
- Approve/reject with leave quota enforcement
- Activate (departure) & complete (return) — auto-creates EntryExit records

**Entry/Exit** (`/warden/entry-exit`)
- Gate records for hostel students
- Late/violation flags based on gender-specific in-times

**Attendance** (`/warden/attendance`)
- Daily register by block, bulk upsert

**Complaints** (`/warden/complaints`)
- Hostel-scoped, action with status + remark

**Mess Menu** (`/warden/mess-menu`)
- Read-only weekly menu view

**Mess** (`/warden/mess`)
- Feedback, complaints, inspections (shared with admin)

**Notices** (`/warden/notices`)
- Create/view notices for hostel

**Notifications** (`/warden/notifications`)
- Hostel-scoped notifications

---

### Student Portal (Self-Service)

**Dashboard** (`/student/dashboard`)
- Personal stats: open complaints, pending leaves, attendance %, leave quota remaining
- Current allocation status
- Today's mess menu
- Recent complaints, requests, notices

**Profile** (`/student/profile`)
- View personal info, hostel/room assignment

**Apply for Hostel** (`/student/apply`)
- Select up to 3 eligible hostel preferences (gender + year matched)
- Optional room type preference
- Submit → creates allocation with status "applied"

**My Allocation** (`/student/allocation`)
- Track application status: applied → under_review → approved/waitlisted/rejected → allocated → occupied
- History timeline with actor + notes

**Leave / Out-Pass** (`/student/leave`)
- Two request types:
  - **LEAVE**: Date range (from/to), reason, destination
  - **OUTPASS**: Specific departure/return date-time (ISO 8601 with timezone), reason, destination
- Quota tracking (default 12 leaves/outpasses per period)
- One active request at a time (pending/approved/active blocks new)
- Status timeline: pending → approved → active → completed OR rejected

**Entry/Exit** (`/student/entry-exit`)
- Personal gate history with late/violation flags

**Complaints** (`/student/complaints`)
- Submit with type, details, preferred visiting hours
- Track status: new → in_process → closed
- View action history with remarks

**Attendance** (`/student/attendance`)
- Personal attendance calendar

**Notices** (`/student/notices`)
- Filtered by audience (all/students/girls/boys)

**Mess Menu** (`/student/mess-menu`)
- Weekly menu view

**Mess Feedback** (`/student/mess-feedback`)
- Rate taste, quantity, hygiene, variety, temperature, overall (1-5)
- Optional comment

**Notifications** (`/student/notifications`)
- Personal + audience-targeted notifications

---

### Specialized Portals

| Portal | Path | Features |
|--------|------|----------|
| Caretaker | `/caretaker/dashboard` | Inventory/housekeeping overview |
| Mess Manager | `/mess/dashboard`, `/mess/menu`, `/mess/feedback`, `/mess/complaints`, `/mess/inspections` | Full mess operations |
| Security | `/security/dashboard`, `/security/entry-exit` | Gate logging, leave visibility |
| Housekeeping | `/housekeeping/dashboard`, `/housekeeping/tasks` | Task list, status updates |
| Parent | `/parent/dashboard` | Ward's room, attendance, leaves, notices |

---

## User Experience Flows

### 1. Student Registration & Provisioning
```
Admin creates student (regNo, name, gender, year, course, password, email)
        │
        ▼
System creates Student record + User account (username=regNo, role=student)
        │
        ▼
Student receives credentials → logs in at /login
        │
        ▼
JWT issued (sub=userId, role=student, ver=tokenVersion)
        │
        ▼
Redirect to /student/dashboard → sees empty state (no allocation yet)
```

### 2. Room Allocation (Student-Initiated)
```
Student → /student/apply → selects eligible hostels (max 3) → submits
        │
        ▼
POST /api/allocations → status="applied", hostelPrefs=[], history=[{applied}]
        │
        ▼
Warden (hostel) sees in /warden/allocations (tab: Applied)
        │
        ▼
Warden decides: Approve / Waitlist / Reject
        │       │
        │       ▼
        │    POST /allocations/:id/decision → status updated, history appended
        │       │
        │       ▼
        │    If Approved: Warden clicks "Allocate Room"
        │       │
        │       ▼
        │    POST /allocations/:id/allocate → auto-finds or manual room
        │       │
        │       ▼
        │    Serializable transaction: lock room → check capacity →
        │    update allocation + room status + student room fields
        │       │
        │       ▼
        │    Notification + AuditLog created
        │
        ▼
Student sees status change in /student/allocation
        │
        ▼
Warden checks in student → status="occupied", student.active=true
```

### 3. Leave Approval Workflow
```
Student → /student/leave → selects LEAVE or OUTPASS → fills form → submits
        │
        ▼
POST /api/leaves → validates quota, no open request → status="pending"
        │
        ▼
Warden dashboard: pendingLeaves++ → notification sent to wardens
        │
        ▼
Warden → /warden/leaves → Approve / Reject
        │
        ▼
POST /leaves/:id/decision → transaction: update leave + increment student.leaveUsed
        │
        ▼
If Approved: Student can "Activate" on departure day (or warden does)
        │
        ▼
POST /leaves/:id/activate → status="active", departure timestamp, EntryExit(type=exit) created
        │
        ▼
On return: POST /leaves/:id/complete → status="completed", actualReturn, EntryExit(type=entry)
```

### 4. Out-Pass (Short-Term Exit)
```
Student submits OUTPASS with requestedDepartureAt + expectedReturnAt (ISO 8601)
        │
        ▼
Validated: departure < return, dates match from/to, timezone present
        │
        ▼
Same approval flow as Leave
        │
        ▼
Security portal (/security/entry-exit) sees approved/active outpasses at gate
        │
        ▼
Gate guard logs entry/exit → auto-links to leave if approved/active
        │
        ▼
Late/violation detection based on gender-specific in-times
```

### 5. Complaint Resolution
```
Student → /student/complaints → submits (type, details, preferred hours)
        │
        ▼
POST /api/complaints → status=null (="New"), notification to wardens
        │
        ▼
Warden sees in /warden/complaints (scoped to hostel)
        │
        ▼
Warden actions: POST /complaints/:id/action {status, remark}
        │
        ▼
Creates ComplaintAction record, updates Complaint.complaintStatus
        │
        ▼
Student sees status change + history in /student/complaints
```

### 6. Attendance Marking
```
Warden → /warden/attendance → selects date + optional block
        │
        ▼
GET /warden/attendance/register → returns all hostel students with existing status
        │
        ▼
Warden modifies checkboxes → PUT /warden/attendance/register {records: [{studentId, status}]}
        │
        ▼
Upserts Attendance records (unique studentId+date)
        │
        ▼
Student sees in /student/attendance, dashboard stats update
```

---

## Business Rules (Confirmed by Code)

### Hostel Eligibility
- **Freshers hostels** (type='freshers'): Only year=1 students
- **Senior hostels** (type='seniors'): Only year>1 students
- **Gender match**: Student.gender === Hostel.gender (male/female)
- Implemented in `eligibleHostels(student)` function (routes/index.js:294-301)

### Room Allocation Rules
- Room must be in eligible hostel for student
- Room status ∈ {available, partially_occupied}
- Room not medicalReserved
- Capacity: current occupants < seater
- Allocation status must be "approved" or "waitlisted" to allocate
- Student cannot have active allocation (status ∉ rejected,cancelled)
- All operations in Serializable transaction with row-level locks (FOR UPDATE)

### Leave/Out-Pass Rules
- **Quota**: `settings.leaveTotal` (default 12) — counts approved+active+completed
- **One at a time**: No new request if existing status ∈ {pending, approved, active}
- **OUTPASS validation**:
  - requestedDepartureAt < expectedReturnAt
  - Both ISO 8601 with timezone (Z or ±HH:MM)
  - Date portion matches from/to fields
- **Parent approval**: Boolean flag, set to true on warden approval
- **Activation**: Only approved → active (creates exit EntryExit)
- **Completion**: Only active → completed (creates entry EntryExit)

### Warden Scoping (Critical Security)
- Wardens only see data for their `hostelId`
- **Chief Warden** (role=chief_warden, hostelId=null): Sees ALL hostels
- All list endpoints filter by `requestStudentIds(user)` → student IDs in hostel
- Detail endpoints verify `canAccessRequestStudent(user, studentId)`
- Room allocation/transfer decisions blocked cross-hostel (403)

### Student Scoping
- Students only see own records (regNo matched to user.regNo)
- `/students/:id` returns 403 if regNo mismatch
- `/allocations/:id` verified via `canAccessAllocation()`

### Password Policy (Enforced at Creation)
- Minimum 12 characters
- At least one uppercase, lowercase, number, special character
- bcrypt rounds: 10 (configurable via BCRYPT_ROUNDS)

### Forced Password Change
- `mustChangePassword` flag on User
- Blocked from all API endpoints except `/auth/me`, `/auth/change-password`, `/auth/logout`
- Warden creation sets this to true
- Change password clears flag + increments tokenVersion (invalidates all sessions)

---

## Current Limitations (Known Gaps)

| Area | Limitation |
|------|------------|
| **Notifications** | Polling only (30s), no WebSocket/push |
| **Real-time** | No live updates (dashboard refreshes on interval/focus) |
| **Email/SMS** | No external notification delivery (console only) |
| **File Upload** | No complaint document upload (complaintDoc field unused) |
| **Fees** | Fee module removed (migration phase4), no payment integration |
| **Visitors** | Visitor module removed (migration phase3) |
| **Maintenance** | Maintenance ticket module removed (migration phase2) |
| **Parent Portal** | Read-only, no approval workflow for leaves |
| **Bulk Operations** | Limited (attendance register only) |
| **Export/Reports** | JSON only, no PDF/Excel export |
| **Mobile App** | Responsive web only, no native app |

---

## Feature Implementation Status

| Feature | Status | Notes |
|---------|--------|-------|
| Auth (JWT + bcrypt) | ✅ Complete | tokenVersion invalidation, mustChangePassword |
| Admin Dashboard | ✅ Complete | Stats, charts, hostel list |
| Hostel/Block/Room CRUD | ✅ Complete | Full admin control |
| Student CRUD | ✅ Complete | With user account provisioning |
| Warden CRUD | ✅ Complete | Temp password, hostel assignment |
| Allocation Workflow | ✅ Complete | Apply → review → allocate → checkin → transfer → cancel |
| Leave/Out-Pass | ✅ Complete | Quota, activation, completion, auto EntryExit linking |
| Complaints | ✅ Complete | Types, history, scoping |
| Attendance | ✅ Complete | Daily register, unique constraint |
| Entry/Exit | ✅ Complete | Late/violation, leave linking |
| Notices | ✅ Complete | Audience filtering (all/girls/boys) |
| Notifications | ✅ Complete | Scoped, polling, mark read |
| Mess (menu, feedback, complaints, inspections) | ✅ Complete | Role-scoped |
| Housekeeping | ✅ Complete | Task scheduling, ratings |
| Inventory | ✅ Complete | Room-level items |
| WiFi | ✅ Complete | AP status, downtime, issues |
| Medical | ✅ Complete | Dispensary + incidents |
| Committee | ✅ Complete | Members, meetings, action items |
| Audit Logs | ✅ Complete | Enriched with actor/IP/UA |
| Settings | ✅ Complete | System-wide config |
| Parent Portal | ✅ Complete | Read-only ward view |
| Security Portal | ✅ Complete | Gate logging, leave visibility |
| Tests | ✅ Extensive | 100+ backend integration tests |

---

## Assumptions vs Confirmed Behavior

| Behavior | Source | Confidence |
|----------|--------|------------|
| 7 hostels, 379 rooms, ~50 students seeded | seed.js | Confirmed |
| JWT expires in 2h default | auth.js:21 | Confirmed |
| Leave quota = 12 default | seed.js:379 | Confirmed |
| Room statuses enum | routes/index.js:1019 | Confirmed |
| Serializable isolation for allocations | routes/index.js:353-373 | Confirmed |
| Chief warden sees all | routes/index.js:168-169, 312-318 | Confirmed |
| Password policy 12+ chars | routes/index.js:1117-1131 | Confirmed |
| Notifications poll 30s | NotificationsContext.jsx:6 | Confirmed |
| Auto EntryExit on leave activate/complete | routes/index.js:2153-2214 | Confirmed |
| Late threshold: >30min = violation | routes/index.js:2257-2264 | Confirmed |
| No email/SMS integration | grep across codebase | Confirmed (absent) |