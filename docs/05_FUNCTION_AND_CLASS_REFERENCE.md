# Function & Class Reference

## Backend — `src/routes/index.js` Helpers

| Item | File | Purpose | Inputs | Outputs | Called By | Side Effects |
|------|------|---------|--------|---------|-----------|--------------|
| `wrap` | routes/index.js:16 | Wrap async route handlers to forward errors to Express error middleware | (fn) | wrapped handler | Router method override at module load | None |
| `ok` | routes/index.js:22 | Success response helper | (res, body, status=200) | 200 JSON | All handlers | Sends response |
| `fail` | routes/index.js:23 | Error response helper | (res, message, status=400, meta) | status JSON | All handlers | Sends response |
| `today` | routes/index.js:25 | Current date string | () | YYYY-MM-DD | Many | None |
| `now` | routes/index.js:26 | Current datetime string | () | YYYY-MM-DD HH:mm:ss | Many | None |
| `num` | routes/index.js:27 | Safe number conversion | (value) | Number | Many | None |
| `pick` | routes/index.js:28 | Whitelist object keys | (obj, keys) | filtered obj | Many update handlers | None |
| `timeToMinutes` | routes/index.js:35 | Parse time string to minutes | (t) | minutes | Entry/exit late calc | None |
| `withRetry` | routes/index.js:46 | Retry on serialization errors with exponential backoff | (fn, maxRetries=3, baseDelayMs=50) | fn result | doAllocate, allocation tx, leave create | Retry with delay |
| `getUser` | routes/index.js:70 | Authenticated user from Bearer token | (req) | user or null | All role guards | Caches req.user |
| `adminUser` | routes/index.js:88 | Admin role check | (req) | user or null | Admin endpoints | None |
| `wardenUser` | routes/index.js:93 | Warden role check | (req) | user or null | Warden endpoints | None |
| `roleUser` | routes/index.js:98 | Generic role check | (req, roles) | user or null | Several | None |
| `messUser` | routes/index.js:103 | Mess manager/admin/warden | (req) | user or null | Mess endpoints | None |
| `staffHostelUser` | routes/index.js:107 | Caretaker/housekeeping with hostel | (req) | user or null | Housekeeping | None |
| `guardUser` | routes/index.js:114 | Admin/security/warden | (req) | user or null | Entry/exit POST | None |
| `parentUser` | routes/index.js:121 | Parent role | (req) | user or null | Parent endpoint | None |
| `studentScope` | routes/index.js:125 | Student's own record | (req) | student or null | Student endpoints | None |
| `requestUser` | routes/index.js:131 | Auth + role + warden-hostel + pw-change | (req, res, roles) | user or null | Many | Sends 401/403 |
| `requestStudent` | routes/index.js:153 | Student record | (req, res) | student or null | Student POST endpoints | Sends 401/404 |
| `requestStudentIds` | routes/index.js:168 | Hostel-scoped student IDs | (user) | ids[] or null | List scoping | DB query |
| `canAccessRequestStudent` | routes/index.js:178 | Can user access student's data | (user, studentId) | boolean | Detail/action endpoints | DB query |
| `canAccessAllocation` | routes/index.js:199 | Can user access allocation | (user, allocation) | boolean | Allocation endpoints | DB query |
| `requirePasswordChange` | routes/index.js:225 | mustChangePassword gate | (req, res) | error or null | requestUser, getUserOrFail | None |
| `getUserOrFail` | routes/index.js:232 | Auth + role + warden-hostel + pw-change alt | (req, res, allowedRoles) | user or null | Some endpoints | Sends 401/403 |
| `roomOccupancyMap` | routes/index.js:255 | roomId → students map | () | Map | Dashboards, room lists | DB query |
| `roomStatusLabel` | routes/index.js:266 | Derive display status | (room, occupants) | status string | Room lists | None |
| `complaintStatusFilter` | routes/index.js:272 | Status predicates | — | functions | Complaint list | None |
| `countBy` | routes/index.js:279 | Group-count reducer | (arr, fn) | object | Dashboards | None |
| `studentActiveAllocation` | routes/index.js:287 | Latest active allocation | (student) | allocation or null | Student list | DB query |
| `eligibleHostels` | routes/index.js:294 | Filter eligible hostels | (student) | hostels[] | Allocation/assignment | DB query |
| `findRoomFor` | routes/index.js:303 | Find available room | (student, roomType, hostelId) | room or null | doAllocate | DB query |
| `allocateRoomTx` | routes/index.js:313 | Allocate within transaction | (tx, allocation, room, actorName, student) | updated allocation | doAllocate | DB writes |
| `doAllocate` | routes/index.js:353 | Allocate room with locking + retry | (allocation, room, actorName, meta) | allocation | POST /allocations/:id/allocate | DB writes, audit, notification |
| `addNotification` | routes/index.js:381 | Create notification | (title, description, opts) | notification | Many | DB write |
| `auditMeta` | routes/index.js:395 | Extract audit metadata | (req) | meta object | logAudit calls | None |
| `logAudit` | routes/index.js:402 | Create audit log | (actor, action, entity, target, before, after, meta) | auditLog | Many | DB write |
| `paginate` | routes/index.js:420 | DB pagination | (req, model, args) | {items,total,page,pageSize,totalPages} | Some list endpoints | DB query |
| `paginateList` | routes/index.js:432 | In-memory pagination | (req, items) | paginated | List endpoints | None |
| `pageFrom` | routes/index.js:444 | Parse page params | (req) | {page,pageSize} | paginateList | None |

## Backend — Auth (`src/auth.js`)

| Item | Purpose | Inputs | Outputs |
|------|---------|--------|---------|
| `signToken` | Sign JWT | (user) | token string |
| `verifyToken` | Verify JWT | (token) | payload or throw |
| `publicUser` | Strip password | (user) | user without password |

## Backend — App (`src/app.js`)

| Item | Purpose | Inputs | Outputs |
|------|---------|--------|---------|
| `buildCorsOptions` | Build CORS options | () | options object |
| `createApp` | Create Express app | () | app instance |

## Backend — Prisma (`src/prisma.js`)

| Item | Purpose | Inputs | Outputs |
|------|---------|--------|---------|
| `getTestDatabaseUrl` | Validate test DB URL | () | url or undefined |

## Backend — Logger (`src/logger.js`)

| Item | Purpose | Inputs | Outputs |
|------|---------|--------|---------|
| `formatLog` | Format log entry | (level, message, meta) | JSON string |
| `shouldLog` | Check if level allows | (level) | boolean |
| `logger.debug/info/warn/error` | Log methods | (message, meta) | console output |

## Backend — Seed (`prisma/seed.js`)

| Item | Purpose | Inputs | Outputs |
|------|---------|--------|---------|
| `getCurrentDatabaseName` | Get current DB name | (prisma) | string |
| `resetSequences` | Resync autoincrement | (prisma) | void |
| `seedDatabase` | Seed all data | (prisma) | void (throws if wrong DB) |
| `generateRooms` | Generate room objects | () | rooms[] |
| `allocateRoom` | Find room for student | (hostelId) | room or null |
| `makeStudents` | Generate student objects | () | students[] |
| `buildAllocations` | Generate allocation objects | () | allocations[] |

## Frontend — API Client (`src/api/client.js`)

| Item | Purpose | Inputs | Outputs |
|------|---------|--------|---------|
| `apiFetch` | Fetch with auth + error handling | (path, options) | parsed JSON or throw |
| `readToken` | Read token from localStorage | () | string or null |
| `authApi.login` | Login | (payload) | response |
| `authApi.me` | Get current user | () | response |
| `authApi.logout` | Logout | () | response |
| `resourceApi.*` | CRUD helpers | (path, id, payload) | response |

## Frontend — Auth Context

| Item | Purpose | Inputs | Outputs |
|------|---------|--------|---------|
| `isSessionValid` | Check session | () | boolean |
| `AuthProvider` | Provide auth context | ({children}) | Provider |
| `useAuth` | Hook for auth | () | {token,user,isAuthenticated,login,logout,toggleSidebar,sidebarOpen} |
| `readUser` | Read user from localStorage | () | user or null |

## Frontend — Notifications Context

| Item | Purpose | Inputs | Outputs |
|------|---------|--------|---------|
| `NotificationsProvider` | Provide notifications | ({children}) | Provider |
| `useNotifications` | Hook for notifications | () | {items,unreadCount,refresh,addNotification,markAllRead,markRead} |

## Frontend — Hooks

| Item | Purpose | Inputs | Outputs |
|------|---------|--------|---------|
| `useResource` | Data fetching + polling | (path, opts) | {data,setData,loading,error,reload} |
| `useTableFilter` | Client-side filter | (items, fields) | {query,setQuery,filtered} |

## Frontend — Route Guards

| Item | Purpose | Inputs | Outputs |
|------|---------|--------|---------|
| `ProtectedRoute` | Role guard | ({roles}) | Outlet or redirect |

## Major Function Call Chains

### 1. Login
```
Login.jsx (submit)
  → authApi.login(payload)
    → apiFetch('/auth/login', POST)
      → Express POST /auth/login (routes/index.js:451)
        → prisma.user.findFirst
        → bcrypt.compareSync
        → signToken(user)
        → ok(res, { token, user })
  → AuthContext.login(token, user)
    → localStorage.setItem
    → setState
```

### 2. Student Creates Leave
```
StudentLeave.jsx (submit)
  → resourceApi.post('/leaves', payload)
    → apiFetch('/leaves', POST)
      → Express POST /leaves (routes/index.js:2027)
        → requestStudent(req, res)
          → getUser(req) → verifyToken → prisma.user.findUnique
          → prisma.student.findUnique
        → validate requestType, dates
        → prisma.setting.findFirst (quota)
        → withRetry(() => prisma.$transaction(async tx => {
            → tx.leave.findFirst (no open)
            → tx.leave.count (quota)
            → tx.leave.create
          }, { isolationLevel: 'Serializable' }))
        → addNotification
        → ok(res, leave, 201)
  → reload() → useResource refetch
```

### 3. Warden Allocates Room
```
WardenAllocations.jsx (Allocate button)
  → resourceApi.post(`/allocations/${id}/allocate`, {roomId})
    → apiFetch POST
      → Express POST /allocations/:id/allocate (routes/index.js:1653)
        → requestUser(req, res, ['admin', ...WARDEN_ROLES])
        → prisma.allocation.findUnique
        → canAccessAllocation(user, allocation)
        → find room (manual or auto via findRoomFor)
        → doAllocate(allocation, room, 'Warden', auditMeta(req))
          → withRetry(() => prisma.$transaction(async tx => {
              → tx.$queryRaw SELECT ... FOR UPDATE (lock room)
              → re-check room status
              → re-check allocation status
              → tx.student.findUnique
              → allocateRoomTx(tx, ...)
                → tx.student.count (capacity)
                → tx.allocation.update
                → tx.room.update (status)
                → tx.student.update (roomId, etc)
              }, { isolationLevel: 'Serializable' }))
          → logAudit
          → addNotification
          → return updated allocation
  → reload() + reloadRooms()
```

### 4. Warden Approves Leave
```
Leaves.jsx (Approve button)
  → resourceApi.post(`/leaves/${id}/decision`, {status:'approved'})
    → apiFetch POST
      → Express POST /leaves/:id/decision (routes/index.js:2119)
        → requestUser(req, res, ['admin', ...WARDEN_ROLES])
        → prisma.leave.findUnique
        → canAccessRequestStudent(user, leave.studentId)
        → withRetry(() => prisma.$transaction(async tx => {
            → tx.leave.update (status, parentApproved)
            → tx.leave.count (used)
            → tx.student.updateMany (leaveUsed)
          }))
        → logAudit
        → ok(res, updated)
  → reload()
```

## Dead / Unused Code

| Item | Location | Reason |
|------|----------|--------|
| Commented app.js block | app.js:1-55 | Older implementation, replaced |
| `complaintDoc` field | schema Complaint | No upload feature |
| `outpassUsed` field | (removed in migration) | Merged into leaveUsed |
| `Fee` table | (removed in migration) | Fees module removed |
| `Visitor` table | (removed in migration) | Visitors removed |
| `MaintenanceTicket` | (removed in migration) | Maintenance removed |

## Duplicate Implementations

| Item | Locations |
|------|-----------|
| Pagination | `paginate` (DB) vs `paginateList` (memory) — used interchangeably |
| Student eligibility filter | `eligibleHostels` (backend) + inline in `AllocationApply.jsx` (frontend) |
| Leave quota count | `POST /leaves` (backend) + `StudentLeave.jsx` used count (frontend) |
| Notice audience filter | `GET /notices` + `GET /parent/ward` (duplicate filter logic) |

## Functions with Too Many Responsibilities

| Function | Lines | Issue |
|----------|-------|-------|
| `POST /students` (create) | 1099-1214 | Validation + transaction + error mapping (115 lines) |
| `PUT /students/:id/room` | 1277-1404 | Eligibility + locking + status update (127 lines) |
| `doAllocate` | 353-379 | Locking + capacity + allocation + audit + notification |

## Circular Dependencies

- None detected. `routes/index.js` imports from `auth.js`, `prisma.js`, but those don't import back.
- Frontend: `App.jsx` → routes → pages → `useResource` → `api/client` → `context/auth`. No circular.

## Complex Coupling

- `routes/index.js` is a **god file** — 2835 lines, all routes, all helpers, all business logic. Tightly coupled; any change risks regressions across unrelated endpoints.
- `requestUser` is a chokepoint — 40+ endpoints depend on it for auth + role + scoping + password-change.