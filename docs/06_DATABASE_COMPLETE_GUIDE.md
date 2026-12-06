# Database Complete Guide

## Overview

PostgreSQL 17 with Prisma ORM (6.19.3). 29 models, 12 migrations, deterministic seed.

## Entity Relationship Diagram

```mermaid
erDiagram
    USER ||--o{ STUDENT : "regNo"
    USER ||--o{ ALLOCATION : "via studentId"
    HOSTEL ||--o{ BLOCK : "hostelId"
    HOSTEL ||--o{ ROOM : "hostelId"
    BLOCK ||--o{ ROOM : "blockId"
    ROOM ||--o{ ALLOCATION : "roomId"
    ROOM ||--o{ INVENTORY_ITEM : "roomId"
    STUDENT ||--o{ ALLOCATION : "studentId"
    STUDENT ||--o{ ATTENDANCE : "studentId"
    STUDENT ||--o{ ENTRY_EXIT : "studentId"
    STUDENT ||--o{ LEAVE : "studentId"
    STUDENT ||--o{ COMPLAINT : "studentId"
    STUDENT ||--o{ MESS_FEEDBACK : "studentId"
    STUDENT ||--o{ MESS_COMPLAINT : "studentId"
    STUDENT ||--o{ MEDICAL_INCIDENT : "studentId"
    COMPLAINT ||--o{ COMPLAINT_ACTION : "complaintId"
    HOSTEL ||--o{ HOUSEKEEPING_TASK : "hostelId"
    HOSTEL ||--o{ WIFI_ACCESS_POINT : "hostelId"
    LEAVE ||--o{ ENTRY_EXIT : "linkedLeaveId"

    USER {
        int id PK
        string name
        string username UK
        string email UK
        string password
        string role
        string regNo
        int hostelId FK
        int blockId FK
        int studentId FK
        int tokenVersion
        boolean mustChangePassword
    }

    HOSTEL {
        int id PK
        string code UK
        string name
        string gender
        string type
        string campus
        string address
        int seats
        int roomCount
        string note
    }

    BLOCK {
        int id PK
        int hostelId FK
        string name
    }

    ROOM {
        int id PK
        int hostelId FK
        int blockId FK
        int floor
        string roomNo
        string type
        int seater
        string status
        boolean medicalReserved
    }

    STUDENT {
        int id PK
        string regNo UK
        string name
        string gender
        int year
        string course
        float cgpa
        string contactno
        string emailid
        int roomId FK
        int hostelId FK
        int blockId FK
        string roomno
        int seater
        string stayfrom
        string guardianName
        string guardianRelation
        string guardianContactno
        boolean active
        int leaveUsed
    }

    ALLOCATION {
        int id PK
        int studentId FK
        string studentName
        string regNo
        string gender
        int year
        Json hostelPrefs
        string roomType
        string status
        int hostelId FK
        int roomId FK
        string roomNo
        int bedNo
        string appliedDate
        string updatedDate
        Json history
    }

    LEAVE {
        int id PK
        int studentId FK
        string studentName
        string from
        string to
        string reason
        string destination
        boolean parentApproved
        string status
        string actualReturn
        string departure
        string requestType
        string requestedDepartureAt
        string expectedReturnAt
    }

    COMPLAINT {
        int id PK
        int complainNumber
        int studentId FK
        string studentName
        string complaintType
        string complaintDetails
        string complaintStatus
        string registrationDate
        string preferredVisitingHours
    }

    COMPLAINT_ACTION {
        int id PK
        int complaintId FK
        string complaintStatus
        string remark
        string postingDate
    }

    ATTENDANCE {
        int id PK
        int studentId FK
        string date
        string status
        @@unique(studentId, date)
    }

    ENTRY_EXIT {
        int id PK
        int studentId FK
        string date
        string time
        string type
        string gate
        string status
        int lateMinutes
        int linkedLeaveId FK
    }

    NOTICE {
        int id PK
        string title
        string body
        string category
        string audience
        string date
        string expiryDate
        string priority
        boolean active
    }

    NOTIFICATION {
        int id PK
        string title
        string description
        boolean read
        string date
        string audience
        string category
        int userId FK
    }

    SETTING {
        int id PK
        string hostelName
        string messDinnerTime
        string wardenContact
        string summerInTime
        string winterInTime
        string girlsInTime
        int leaveTotal
    }
```

## Table-by-Table Details

### User
| Column | Type | Constraints | Purpose |
|--------|------|-------------|---------|
| id | SERIAL | PK | Auto-increment |
| name | TEXT | NOT NULL | Display name |
| username | TEXT | NOT NULL, UNIQUE | Login identifier (regNo for students) |
| email | TEXT | NOT NULL, UNIQUE | Contact, password reset |
| password | TEXT | NOT NULL | bcrypt hash |
| role | TEXT | NOT NULL | admin, warden, chief_warden, deputy_warden, assistant_warden, caretaker, mess_manager, security, housekeeping, student, parent |
| regNo | TEXT | NULLABLE | Links to Student (student role only) |
| hostelId | INT | NULLABLE, FK→Hostel.id | Warden/caretaker/housekeeping assignment |
| blockId | INT | NULLABLE, FK→Block.id | Block assignment |
| studentId | INT | NULLABLE | Parent link to Student |
| tokenVersion | INT | DEFAULT 0 | JWT invalidation counter |
| mustChangePassword | BOOLEAN | DEFAULT false | Forced password change flag |

**Access patterns:** Auth lookup by username/email; token verification loads user by ID; warden scoping by hostelId.

### Hostel
| Column | Type | Constraints | Purpose |
|--------|------|-------------|---------|
| id | SERIAL | PK | |
| code | TEXT | NOT NULL, UNIQUE | Short code (AZ, SH, PM, GJ, GS, AZX, SHX) |
| name | TEXT | NOT NULL | Full name |
| gender | TEXT | NOT NULL | 'male' or 'female' |
| type | TEXT | NOT NULL | 'freshers' or 'seniors' |
| campus | TEXT | NOT NULL | 'campus' or 'off-campus' |
| address | TEXT | NOT NULL | Physical address |
| seats | INT | NOT NULL | Total capacity (triple*3 + double*2 + single) |
| roomCount | INT | NOT NULL | Total rooms |
| note | TEXT | NULLABLE | Off-campus pricing notes |

**Access patterns:** List all (admin dashboard); filter by gender+type (student eligibility); occupancy calculations.

### Block
| Column | Type | Constraints |
|--------|------|-------------|
| id | SERIAL | PK |
| hostelId | INT | NOT NULL, FK→Hostel.id ON DELETE CASCADE |
| name | TEXT | NOT NULL |

**Purpose:** Wings within hostels (e.g., "A Wing", "East Wing"). Room belongs to Block.

### Room
| Column | Type | Constraints | Values |
|--------|------|-------------|--------|
| id | SERIAL | PK | |
| hostelId | INT | NOT NULL, FK→Hostel.id | |
| blockId | INT | NOT NULL, FK→Block.id | |
| floor | INT | NOT NULL | 1-5 typically |
| roomNo | TEXT | NOT NULL | e.g., "AZ-01-001" |
| type | TEXT | NOT NULL | 'single', 'double', 'triple' |
| seater | INT | NOT NULL | 1, 2, or 3 |
| status | TEXT | NOT NULL | 'available', 'partially_occupied', 'full', 'maintenance', 'medical_reserved', 'cleaning', 'blocked' |
| medicalReserved | BOOLEAN | DEFAULT false | Excludes from allocation |

**Status transitions:**
- available → partially_occupied (1 occupant) → full (seater occupants)
- full → available (all leave)
- available ↔ maintenance/cleaning/blocked (admin)
- single available → medical_reserved (admin, then back to available)

**Indexes:** No explicit indexes beyond PK/FK.

### Student
| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| id | SERIAL | PK | |
| regNo | TEXT | NOT NULL, UNIQUE | University registration number |
| name | TEXT | NOT NULL | |
| gender | TEXT | NOT NULL | 'male' / 'female' |
| year | INT | NOT NULL | 1-4 |
| course | TEXT | NOT NULL | e.g., 'Bachelor of Technology' |
| cgpa | DOUBLE PRECISION | NOT NULL | |
| contactno | TEXT | NOT NULL | Phone |
| emailid | TEXT | NOT NULL | Email |
| roomId | INT | NULLABLE, FK→Room.id | Current room |
| hostelId | INT | NULLABLE, FK→Hostel.id | Current hostel |
| blockId | INT | NULLABLE, FK→Block.id | Current block |
| roomno | TEXT | NULLABLE | Denormalized room number |
| seater | INT | NULLABLE | Denormalized room seater |
| stayfrom | TEXT | NULLABLE | YYYY-MM-DD |
| guardianName | TEXT | NOT NULL | |
| guardianRelation | TEXT | NOT NULL | |
| guardianContactno | TEXT | NOT NULL | |
| active | BOOLEAN | NOT NULL | Currently housed |
| leaveUsed | INT | DEFAULT 0 | Count of approved+active+completed leaves |

**Denormalization:** `roomno`, `seater`, `hostelId`, `blockId` duplicated from Room for list performance.

### Allocation
| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| id | SERIAL | PK | |
| studentId | INT | NOT NULL, FK→Student.id | |
| studentName | TEXT | NOT NULL | Denormalized |
| regNo | TEXT | NOT NULL | Denormalized |
| gender | TEXT | NOT NULL | Denormalized |
| year | INT | NOT NULL | Denormalized |
| hostelPrefs | JSONB | NOT NULL | Array of hostel IDs in preference order |
| roomType | TEXT | NULLABLE | 'single', 'double', 'triple' |
| status | TEXT | NOT NULL | 'applied', 'under_review', 'approved', 'waitlisted', 'allocated', 'occupied', 'rejected', 'cancelled' |
| hostelId | INT | NULLABLE, FK→Hostel.id | Assigned hostel |
| roomId | INT | NULLABLE, FK→Room.id | Assigned room |
| roomNo | TEXT | NULLABLE | Denormalized |
| bedNo | INT | NULLABLE | 1-based |
| appliedDate | TEXT | NOT NULL | YYYY-MM-DD |
| updatedDate | TEXT | NOT NULL | YYYY-MM-DD |
| history | JSONB | NOT NULL | [{status, date, by, note}] |

**Status flow:** applied → under_review → approved/waitlisted/rejected → (if approved/waitlisted) → allocated → checkin → occupied → transfer/cancel

### Leave (merged Leave + Outpass)
| Column | Type | Constraints | Notes |
|--------|------|-------------|-------|
| id | SERIAL | PK | |
| studentId | INT | NOT NULL, FK→Student.id | |
| studentName | TEXT | NOT NULL | Denormalized |
| from | TEXT | NOT NULL | YYYY-MM-DD |
| to | TEXT | NOT NULL | YYYY-MM-DD |
| reason | TEXT | NOT NULL | |
| destination | TEXT | NOT NULL | |
| parentApproved | BOOLEAN | NOT NULL | |
| status | TEXT | NOT NULL | 'pending', 'approved', 'rejected', 'active', 'completed' |
| actualReturn | TEXT | NULLABLE | YYYY-MM-DD HH:mm:ss |
| departure | TEXT | NULLABLE | YYYY-MM-DD HH:mm:ss |
| requestType | TEXT | DEFAULT 'LEAVE' | 'LEAVE' or 'OUTPASS' |
| requestedDepartureAt | TEXT | NULLABLE | ISO 8601 with TZ (OUTPASS only) |
| expectedReturnAt | TEXT | NULLABLE | ISO 8601 with TZ (OUTPASS only) |

**Quota:** `settings.leaveTotal` (default 12) — counts `status IN ('approved','active','completed')`.

**Unique constraint (app-level):** No concurrent `status IN ('pending','approved','active')` for same student.

### Complaint
| Column | Type | Constraints |
|--------|------|-------------|
| id | SERIAL | PK |
| complainNumber | INT | NOT NULL | Random 9-digit |
| studentId | INT | NOT NULL, FK→Student.id |
| studentName | TEXT | NOT NULL |
| complaintType | TEXT | NOT NULL | 'Electrical', 'Plumbing', 'Internet', 'Room', 'Other' |
| complaintDetails | TEXT | NOT NULL |
| complaintDoc | JSONB | NULLABLE | Unused |
| complaintStatus | TEXT | NULLABLE | 'In Process', 'Closed' (null = New) |
| registrationDate | TEXT | NOT NULL | YYYY-MM-DD HH:mm:ss |
| preferredVisitingHours | TEXT | NULLABLE | e.g., '10-12' |

### ComplaintAction
| Column | Type | Constraints |
|--------|------|-------------|
| id | SERIAL | PK |
| complaintId | INT | NOT NULL, FK→Complaint.id ON DELETE CASCADE |
| complaintStatus | TEXT | NOT NULL |
| remark | TEXT | NOT NULL |
| postingDate | TEXT | NOT NULL | YYYY-MM-DD HH:mm:ss |

### Attendance
| Column | Type | Constraints |
|--------|------|-------------|
| id | SERIAL | PK |
| studentId | INT | NOT NULL, FK→Student.id |
| date | TEXT | NOT NULL | YYYY-MM-DD |
| status | TEXT | NOT NULL | 'present', 'absent', 'leave' |
| @@unique(studentId, date) | | |

### EntryExit
| Column | Type | Constraints |
|--------|------|-------------|
| id | SERIAL | PK |
| studentId | INT | NOT NULL, FK→Student.id |
| date | TEXT | NOT NULL | YYYY-MM-DD |
| time | TEXT | NOT NULL | HH:mm |
| type | TEXT | NOT NULL | 'entry', 'exit' |
| gate | TEXT | NOT NULL | 'Main Gate', 'Girls Hostel Gate' |
| status | TEXT | NOT NULL | 'normal', 'late', 'violation' |
| lateMinutes | INT | DEFAULT 0 | Minutes past in-time |
| linkedLeaveId | INT | NULLABLE, FK→Leave.id | Auto-linked on activate/complete |

### Notice
| Column | Type | Constraints |
|--------|------|-------------|
| id | SERIAL | PK |
| title | TEXT | NOT NULL |
| body | TEXT | NOT NULL |
| category | TEXT | NOT NULL |
| audience | TEXT | NOT NULL | 'all', 'students', 'wardens', 'girls', 'boys' |
| date | TEXT | NOT NULL | YYYY-MM-DD |
| expiryDate | TEXT | NULLABLE | YYYY-MM-DD |
| priority | TEXT | NOT NULL | 'normal', 'high', 'low' |
| active | BOOLEAN | NOT NULL |

### Notification
| Column | Type | Constraints |
|--------|------|-------------|
| id | SERIAL | PK |
| title | TEXT | NOT NULL |
| description | TEXT | NOT NULL |
| read | BOOLEAN | NOT NULL |
| date | TEXT | NOT NULL | YYYY-MM-DD |
| audience | TEXT | DEFAULT 'all' | 'all', 'wardens', 'students', 'hostel:N' |
| category | TEXT | DEFAULT 'info' | 'info', 'success', 'warning', 'alert' |
| userId | INT | NULLABLE | Personal notification |

### Setting (singleton)
| Column | Type | Default |
|--------|------|---------|
| id | SERIAL | PK |
| hostelName | TEXT | 'JUIT Hostels' |
| messDinnerTime | TEXT | '8:30 PM' |
| wardenContact | TEXT | '01792-123456' |
| summerInTime | TEXT | '8:00 PM' |
| winterInTime | TEXT | '7:30 PM' |
| girlsInTime | TEXT | '9:30 PM' |
| leaveTotal | INT | 12 |

### Other Models
- **MessMenu**: 7 rows (Monday-Sunday), meals per day
- **MessFeedback**: Student ratings (1-5) per category + overall
- **MessComplaint**: Student mess complaints with status
- **MessInspection**: Hygiene inspections with area, rating, remarks
- **WifiAccessPoint**: Per-hostel APs with status, downtime, issues (JSON)
- **MedicalDispensary**: Singleton with doctor, nurse, contacts
- **MedicalIncident**: Student medical events with status, parentNotified
- **CommitteeMember**: Name + role
- **CommitteeMeeting**: date, agenda, decisions (JSON), actionItems (JSON)
- **AuditLog**: actor, action, entity, target, before, after, timestamp, actorId, actorRole, ip, userAgent

---

## Migration History

| Migration | Date | Changes |
|-----------|------|---------|
| 20260816000000_init | Aug 16 | Initial 29 tables (with MaintenanceTicket, Fee, Visitor, Outpass) |
| 20260818042235_fee_due_date_optional | Aug 18 | Fee.dueDate nullable |
| 20260820045501_phase1_complaints | Aug 20 | Complaint.preferredVisitingHours, ComplaintAction |
| 20260820060000_phase2_remove_maintenance | Aug 20 | Drop MaintenanceTicket |
| 20260820070000_phase3_remove_visitors | Aug 20 | Drop Visitor |
| 20260820080000_phase4_remove_fees | Aug 20 | Drop Fee |
| 20260820090000_phase5_merge_leave_outpass | Aug 20 | Merge Outpass into Leave (requestType, requestedDepartureAt, expectedReturnAt) |
| 20260820100000_phase6_auth_token_version | Aug 20 | Add User.tokenVersion |
| 20260820110000_phase7_audit_enrich | Aug 20 | Add AuditLog.actorId, actorRole, ip, userAgent |
| 20260820120000_phase8_notifications | Aug 20 | Add Notification table |
| 20261113000000_add_leave_request_type | Nov 13 | Add Leave.requestType, requestedDepartureAt, expectedReturnAt (re-add after merge?) |
| 20261118113011_add_must_change_password | Nov 18 | Add User.mustChangePassword; unique indexes on Attendance(studentId,date) and Hostel.code |

---

## Transaction Patterns

### Serializable Isolation (Room Allocation)
```javascript
// doAllocate (routes/index.js:353-379)
await withRetry(() =>
  prisma.$transaction(async (tx) => {
    const lockedRoom = await tx.$queryRaw`SELECT * FROM "Room" WHERE id = ${room.id} FOR UPDATE`
    // re-check room status, allocation status, student
    await allocateRoomTx(tx, ...)
  }, { isolationLevel: 'Serializable' })
)
```
- **Purpose**: Prevents double-booking the last bed
- **Retry**: `withRetry` handles P2033/P2034 serialization failures

### Room Assignment (Student Room PUT)
```javascript
// routes/index.js:1322-1388
await withRetry(() =>
  prisma.$transaction(async (tx) => {
    // Lock both source and dest rooms (sorted by ID to prevent deadlock)
    for (const roomId of roomIds) {
      const locked = await tx.$queryRaw`SELECT * FROM "Room" WHERE id = ${roomId} FOR UPDATE`
    }
    // Update both rooms' statuses, student, user
  }, { isolationLevel: 'Serializable' })
)
```

### Leave Creation
```javascript
// routes/index.js:2075-2102
await withRetry(() =>
  prisma.$transaction(async (tx) => {
    const openLeave = await tx.leave.findFirst({ where: { studentId, status: { in: ['pending','active'] } } })
    const used = await tx.leave.count({ where: { studentId, status: { in: ['approved','active','completed'] } } })
    if (used >= leaveTotal) throw...
    return tx.leave.create(...)
  }, { isolationLevel: 'Serializable' })
)
```

### Leave Decision (Approval) — Uses DEFAULT isolation (Read Committed)
```javascript
// routes/index.js:2129-2146 — NO isolationLevel specified!
await withRetry(() =>
  prisma.$transaction(async (tx) => {
    await tx.leave.update(...)
    await tx.leave.count(...)
    await tx.student.updateMany(...)
  })
)
```
**Risk**: Race on leave quota (see concurrency.test.js:381-430).

---

## Seed Data Summary

| Entity | Count |
|--------|-------|
| Hostels | 7 |
| Blocks | 8 |
| Rooms | 379 |
| Users (staff) | 10 |
| Students | ~50 |
| Allocations | ~50 (occupied + pipeline) |
| Complaints | 6 |
| ComplaintActions | 4 |
| InventoryItems | 9 |
| HousekeepingTasks | 4 |
| MessMenu | 7 |
| MessFeedback | 2 |
| MessComplaints | 1 |
| MessInspections | 2 |
| Attendance | 20 |
| EntryExit | 4 |
| Leaves | 4 |
| WifiAccessPoints | 3 |
| MedicalIncidents | 1 |
| CommitteeMembers | 4 |
| CommitteeMeetings | 1 |
| AuditLogs | 2 |
| Notices | 2 |
| Notifications | 2 |
| Setting | 1 |

---

## Concurrency & Consistency

| Scenario | Protection |
|----------|------------|
| Last bed allocation | Serializable tx + row lock + `withRetry` |
| Room transfer | Serializable tx + lock both rooms (sorted ID) |
| Student room assignment | Serializable tx + lock source+dest |
| Attendance upsert | Unique index (studentId, date) |
| Leave quota | Serializable tx (creation), **NOT** on decision |
| Duplicate leave prevention | App-level check + unique constraint? (no DB constraint) |

---

## Missing Indexes (Performance)

| Query | Missing Index |
|-------|---------------|
| `allocation` by studentId + status | `(studentId, status)` |
| `leave` by studentId + status | `(studentId, status)` |
| `complaint` by studentId + status | `(studentId, complaintStatus)` |
| `entryExit` by studentId + date | `(studentId, date)` |
| `notification` by userId + audience | Composite? |
| `auditLog` by actor + entity + timestamp | Composite? |

---

## Backup & Recovery

- **Local**: docker-compose volume `./database/data` → persistent
- **Production**: Prisma Postgres managed backups (daily, point-in-time recovery)
- **Seed safety**: `seedDatabase()` refuses non-test DBs (checks `current_database()`)
- **Dump**: `backend/hostel_management_new.dump` (pg_dump backup)

---

## Sample Records (Synthetic)

```sql
-- User (admin)
INSERT INTO "User" (name, username, email, password, role, tokenVersion, mustChangePassword)
VALUES ('System Admin', 'admin', 'admin@hostel.com', '$2a$10$...', 'admin', 0, false);

-- Student
INSERT INTO "Student" (regNo, name, gender, year, course, cgpa, contactno, emailid, active, leaveUsed, guardianName, guardianRelation, guardianContactno)
VALUES ('231030101', 'Aarav Sharma', 'male', 1, 'Bachelor of Technology', 7.5, '9123456789', 'aarav@hostel.com', true, 0, 'Mr. Guardian', 'Father', '9876500000');

-- Allocation (pipeline)
INSERT INTO "Allocation" (studentId, studentName, regNo, gender, year, hostelPrefs, status, appliedDate, updatedDate, history)
VALUES (10, 'Aarav Sharma', '231030101', 'male', 1, '[1]', 'applied', '2026-08-05', '2026-08-05', '[{"status":"applied","date":"2026-08-05","by":"Aarav Sharma","note":"Application submitted"}]');

-- Leave (OUTPASS)
INSERT INTO "Leave" (studentId, studentName, from, to, reason, destination, parentApproved, status, requestType, requestedDepartureAt, expectedReturnAt)
VALUES (40, 'Raavi Aggarwal', '2026-11-15', '2026-11-15', 'Personal errand', 'Solan', false, 'pending', 'OUTPASS', '2026-11-15T08:30:00.000Z', '2026-11-15T15:00:00.000Z');
```

---

## Database Lifecycle: Room Allocation

```mermaid
sequenceDiagram
    participant S as Student
    participant W as Warden
    participant A as Allocation
    participant R as Room
    participant ST as Student

    S->>A: POST /allocations {hostelPrefs} → status=applied
    W->>A: POST /allocations/:id/decision {decision:approved} → status=approved
    W->>A: POST /allocations/:id/allocate {roomId}
    A->>R: SELECT ... FOR UPDATE (lock)
    A->>A: Check room status & capacity
    A->>R: UPDATE status (partially_occupied/full)
    A->>ST: UPDATE roomId, hostelId, blockId, roomno, seater, active=true
    A->>A: UPDATE status=allocated, bedNo, roomNo, history
    A->>W: Returns allocation
    W->>A: POST /allocations/:id/checkin → status=occupied, student.active=true
```

---

## Known Data Quality Issues

| Issue | Location | Impact |
|-------|----------|--------|
| String dates instead of DateTime | All models | Timezone ambiguity, no range queries |
| Denormalized fields (roomno, seater, hostelId on Student) | Student | Sync bugs possible (see room assignment) |
| No FK on Student.roomId | Student | Orphaned roomId possible |
| JSON arrays without schema | hostelPrefs, history, decisions | Invalid data possible |
| Unique constraint on Attendance only added in migration 20261118 | Attendance | Duplicate attendance possible before Nov 2026 |
| No NOT NULL on Setting fields | Setting | Incomplete settings possible |