# Project Explanation & Interview Guide

## 30-Second Elevator Pitch

> "Hostel Management System v2 is a full-stack web application for managing university hostels. It handles student registration, room allocation, leave/out-pass requests, complaints, attendance, gate entry-exit, inventory, housekeeping, mess operations, WiFi, medical incidents, and more. Built with React + Vite frontend, Node.js + Express backend, PostgreSQL + Prisma ORM, and JWT authentication with role-based access control for 9 user roles. Features include real-time notifications, concurrent allocation safety with serializable transactions, and multi-hostel warden scoping."

---

## 2-Minute Technical Summary

**Architecture:** Monorepo with `frontend/` (React 18, Ant Design, Vite) and `backend/` (Express, Prisma Client). Single-page app with client-side routing.

**Database:** 29 Prisma models, PostgreSQL. Key models: User (9 roles), Student, Hostel, Room, Allocation, Leave, Complaint, EntryExit, Inventory, Housekeeping, Mess, WiFi, Medical, Committee, AuditLog, Notification, Notice, Settings.

**Authentication:** Stateless JWT (HS256) with `tokenVersion` in DB for instant invalidation on logout/password-change. Token contains `sub`, `role`, `ver`, `jti`, `iss`, `aud`.

**Authorization:** Role guards (`admin`, `warden`, `chief_warden`, `student`, `caretaker`, `mess_manager`, `security`, `housekeeping`, `parent`). Wardens scoped to their `hostelId`; chief wardens (`hostelId=null`) see all.

**Concurrency Safety:** Room allocation/transfer/assignment use `Serializable` isolation + `SELECT ... FOR UPDATE` with sorted lock acquisition to prevent double-booking and deadlocks.

**Key Flows:**
1. **Allocation:** Student applies → warden decides → admin allocates (capacity check + lock) → student checks in
2. **Leave:** Student creates (quota check) → warden decides → student activates on departure → completes on return
3. **Entry/Exit:** Security logs gate events → auto-links to active leave → flags late/violation
4. **Notifications:** Scoped by role/hostel, polled every 30s + on focus

**Deployment:** Frontend → Vercel (static), Backend → Render (Node), DB → Prisma Postgres.

---

## 5-Minute Deep Dive

### Project Structure
```
Hostel-Management-v2/
├── backend/
│   ├── src/
│   │   ├── index.js          # Entry, graceful shutdown
│   │   ├── app.js            # Express setup, middleware, error handling
│   │   ├── routes/index.js   # ALL 2835 lines of API endpoints
│   │   ├── auth.js           # JWT sign/verify, tokenVersion
│   │   ├── prisma.js         # PrismaClient singleton
│   │   └── logger.js         # JSON logger
│   ├── prisma/
│   │   ├── schema.prisma     # 29 models, enums, indexes
│   │   ├── migrations/       # 12 migration files
│   │   └── seed.js           # Deterministic seed
│   └── tests/                # Vitest + Supertest (10 files)
└── frontend/
    ├── src/
    │   ├── main.jsx          # Providers, router, lazy pages
    │   ├── App.jsx           # Routes with ProtectedRoute
    │   ├── context/          # Auth, Theme, Notifications
    │   ├── hooks/            # useResource, useTableFilter
    │   ├── pages/            # 30+ pages by role
    │   ├── components/       # Layouts, UI components
    │   └── api/client.js     # apiFetch wrapper
    └── tests/                # Vitest + RTL (11 files)
```

### Database Highlights
- **Enums:** Role, Gender, RoomStatus, AllocationStatus, LeaveStatus, ComplaintStatus, etc.
- **Indexes:** Composite on (hostelId, roomNo), (studentId, date), (userId, createdAt)
- **JSONB:** `hostelPrefs` (Allocation), `history` (Allocation), `decisions` (Committee), `issues` (WiFi)
- **Denormalized:** Student has `roomno`, `seater`, `hostelId` duplicated from Room (sync risk)

### Critical Backend Patterns
```javascript
// 1. Request wrapper for async error handling
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next)

// 2. User extraction from JWT
async function getUser(req) { /* verify token, check tokenVersion, return user */ }

// 3. Role guards
async function adminUser(req) { const u = await getUser(req); return u?.role === 'admin' ? u : null }
async function wardenUser(req) { const u = await getUser(req); return WARDEN_ROLES.includes(u?.role) ? u : null }

// 4. Hostel scoping
async function requestStudentIds(user) { /* return null=all, []=none, or array of IDs */ }

// 5. Serializable transaction with FOR UPDATE
await prisma.$transaction(async (tx) => {
  const locked = await tx.$queryRaw`SELECT * FROM "Room" WHERE id = ${roomId} FOR UPDATE`
  // capacity checks, updates
}, { isolationLevel: 'Serializable' })

// 5. Audit logging
await auditLog({ userId, action, entity, entityId, before, after, ip, ua })
```

### Frontend Patterns
```jsx
// 1. Data fetching hook with polling + dedup
const { data, loading, error, reload } = useResource('/api/endpoint', {
  refreshIntervalMs: 30000,
  refreshOnFocus: true
})

// 2. Protected routes by role
<Route element={<ProtectedRoute roles={['admin', 'warden']}>}>
  <Route path="dashboard" element={<Dashboard />} />
</Route>

// 3. Notification polling with focus + visibility
useEffect(() => {
  const id = setInterval(fetchNotifications, 30000)
  const onFocus = () => fetchNotifications()
  window.addEventListener('focus', onFocus)
  document.addEventListener('visibilitychange', onFocus)
  return () => { clearInterval(id); window.removeEventListener('focus', onFocus); ... }
}, [])

// 4. Ant Design form + validation
<Form onFinish={handleSubmit}>
  <Form.Item name="regNo" rules={[{ required: true }]}>
    <Input />
  </Form.Item>
</Form>
```

---

## Interview Questions & Answers

### Technical Questions

**Q: How does the system prevent double-booking the last bed in a room?**
A: Room allocation uses Prisma transaction with `Serializable` isolation level + `SELECT ... FOR UPDATE` on the room row. The transaction locks the room, checks `occupied < capacity`, then increments. Sorted lock acquisition (by room ID) prevents deadlocks during transfers. Retry logic handles serialization failures (P2033/P2034).

**Q: Explain the JWT invalidation mechanism without a token blacklist.**
A: Each user has a `tokenVersion` integer in DB. JWT payload includes `ver: user.tokenVersion`. On logout/password-change, backend increments `tokenVersion`. `verifyToken()` checks `payload.ver === user.tokenVersion` — mismatch = rejected. Stateless, no Redis needed.

**Q: How are wardens restricted to their hostel's data?**
A: `requestStudentIds(user)` returns: `null` (admin/chief = all), `[]` (no hostelId = none), or array of student IDs in warden's hostel. All warden queries filter `WHERE id IN (...)`. Chief wardens have `hostelId=null` in DB → treated as super-warden.

**Q: What happens when two wardens approve leave requests simultaneously at the quota limit?**
A: Leave creation uses `Serializable` + `FOR UPDATE` on student row. Leave decision currently uses `Read Committed` (BUG — see Security Audit C4). Fix: add `{ isolationLevel: 'Serializable' }` to decision transaction.

**Q: How does the frontend handle token expiry?**
A: `authApi.me()` called on app load. If 401 → clear localStorage → redirect to login. `apiFetch` adds `Authorization` header. Token expiry stored in localStorage; frontend shows session warning at 23h (but JWT expires at 2h — mismatch bug).

**Q: Describe the notification system architecture.**
A: Backend creates `Notification` rows scoped by `userId` or `role`+`hostelId`. Frontend `NotificationsContext` polls `/notifications` every 30s + on window focus/visibility change. Request deduplication via `requestId` ref. 401 clears auth.

**Q: How are database migrations managed?**
A: Prisma Migrate. `prisma migrate dev` creates migration files in `prisma/migrations/`. `prisma migrate deploy` applies in CI/prod. Seed runs after deploy via `prisma db seed`.

**Q: What are the tradeoffs of storing dates as strings vs. DateTime?**
A: Strings (current) avoid timezone issues, simple for frontend `dayjs`, but no native range queries, sorting is lexicographic. DateTime would enable proper queries, UTC storage, but requires timezone handling in frontend. Migration needed for reporting.

---

### Product/Design Questions

**Q: Why merge Leave and Out-Pass into one table?**
A: Unified approval flow, shared quota logic, single history view. `requestType` enum distinguishes them. Outpass has optional `outTime`/`inTime`; leave has `fromDate`/`toDate`. Tradeoff: nullable columns, but less code duplication.

**Q: How does the system handle a student transferring rooms?**
A: Student applies for transfer (source room). Warden decides. Admin executes transfer in one `Serializable` transaction: locks both rooms (sorted by ID), decrements source, increments dest, updates student, creates `AllocationHistory` entries. Rollback on any failure.

**Q: What's the parent portal use case?**
A: Parents register with ward's `regNo`. Approved by admin. Can view ward's profile, leave history, attendance, complaints, entry/exit logs. Read-only.

**Q: How are mess operations managed?**
A: Mess manager creates weekly menu. Students submit feedback (rating+comment) and complaints. Inspections logged with checklist. Mess rating report aggregates feedback.

---

### Debugging Scenarios

**Scenario 1: Student can't see their leave history.**
- Check: `user.role === 'student'`, `/student/leaves` calls `prisma.leave.findMany({ where: { studentId: user.student.id } })`
- Verify: Student has `student` profile linked (`User.student` relation)
- Check: `Leave.studentId` FK exists

**Scenario 2: Warden sees students from another hostel.**
- Check: Warden user has `hostelId` set
- Verify: `requestStudentIds(warden)` returns correct IDs
- Check: Query uses `where: { id: { in: studentIds } }`

**Scenario 3: Room allocation fails with "Room capacity exceeded" but beds available.**
- Check: `Room.occupied` vs actual allocations count
- Run: `SELECT COUNT(*) FROM Allocation WHERE roomId = X AND status IN ('ALLOCATED','CHECKED_IN')`
- Fix: Sync `occupied` field (denormalized sync bug)

**Scenario 4: JWT valid but 401 on every request.**
- Check: `tokenVersion` in DB matches JWT `ver` claim
- Check: `JWT_SECRET` matches between sign/verify
- Check: Token not expired (`exp` claim)

**Scenario 5: Notification polling stops working.**
- Check: `NotificationsContext` `fetchNotifications` not throwing
- Check: `requestId` ref not stale (cleanup on unmount)
- Check: 401 handler clears auth → login redirect

---

### Feature Modification Exercises

**Exercise 1: Add "Maintenance Request" feature**
1. Add `MaintenanceRequest` model (studentId, roomId, title, description, status, priority, createdAt, updatedAt)
2. Add API endpoints: POST (student), GET (student/warden/admin), PUT (warden/admin update status)
3. Add warden scoping via `requestStudentIds`
4. Add notification on status change
5. Frontend: Student page to create/view, Warden page to manage

**Exercise 2: Add SMS notifications for critical alerts**
1. Add `SmsLog` model
2. Create `notificationService.sendSms(phone, message)`
3. Integrate with Twilio/Vonage
4. Trigger on: leave approved, complaint urgent, entry violation
5. Add user preference for SMS vs push

**Exercise 3: Implement refresh token rotation**
1. Add `refreshToken` table (userId, tokenHash, expiresAt, revoked)
2. On login: issue short-lived JWT (15m) + refresh token (7d)
3. `POST /auth/refresh` → verify refresh token, rotate, issue new JWT
4. Invalidate refresh token on logout/password-change
5. Update frontend to auto-refresh before expiry

**Exercise 4: Add WebSocket for real-time notifications**
1. Add `ws` library or Socket.io to backend
2. Authenticate WS connection with JWT
3. On notification create → emit to user's socket(s)
4. Frontend: Replace polling with WS listener (fallback to polling)
5. Handle reconnection, auth refresh

---

## Key Files to Know for Interviews

| Area | File |
|------|------|
| Auth | `backend/src/auth.js` |
| All Routes | `backend/src/routes/index.js` |
| DB Schema | `backend/prisma/schema.prisma` |
| Seed | `backend/prisma/seed.js` |
| Main Entry | `backend/src/index.js` |
| App Setup | `backend/src/app.js` |
| Frontend Entry | `frontend/src/main.jsx` |
| Routes | `frontend/src/App.jsx` |
| Auth Context | `frontend/src/context/auth.js` |
| Notifications | `frontend/src/context/NotificationsContext.jsx` |
| Data Hook | `frontend/src/hooks/useResource.js` |
| Protected Route | `frontend/src/routes/ProtectedRoute.jsx` |
| API Client | `frontend/src/api/client.js` |
| Layouts | `frontend/src/components/layouts/*.jsx` |

---

## Common Follow-up Questions

**Q: What would you refactor first?**
A: Split `routes/index.js` into feature routers; migrate to TypeScript; remove denormalized fields; add request validation (Zod); fix public endpoints.

**Q: How would you scale this to 10,000 students?**
A: Add Redis for rate limiting + session cache; read replicas for reports; background job queue (BullMQ) for notifications/emails; database connection pooling (PgBouncer); CDN for static assets; consider microservices for independent domains (mess, medical).

**Q: What's the biggest technical debt?**
A: 2835-line routes file, string dates, denormalized fields, no TypeScript, 12+ unauthenticated public endpoints, no API versioning.

**Q: How do you handle schema changes in production?**
A: Prisma Migrate with `deploy` command. Backward-compatible changes only (add columns, tables). Breaking changes require coordinated deploy + data migration script.

---

## Questions to Ask Interviewer

1. What's the current team size and deployment frequency?
2. Are there plans to migrate to TypeScript?
3. How is the current monitoring/alerting set up?
4. What's the biggest pain point with the current codebase?
5. Is there a roadmap for real-time features (WebSockets)?
6. How are database backups and point-in-time recovery handled?
7. Are there plans to split the monolithic router?
8. What's the process for dependency updates and security patches?