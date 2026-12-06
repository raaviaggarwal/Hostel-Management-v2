# Feature Execution Flows

This document traces every major feature end-to-end: user trigger → UI → API → backend logic → DB → response → UI update.

---

## 1. Student Registration & First Login

**Purpose:** Admin creates student account; student logs in and accesses dashboard.

**User Trigger:** Admin submits student form in `/admin/students`.

**Entry Point:** `POST /api/students` (routes/index.js:1099)

**Execution Sequence:**
1. `requestUser(req, res, ['admin', ...WARDEN_ROLES])` → admin/warden auth
2. Validate: regNo, name, email, password (12+ chars, upper, lower, number, special)
3. Admin: optional hostelId/blockId; Warden: auto-assigned to warden.hostelId
4. `prisma.$transaction`:
   - Check regNo not used as username
   - Check email not used
   - Create Student (regNo, name, gender, year, course, cgpa, contactno, emailid, hostelId?, blockId?, guardian fields, active=true)
   - Create User (name, username=regNo, email, password=bcrypt.hash, role='student', regNo, hostelId?, blockId?)
5. Return `{ student, user }` (201)
6. Student receives credentials (regNo + password)
7. Student visits `/login` → `POST /auth/login` → JWT issued
8. `AuthContext.login(token, user)` → localStorage + state
9. Redirect to `HOME_FOR_ROLE['student']` → `/student/dashboard`
10. Dashboard loads via `useResource('/student/dashboard')` → `GET /student/dashboard`

**Files Involved:**
- `backend/src/routes/index.js:1099-1214`
- `backend/src/auth.js` (bcrypt, JWT)
- `frontend/src/pages/admin/Students.jsx`
- `frontend/src/pages/auth/Login.jsx`
- `frontend/src/context/AuthContext.jsx`

**DB Changes:** INSERT User, INSERT Student

**Success Path:** Student appears in list, can log in, sees empty dashboard (no allocation yet).

**Failure Paths:**
- 409: regNo/email/username exists
- 400: validation failed
- 403: warden without hostelId

**Edge Cases:** Concurrent creation with same regNo (unique constraint)

---

## 2. Hostel Allocation Application (Student-Initiated)

**Purpose:** Student applies for hostel room; warden reviews and allocates.

**User Trigger:** Student submits form in `/student/apply`.

**Entry Point:** `POST /api/allocations` (routes/index.js:1576)

**Execution Sequence:**
1. `requestStudent(req, res)` → student auth + Student record
2. Validate: `hostelPrefs` array (1-3), each eligible via `eligibleHostels(student)`
3. `withRetry + Serializable tx`:
   - Check no active allocation (status ∉ rejected,cancelled)
   - Create Allocation (studentId, studentName, regNo, gender, year, hostelPrefs, roomType?, status='applied', history=[{applied}])
4. `addNotification('Allocation submitted', ...)`
5. `logAudit(student.name, 'Submitted application', ...)`
6. Return allocation (201)
6. Frontend: `message.success`, `reloadAllocations()`, navigate to `/student/allocation`

**Warden Review (`/warden/allocations`):**
1. `GET /allocations` → warden-scoped list (via `requestStudentIds`)
2. Warden clicks decision button → `POST /allocations/:id/decision {decision}`
3. `requestUser(req, res, ['admin', ...WARDEN_ROLES])` + `canAccessAllocation`
4. Update allocation: status → 'approved'/'waitlisted'/'rejected', history append
5. Notification + audit

**Allocate Room (`POST /allocations/:id/allocate`):**
1. Warden clicks "Allocate Room" → modal (auto/manual)
2. `doAllocate(allocation, room, 'Warden', auditMeta(req))`:
   - `withRetry + Serializable tx`:
     - `SELECT ... FROM "Room" WHERE id = ? FOR UPDATE` (row lock)
     - Re-check room status (available/partially_occupied), not medicalReserved
     - Re-check allocation status (approved/waitlisted)
     - `allocateRoomTx`:
       - Count current occupants < seater
       - bedNo = occupants + 1
       - Update allocation: roomId, hostelId, roomNo, bedNo, status='allocated', updatedDate, history
       - Update room: status = bedNo>=seater ? 'full' : 'partially_occupied'
       - Update student: roomId, hostelId, blockId, roomno, seater, stayfrom=today(), active=true
   - `logAudit` + `addNotification`
3. Return updated allocation

**Check-in (`POST /allocations/:id/checkin`):**
1. Warden clicks "Check In"
2. `status='occupied'`, student.active=true, history append
3. `logAudit`

**Files Involved:**
- Backend: routes/index.js:1576-1742 (apply, decision, allocate, checkin, transfer, cancel)
- Frontend: pages/student/AllocationApply.jsx, pages/warden/WardenAllocations.jsx
- Hooks: useResource, resourceApi

**DB Changes:** INSERT Allocation, UPDATE Allocation, UPDATE Room, UPDATE Student, UPDATE User (hostelId/blockId)

**Success Path:** Student sees status progression: applied → approved → allocated → occupied

**Failure Paths:**
- 409: already has active application
- 409: room capacity exceeded / not available
- 403: warden accessing other hostel's allocation
- 404: allocation/room not found

**Edge Cases:** Race for last bed (concurrency.test.js validates Serializable + FOR UPDATE)

---

## 3. Leave / Out-Pass Request & Approval

**Purpose:** Student requests leave/outpass; warden approves; activation/completion tracks actual departure/return.

**User Trigger:** Student submits form in `/student/leave`.

**Entry Point:** `POST /api/leaves` (routes/index.js:2027)

**Execution Sequence:**
1. `requestStudent(req, res)` → student auth + Student record
2. Check student.hostelId (required)
3. Validate:
   - LEAVE: from, to, reason, destination (all required)
   - OUTPASS: + requestedDepartureAt, expectedReturnAt (ISO 8601 with TZ, departure<return, dates match from/to)
4. `withRetry + Serializable tx`:
   - Check no open leave (status ∈ pending,approved,active)
   - Check quota: `leaveUsed < settings.leaveTotal` (default 12)
   - Create Leave (status='pending', parentApproved=false)
5. `addNotification` to wardens (audience='wardens')
6. Return leave (201)

**Warden Decision (`POST /leaves/:id/decision`):**
1. `requestUser(req, res, ['admin', ...WARDEN_ROLES])` + `canAccessRequestStudent`
2. Validate status: 'approved' or 'rejected'
3. `withRetry + tx` (DEFAULT isolation - Read Committed):
   - Update leave: status, parentApproved (true if approved)
   - Count used leaves → update student.leaveUsed
4. `logAudit`
5. Return updated leave

**Activate (Departure) (`POST /leaves/:id/activate`):**
1. Only if status='approved'
2. `withRetry + tx`:
   - Update leave: status='active', departure=now
   - Create EntryExit (type='exit', linkedLeaveId)
4. `logAudit`

**Complete (Return) (`POST /leaves/:id/complete`):**
1. Only if status='active'
2. `withRetry + tx`:
   - Update leave: status='completed', actualReturn=now
   - Create EntryExit (type='entry', linkedLeaveId)
4. `logAudit`

**Security Portal (`/security/entry-exit`):**
- `GET /leaves` with security role → sees approved/active leaves
- `POST /entry-exit` auto-links to leave

**Files Involved:**
- Backend: routes/index.js:2027-2215
- Frontend: pages/student/StudentLeave.jsx, pages/warden/Leaves.jsx, pages/security/SecurityEntryExit.jsx

**DB Changes:** INSERT Leave, UPDATE Leave, UPDATE Student (leaveUsed), INSERT EntryExit (2x)

**Success Path:** Student submits → warden approves → activate on departure → complete on return

**Failure Paths:**
- 400: quota exhausted / already has open leave / invalid OUTPASS timestamps
- 403: warden accessing other hostel's leave
- 404: leave not found
- 400: activate/complete from wrong status

**Edge Cases:** Concurrent leave requests at quota limit (concurrency.test.js validates)

---

## 4. Complaint Submission & Resolution

**Purpose:** Student submits complaint; warden actions with status + remark; student tracks history.

**User Trigger:** Student submits in `/student/complaints`.

**Entry Point:** `POST /api/complaints` (routes/index.js:1945)

**Execution Sequence:**
1. `requestStudent(req, res)` → student auth
2. Validate: complaintType, complaintDetails
3. Create Complaint (status=null=New, complainNumber random, registrationDate=now)
4. `addNotification('New complaint', ..., {audience: 'wardens', category: 'alert'})`
5. Return complaint (201)

**Warden Action (`POST /complaints/:id/action`):**
1. `requestUser(req, res, ['admin', ...WARDEN_ROLES])` + `canAccessRequestStudent`
2. Update Complaint: complaintStatus = status
3. Create ComplaintAction (complaintId, status, remark, now)
4. `logAudit`
5. Return updated complaint

**Student View (`GET /student/complaints`):**
- Lists own complaints with status + history (`GET /complaints/:id/history`)

**Files Involved:**
- Backend: routes/index.js:1906-2001
- Frontend: pages/student/StudentComplaints.jsx, pages/warden/WardenComplaints.jsx

**DB Changes:** INSERT Complaint, UPDATE Complaint, INSERT ComplaintAction

**Success Path:** New → In Process → Closed (with remarks at each step)

**Failure Paths:**
- 403: warden accessing other hostel's complaint / student accessing other's
- 404: complaint not found

---

## 5. Attendance Marking

**Purpose:** Warden marks daily attendance per block; students view their records.

**User Trigger:** Warden opens `/warden/attendance`, selects date/block, toggles statuses, saves.

**Entry Points:**
- `GET /warden/attendance/register` (routes/index.js:2586) — fetch register
- `PUT /warden/attendance/register` (routes/index.js:2609) — bulk upsert

**Execution Sequence (GET):**
1. `wardenUser(req)` → warden auth
2. Filter students by hostelId (+ optional blockId)
3. For each student: fetch existing Attendance for date (or null)
4. Return records with current status

**Execution Sequence (PUT):**
1. `wardenUser(req)` → warden auth
2. `withRetry + tx`:
   - For each record: `attendance.upsert` on unique (studentId, date)
3. Return ok

**Student View (`GET /student/attendance`):**
- Lists own attendance records

**Files Involved:**
- Backend: routes/index.js:2581-2633
- Frontend: pages/warden/WardenAttendance.jsx, pages/student/StudentAttendance.jsx

**DB Changes:** UPSERT Attendance (unique studentId+date)

**Success Path:** Warden saves → student sees updated status

**Failure Paths:**
- 401: unauthorized
- Concurrent submissions handled by unique constraint (concurrency.test.js validates)

---

## 6. Room Assignment (Admin/Warden Direct)

**Purpose:** Admin/warden directly assigns student to room (bypasses allocation workflow).

**Entry Point:** `PUT /api/students/:id/room` (routes/index.js:1277)

**Execution Sequence:**
1. `requestUser(req, res, ['admin', ...WARDEN_ROLES])`
2. Fetch student; check admin or same hostel
3. Resolve target room (by roomId or roomno+hostelId)
4. Validate: room in eligible hostels, not medicalReserved, available/partially_occupied, capacity
5. Check no active allocation (status ∉ rejected,cancelled) → else 409 "Use allocation workflow"
6. `withRetry + Serializable tx`:
   - Lock source + dest rooms (sorted by ID)
   - Re-check dest room capacity
   - Update source room status (if different)
   - Update dest room status
   - Update Student: roomId, hostelId, blockId, roomno, seater, active=true
   - Update User: hostelId, blockId (where regNo matches)
7. `logAudit` + `addNotification`
8. Return updated student

**Files Involved:**
- Backend: routes/index.js:1277-1404
- Frontend: pages/admin/Students.jsx (room assignment modal)

**DB Changes:** UPDATE Student, UPDATE User, UPDATE Room (2x)

**Success Path:** Student moved, rooms updated, audit logged

**Failure Paths:**
- 409: room full / unavailable / active allocation exists
- 403: warden assigning outside hostel
- 404: student/room not found

---

## 7. Notice Publication & Audience Filtering

**Purpose:** Admin publishes notices; students/wardens see filtered by audience.

**Entry Points:**
- `POST /notices` (admin create)
- `GET /notices` (student/warden list)

**Audience Filter (GET /notices):**
```javascript
// Student sees:
if (n.audience === 'all' || n.audience === 'students') return true
if (n.audience === 'girls') return student.gender === 'female'
if (n.audience === 'boys') return student.gender === 'male'
return false
```

**Files Involved:**
- Backend: routes/index.js:2636-2686
- Frontend: pages/admin/Notices.jsx, pages/student/StudentNotices.jsx, pages/warden/Notices.jsx (reused)

**DB Changes:** INSERT/UPDATE/DELETE Notice

---

## 8. Notification System

**Purpose:** Real-time-ish alerts for leave requests, allocations, complaints, etc.

**Backend Creation (in various handlers):**
```javascript
await addNotification(title, description, { audience, category, userId })
```

**Frontend Polling (NotificationsContext.jsx):**
- 30s interval + focus/visibility refresh
- GET /notifications (scoped by role)
- `requestId` guard against stale responses
- 401 → logout

**Mark Read:**
- `POST /notifications/:id/read` / `POST /notifications/read-all`

**Files Involved:**
- Backend: routes/index.js:381-555 (helpers + endpoints)
- Frontend: context/NotificationsContext.jsx, components/Navbar.jsx (bell), components/NotificationsList.jsx

**DB Changes:** INSERT Notification, UPDATE Notification (read)

**No WebSocket/Push** — polling only

---

## 9. Entry/Exit Gate Logging

**Purpose:** Security logs student gate passages; auto-links to leaves; detects late/violation.

**Entry Point:** `POST /api/entry-exit` (routes/index.js:2243)

**Execution Sequence:**
1. `guardUser(req)` → admin/security/warden
2. Fetch student; determine gate (gender-based default)
3. Late calculation:
   - inTime = girl? girlsInTime : summerInTime (from settings)
   - lateMinutes = entryTime - inTime
   - status: normal (≤0), late (1-30), violation (>30)
4. `withRetry + tx`:
   - If exit: find approved leave → leave.status='active', departure=now, linkedLeaveId
   - If entry: find active leave → leave.status='completed', actualReturn=now, linkedLeaveId
   - Create EntryExit (studentId, date, time, type, gate, status, lateMinutes, linkedLeaveId)
5. Notification on late/violation
6. Return record (201)

**Files Involved:**
- Backend: routes/index.js:2218-2313
- Frontend: pages/security/SecurityEntryExit.jsx, pages/warden/WardenEntryExit.jsx, pages/student/StudentEntryExit.jsx

**DB Changes:** INSERT EntryExit, UPDATE Leave (status + departure/actualReturn)

---

## 10. Dashboard Data Aggregation

### Admin Dashboard (`GET /admin/dashboard`)
1. `adminUser(req)`
2. Parallel fetches: hostels, rooms, students (housed), allocations, complaints, leaves
3. `roomOccupancyMap()` → roomId → occupants
4. Compute per-hostel occupancy, totals, gender splits
5. Return stats + hostel list

### Warden Dashboard (`GET /warden/dashboard`)
1. `requestUser(req, res, WARDEN_ROLES)` → warden + hostelId
2. Scoped fetches: rooms, students, allocations, complaints, leaves, blocks (hostelId)
3. Charts: complaintsByStatus, leavesByStatus, blockOccupancy
4. Return stats + charts

### Student Dashboard (`GET /student/dashboard`)
1. `studentScope(req)` → student record
2. Parallel: complaints, leaves, attendance, allocation, messMenu, notices, room, hostels
3. Compute stats: complaintsOpen, leavesPending, attendance%, leavesLeft
4. Return stats + student info + allocation + todayMess + recent items

**Files Involved:**
- Backend: routes/index.js:558-742
- Frontend: pages/admin/Dashboard.jsx, pages/warden/WardenDashboard.jsx, pages/student/StudentDashboard.jsx

---

## Summary: Critical Paths

| Feature | Auth Guard | Hostel Scoping | Serializable Tx | Notifications | Audit Log |
|---------|------------|----------------|-----------------|---------------|-----------|
| Student Create | admin/warden | warden: own hostel | Yes (User+Student) | No | Yes |
| Allocation Apply | student | N/A | Yes (check active) | Yes (wardens) | Yes |
| Allocation Decision | admin/warden | Yes | No | Yes | Yes |
| Room Allocate | admin/warden | Yes | **Yes (FOR UPDATE)** | Yes | Yes |
| Leave Create | student | N/A | Yes (quota + open check) | Yes (wardens) | No |
| Leave Decision | admin/warden | Yes | **No (Read Committed)** | No | Yes |
| Leave Activate | admin/warden | Yes | Yes | No | Yes |
| Room Assign | admin/warden | Yes | **Yes (FOR UPDATE both)** | Yes | Yes |
| Complaint Action | admin/warden | Yes | No | No | Yes |
| Entry/Exit | guard | No (security) | Yes | Yes (late) | No |