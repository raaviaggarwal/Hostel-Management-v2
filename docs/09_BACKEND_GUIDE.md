# Backend Complete Guide

## Overview

Node.js 18+ Express API with Prisma ORM, JWT authentication, role-based authorization with hostel-level scoping. Single-file router (2835 lines) with all endpoints and business logic.

## Application Startup

```
src/index.js
  → createApp() [src/app.js]
    → Express + middleware
    → router [src/routes/index.js]
  → app.listen(PORT)
  → Graceful shutdown on SIGTERM/SIGINT
```

### `src/index.js` (29 lines)
- Loads `.env` via `dotenv/config`
- Creates app, starts server
- Shutdown: closes server → `prisma.$disconnect()` → exit(0)
- Force exit after 10s timeout

### `src/app.js` (207 lines)
**Middleware pipeline (order matters):**
1. `helmet()` — security headers
2. `cors(corsOptions)` — dynamic origin validation
3. `app.options('*', cors)` — preflight
4. `express.json({ limit: '2mb' })`
5. `generalLimiter` — 1000 req/15min on `/api`
6. `loginLimiter` — 10 req/15min on `/api/auth/login`
7. `GET /health` — liveness (no DB)
8. `GET /ready` — readiness (pings DB)
9. `app.use('/api', router)` — all routes
10. Static frontend serving (if `frontend/dist` exists)
11. SPA fallback for non-API GET
12. Error handler (JSON, CORS errors → 403)
13. 404 handler

**CORS Logic:**
- Dev: `localhost:5173` + `CORS_ORIGIN` env
- Prod: `CORS_ORIGIN` only
- Credentials: true

---

## Request Lifecycle

```
HTTP Request
    │
    ▼
helmet() → CORS → body parser → rate limiters
    │
    ▼
/health, /ready (early returns)
    │
    ▼
/app.use('/api', router)
    │
    ▼
Route handler (wrapped with async catch)
    │
    ├─► getUser(req) → Bearer token → verifyToken → prisma.user.findUnique → role + tokenVersion check
    │
    ├─► Role guards (adminUser, wardenUser, roleUser, etc.)
    │
    ├─► Hostel scoping (requestStudentIds, canAccessAllocation, etc.)
    │
    ├─► Password change gate (requirePasswordChange)
    │
    ├─► Business logic (Prisma queries, transactions)
    │
    └─► ok(res, data) / fail(res, message, status)
    │
    ▼
Error handler (if thrown)
```

---

## Authentication

### JWT (`src/auth.js`)

```javascript
// Payload
{ sub: userId, role, ver: tokenVersion, iat, exp, iss, aud, jti }

// Sign
jwt.sign(payload, SECRET, { expiresIn: '2h', issuer: 'hostel-management', audience: 'hostel-management-web', jwtid: randomUUID() })

// Verify
jwt.verify(token, SECRET, { issuer, audience })
```

### Token Invalidation
- **Logout**: `POST /auth/logout` → `user.tokenVersion++`
- **Password change**: `POST /auth/change-password` → `tokenVersion++` + `mustChangePassword=false`
- **Verification**: Every request checks `user.tokenVersion === payload.ver`

### Role Constants
```javascript
WARDEN_ROLES = ['warden', 'chief_warden', 'deputy_warden', 'assistant_warden']
```

---

## Authorization System

### Guards (in `routes/index.js`)

| Guard | Purpose |
|-------|---------|
| `getUser(req)` | Any authenticated user |
| `adminUser(req)` | Role = admin |
| `wardenUser(req)` | Role ∈ WARDEN_ROLES |
| `roleUser(req, roles)` | Custom role array |
| `messUser(req)` | mess_manager, admin, wardens |
| `staffHostelUser(req)` | caretaker/housekeeping with hostelId |
| `guardUser(req)` | admin, security, wardens |
| `parentUser(req)` | parent role |
| `studentScope(req)` | Student's own Student record |

### Hostel Scoping (Critical)

```javascript
// Warden sees only their hostel's students
async function requestStudentIds(user) {
  if (user.role === 'admin' || (user.role === 'chief_warden' && !user.hostelId)) return null
  if (!user.hostelId) return []
  return prisma.student.findMany({ where: { hostelId: user.hostelId }, select: { id: true } })
}

// Allocation access
async function canAccessAllocation(user, allocation) {
  if (user.role === 'admin') return true
  if (WARDEN_ROLES.includes(user.role)) {
    if (user.role === 'chief_warden' && !user.hostelId) return true
    if (!user.hostelId) return false
    return allocation.hostelId === user.hostelId
      || (allocation.hostelId === null && allocation.hostelPrefs?.includes(user.hostelId))
  }
  // Student: own only
}
```

**Chief Warden** (`role=chief_warden`, `hostelId=null`): Sees ALL hostels.

### Password Change Enforcement

```javascript
const PASSWORD_CHANGE_EXEMPT_PATHS = ['/auth/me', '/auth/change-password', '/auth/logout']

function requirePasswordChange(req, res) {
  if (!req.user?.mustChangePassword) return null
  if (PASSWORD_CHANGE_EXEMPT_PATHS.includes(req.path)) return null
  return { error: 'Password change required', status: 403, code: 'PASSWORD_CHANGE_REQUIRED' }
}
```

---

## Business Logic — Key Flows

### 1. Student Creation (`POST /students`)
```javascript
// Admin/Warden only
// Validates: regNo, name, email, password (12+ chars, upper, lower, number, special)
// Transaction:
tx.student.create({ regNo, name, gender, year, course, ... })
tx.user.create({ username: regNo, email, password: bcrypt.hash, role: 'student', regNo })
// Warden: auto-assigned to their hostelId
```

### 2. Room Allocation Pipeline

**Student Apply:**
```
POST /allocations { hostelPrefs[], roomType? }
→ studentActiveAllocation check (no active)
→ status='applied', hostelPrefs, history=[{applied}]
```

**Warden Decision:**
```
POST /allocations/:id/decision { decision: 'approved'|'waitlist'|'rejected' }
→ status update + history
```

**Allocate Room:**
```
POST /allocations/:id/allocate { roomId? }
→ doAllocate():
  withRetry + Serializable tx:
    SELECT ... FOR UPDATE (lock room)
    Re-check room status, allocation status, student
    allocateRoomTx:
      Check capacity (current occupants < seater)
      Update allocation (roomId, bedNo, status='allocated')
      Update room status (partially_occupied/full)
      Update student (roomId, hostelId, blockId, roomno, seater, active=true)
  logAudit + addNotification
```

**Check-in:**
```
POST /allocations/:id/checkin
→ status='occupied', student.active=true
```

**Transfer:**
```
POST /allocations/:id/transfer { roomId }
→ Serializable tx locking both rooms
→ Update both room statuses, allocation, student, user
```

**Cancel:**
```
POST /allocations/:id/cancel
→ If roomId: lock room, update room status, clear student room fields
→ allocation status='cancelled'
```

### 3. Leave / Out-Pass

**Create:**
```
POST /leaves { requestType: 'LEAVE'|'OUTPASS', from, to, reason, destination, requestedDepartureAt?, expectedReturnAt? }
→ Serializable tx:
  Check no open leave (pending/approved/active)
  Check quota (leaveUsed < settings.leaveTotal)
  Create leave (status='pending', parentApproved=false)
→ addNotification to wardens
```

**OUTPASS Validation:**
- `requestedDepartureAt` < `expectedReturnAt`
- Both ISO 8601 with timezone (Z or ±HH:MM)
- Date parts match `from`/`to`

**Decision:**
```
POST /leaves/:id/decision { status: 'approved'|'rejected' }
→ withRetry + tx:
  Update leave (status, parentApproved)
  Count used → update student.leaveUsed
→ logAudit
```

**Activate (Departure):**
```
POST /leaves/:id/activate (only if status='approved')
→ tx:
  leave status='active', departure=now
  EntryExit.create(type='exit', linkedLeaveId)
→ logAudit
```

**Complete (Return):**
```
POST /leaves/:id/complete (only if status='active')
→ tx:
  leave status='completed', actualReturn=now
  EntryExit.create(type='entry', linkedLeaveId)
→ logAudit
```

### 4. Entry/Exit (Gate)

```
POST /entry-exit { studentId, type, date, time, gate }
→ Security/Admin/Warden only
→ lateMinutes = time - inTime (gender-specific)
→ status: normal / late (>0) / violation (>30min)
→ Auto-links to approved/active leave:
  exit: find approved leave → leave.status='active', departure=now
  entry: find active leave → leave.status='completed', actualReturn=now
→ Notification on late/violation
```

### 5. Complaints

```
POST /complaints { complaintType, complaintDetails, preferredVisitingHours }
→ status=null (New), notification to wardens

POST /complaints/:id/action { status, remark }
→ Complaint.complaintStatus = status
→ ComplaintAction.create(complaintId, status, remark, now)
→ logAudit
```

---

## Transaction Patterns

### Serializable Isolation (Room Operations)
```javascript
await withRetry(() =>
  prisma.$transaction(async (tx) => {
    const lockedRoom = await tx.$queryRaw`SELECT * FROM "Room" WHERE id = ${room.id} FOR UPDATE`
    // re-check
    await allocateRoomTx(tx, ...)
  }, { isolationLevel: 'Serializable' })
)
```

### Room Locking Order (Deadlock Prevention)
```javascript
const roomIds = [...new Set([sourceId, destId].filter(Number.isInteger))].sort((a,b)=>a-b)
for (const roomId of roomIds) {
  const locked = await tx.$queryRaw`SELECT * FROM "Room" WHERE id = ${roomId} FOR UPDATE`
}
```

### Retry on Serialization Errors
```javascript
async function withRetry(fn, maxRetries = 3, baseDelayMs = 50) {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try { return await fn() }
    catch (error) {
      const isSerializationError = error.code === 'P2034' || error.code === 'P2033' || error.message.includes('deadlock') || ...
      if (!isSerializationError || attempt === maxRetries) throw error
      await new Promise(r => setTimeout(r, baseDelayMs * 2**attempt + Math.random()*20))
    }
  }
}
```

---

## Public Endpoints (Security Risk)

These have **NO authentication**:
| Endpoint | Data |
|----------|------|
| `GET /hostels` | All hostels + occupancy |
| `GET /inventory` | All room inventory |
| `GET /wifi` | All WiFi APs |
| `GET /mess-menu` | Weekly menu |
| `GET /attendance` | ALL attendance records |
| `GET /admin/reports` | System stats |
| `GET /settings` | In-times, leave quota |
| `GET /medical` | Dispensary + incidents |
| `GET /notices` | All notices (student-scoped only) |
| `GET /mess/feedback` | All feedback |
| `GET /mess/complaints` | All mess complaints |
| `GET /mess/inspections` | All inspections |

---

## Error Handling

- **Async wrapper**: `wrap(fn)` catches promise rejections → Express error middleware
- **Central handler**: Logs structured error, CORS errors → 403, others → 500
- **Validation**: Inline in handlers, returns 400/409 with specific messages
- **404**: JSON `{ message: "Not found" }`

---

## Logging

```javascript
// logger.js — JSON structured
{ timestamp, level, message, ...meta }
Levels: debug(0) < info(1) < warn(2) < error(3)
Controlled by LOG_LEVEL env (default: info)
```

---

## Configuration

| Variable | Default | Required |
|----------|---------|----------|
| DATABASE_URL | — | Yes (prod) |
| DIRECT_URL | — | Prisma CLI |
| PORT | 5000 | No |
| NODE_ENV | development | No |
| JWT_SECRET | 'dev-secret' | **Yes (prod)** |
| JWT_EXPIRES_IN | '2h' | No |
| BCRYPT_ROUNDS | 10 | No |
| CORS_ORIGIN | 'http://localhost:5173' | No |
| TEST_DATABASE_URL | — | Tests only |
| LOG_LEVEL | 'info' | No |

---

## Testing

- **Framework**: Vitest + Supertest
- **Test DB**: Isolated PostgreSQL (`hostel_management_test`)
- **Seeding**: `beforeEach` → `seedDatabase(prisma)` (full reseed)
- **Coverage**: 10 test files, 100+ scenarios
- **Run**: `npm test` (vitest run)

---

## Deployment

### Build (package.json)
```json
"build": "npx prisma generate && npx prisma migrate deploy && node --check src/index.js"
```

### Render
- Build: `npm ci && npm run build`
- Start: `npm start`
- Env: DATABASE_URL, DIRECT_URL, JWT_SECRET, CORS_ORIGIN, NODE_ENV=production

### Health Checks
- `/health` — liveness
- `/ready` — readiness (DB connectivity)

---

## Known Issues

| Issue | Location | Severity |
|-------|----------|----------|
| God router file (2835 lines) | routes/index.js | Maintainability |
| Public endpoints (12+) | routes/index.js | Security |
| No request validation library | routes/index.js | Consistency |
| Leave decision uses Read Committed | routes/index.js:2129 | Race condition |
| Password change middleware on all requests | routes/index.js:225 | Performance |
| No API versioning | All routes | Breaking changes |
| String dates (not DateTime) | Prisma schema | Query limitations |
| Denormalized fields | Student, Allocation | Sync bugs |
| Commented dead code | app.js:1-55 | Cleanliness |