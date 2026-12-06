# File-by-File Guide

This document is organized by directory. For deep dives on individual files, see `docs/file_guides/`.

## Coverage Checklist

| Directory | Files | Status |
|-----------|-------|--------|
| `backend/src/` | 6 core files | ✅ Analyzed |
| `backend/src/routes/` | 1 (index.js, 2835 lines) | ✅ Analyzed |
| `backend/prisma/` | schema, seed, migrations | ✅ Analyzed |
| `backend/tests/` | 10 test files | ✅ Analyzed |
| `frontend/src/` core | main, App, api, index.css | ✅ Analyzed |
| `frontend/src/context/` | 4 contexts | ✅ Analyzed |
| `frontend/src/hooks/` | 2 hooks | ✅ Analyzed |
| `frontend/src/components/` | 12 components | ✅ Analyzed |
| `frontend/src/layout/` | 5 layouts | ✅ Analyzed |
| `frontend/src/routes/` | 5 files | ✅ Analyzed |
| `frontend/src/pages/` | 30+ pages | ✅ Analyzed (patterns) |
| `frontend/src/utils/` | 3 files | ✅ Analyzed |

---

# BACKEND

## `backend/src/index.js` (29 lines) — Entry Point

**Responsibility:** Bootstraps the HTTP server and handles graceful shutdown.

**Why it exists:** This is the process entry (`npm start` / `npm run dev`). Without it, nothing starts.

**Imports:**
- `dotenv/config` — loads `.env` into `process.env`
- `createApp` from `./app.js` — builds the Express app
- `prisma` from `./prisma.js` — for disconnect on shutdown
- `logger` from `./logger.js` — startup/shutdown logs

**Key logic:**
1. `port = process.env.PORT || 5000`
2. `const app = createApp()`
3. `app.listen(port, ...)` → logs "listening on :PORT"
4. `shutdown(signal)`:
   - Logs the signal
   - `server.close(callback)` → `prisma.$disconnect()` → `process.exit(0)`
   - `setTimeout` 10s → force exit(1) if close hangs
5. `process.on('SIGTERM', ...)` and `process.on('SIGINT', ...)`

**Problems:**
- `setTimeout` in `shutdown` is never cleared (minor; process exits either way)
- No unhandledRejection/uncaughtException handlers at process level

**Checklist:**
- Responsible for: process lifecycle, server start, graceful shutdown
- Key concepts: event loop signals, DB connection cleanup, exit codes
- Example: `kill <pid>` sends SIGTERM → clean shutdown
- Remember: 10s force-exit timeout prevents hung connections

---

## `backend/src/app.js` (207 lines) — Express App Factory

**Responsibility:** Creates the Express application with all middleware, routes, error handling.

**Why it exists:** Encapsulates app configuration so tests can call `createApp()` without listening on a port.

**Note:** Lines 1-55 contain a **commented-out older version** (no logger, hardcoded dev-only CORS). The active implementation is lines 59-207.

**Imports:**
- `node:path`, `node:fs`, `node:url` — to locate `frontend/dist`
- `express`, `helmet`, `cors`, `express-rate-limit`
- `router` from `./routes/index.js`
- `logger` from `./logger.js`

**Key logic:**
1. **`distDir`** = `../../frontend/dist`; **`hasClientBuild`** checks if `index.html` exists → enables SPA serving
2. **`generalLimiter`**: 1000 req/15min
3. **`loginLimiter`**: 10 req/15min
4. **`buildCorsOptions()`**: 
   - Dev: allow `localhost:5173` + `CORS_ORIGIN` env (comma-separated)
   - `origin(callback)`: if no origin header → allow in dev, reject in prod; if in allowed list → allow; else → throw CORS error
   - `credentials: true`
5. **`createApp()`**:
   - `helmet()` — security headers
   - `cors(corsOptions)` + `app.options('*', cors)` — preflight
   - `express.json({ limit: '2mb' })`
   - Rate limiters on `/api` and `/api/auth/login`
   - `GET /health` — liveness `{ status, uptime }`
   - `GET /ready` — runs `SELECT 1`, returns 503 if DB down
   - `app.use('/api', router)`
   - If `hasClientBuild`: `express.static(distDir)` + SPA fallback (non-GET or `/api` → next; else send `index.html`)
   - Error handler: logs, CORS errors → 403, else 500
   - 404 handler

**Problems:**
- Commented-out dead code at top (lines 1-55) — should be removed
- SPA fallback checks `req.path.startsWith('/api')` but routes are under `/api`, so safe
- No compression middleware

**Checklist:**
- Responsible for: middleware pipeline, health/readiness, static serving, error handling
- Key concepts: middleware order (CORS before routes), rate limiting, SPA fallback
- Example: `curl /health` → `{status:"ok"}` without DB; `curl /ready` → pings DB
- Remember: CORS must run before routes; static serving only if build exists

---

## `backend/src/auth.js` (36 lines) — Auth Utilities

**Responsibility:** JWT signing/verification, secrets, role constants, public user projection.

**Imports:** `jsonwebtoken`, `node:crypto` (randomUUID)

**Exports:**
- `SECRET` — `process.env.JWT_SECRET` or `'dev-secret'` (throws in production if unset, line 5-7)
- `BCRYPT_ROUNDS` — `Number(process.env.BCRYPT_ROUNDS || 10)`
- `JWT_ISSUER = 'hostel-management'`, `JWT_AUDIENCE = 'hostel-management-web'`
- `WARDEN_ROLES = ['warden', 'chief_warden', 'deputy_warden', 'assistant_warden']`
- `signToken(user)` — signs `{ sub, role, ver }` with expiresIn, issuer, audience, jti
- `verifyToken(token)` — verifies with issuer/audience
- `publicUser(user)` — strips `password` field

**Problems:**
- `dev-secret` fallback is a risk if someone runs production without NODE_ENV set
- No refresh token mechanism

**Checklist:**
- Responsible for: token lifecycle, secret management, role taxonomy
- Key concepts: JWT claims, issuer/audience, token version
- Example: `signToken({id:1,role:'admin',tokenVersion:0})` → JWT string
- Remember: `ver` (tokenVersion) is the invalidation mechanism

---

## `backend/src/prisma.js` (37 lines) — Prisma Singleton

**Responsibility:** Creates the singleton PrismaClient, with test-database isolation.

**Imports:** `dotenv/config`, `@prisma/client`

**Key logic:**
- `getTestDatabaseUrl()`:
  - Only active when `VITEST === 'true'` or `NODE_ENV === 'test'`
  - Requires `TEST_DATABASE_URL`, throws if missing
  - Validates URL is PostgreSQL and database name matches `/(^|[_-])test([_-]|$)/i`
  - Returns the test URL, else `undefined`
- `export const prisma = new PrismaClient(testDatabaseUrl ? { datasourceUrl: testDatabaseUrl } : undefined)`

**Problems:**
- Validates DB *name* only, not that it's truly disposable (a test DB could still have data)
- Singleton shared across the process (fine; tests rely on full reseed)

**Checklist:**
- Responsible for: DB connection, test isolation
- Key concepts: env-based datasource override, singleton pattern, defensive validation
- Example: In CI, `TEST_DATABASE_URL` points to `hostel_management_test`
- Remember: tests will *refuse to run* against a non-test DB (safety)

---

## `backend/src/logger.js` (40 lines) — Structured Logger

**Responsibility:** Minimal JSON logger with level filtering.

**Key logic:**
- `LOG_LEVEL` from env (default `info`)
- Levels: debug(0), info(1), warn(2), error(3)
- `formatLog` → `{ timestamp, level, message, ...meta }` as JSON
- `logger.debug/info/warn/error` — each gated by `shouldLog`

**Problems:**
- Uses `console.*` (no log shipping, no rotation)
- No request ID / correlation

**Checklist:**
- Responsible for: structured logging
- Key concepts: log levels, JSON serialization
- Example: `logger.warn('Slow query', { ms: 1200 })`
- Remember: set `LOG_LEVEL=debug` for verbose output

---

## `backend/src/routes/index.js` (2835 lines) — ALL API Routes

**Responsibility:** Every REST endpoint, business logic, authorization, and data access. This is the heart of the backend.

**Why it exists:** Single-file monolithic router (a maintainability concern — see docs 17).

**Top section (lines 16-431) — helpers:**
| Helper | Lines | Purpose |
|--------|-------|---------|
| `wrap` + router method override | 16-20 | Async error catch → Express error handler |
| `ok`, `fail` | 22-23 | Response helpers |
| `today`, `now`, `num`, `pick` | 25-34 | Date/number/object utilities |
| `timeToMinutes` | 35-44 | "8:00 pm" → 480 minutes |
| `withRetry` | 46-67 | Retry on P2033/P2034 serialization errors (exponential backoff) |
| `getUser` | 70-86 | Parse Bearer, verify JWT, load user, check role+tokenVersion |
| `adminUser`, `wardenUser`, `roleUser`, `messUser`, `staffHostelUser`, `guardUser`, `parentUser` | 88-123 | Role guards |
| `studentScope` | 125-129 | Student's own Student record via regNo |
| `requestUser` | 131-151 | Auth + role + warden-hostel + password-change gate |
| `requestStudent` | 153-166 | Student record or 404 |
| `requestStudentIds` | 168-176 | Hostel-scoped student ID list (null = all) |
| `canAccessRequestStudent` | 178-197 | Can user access this student's records? |
| `canAccessAllocation` | 199-217 | Can user access this allocation? |
| `requirePasswordChange` | 219-230 | mustChangePassword gate |
| `getUserOrFail` | 232-252 | Auth + role + warden-hostel + pw-change (alt to requestUser) |
| `roomOccupancyMap` | 255-264 | roomId → [students] map |
| `roomStatusLabel` | 266-270 | Derive display status (medical_reserved override) |
| `complaintStatusFilter` | 272-277 | all/new/inprocess/closed predicates |
| `countBy` | 279-285 | Group-count reducer |
| `studentActiveAllocation` | 287-292 | Latest non-rejected/cancelled allocation |
| `eligibleHostels` | 294-301 | Gender + year ↔ hostel type filter |
| `findRoomFor` | 303-311 | First available room matching type in hostel |
| `allocateRoomTx` | 313-351 | Tx: check capacity, set bed, update allocation/room/student |
| `doAllocate` | 353-379 | Serializable tx with room row-lock, retry, audit+notification |
| `addNotification` | 381-393 | Create Notification |
| `auditMeta` | 395-400 | Extract actorId/role/ip/UA from req |
| `logAudit` | 402-418 | Create AuditLog |
| `paginate` | 420-429 | DB-level pagination |
| `paginateList`, `pageFrom` | 432-448 | In-memory pagination |

**Route groups (lines 450-2835):**
1. **Auth** (451-509): login, me, logout, change-password
2. **Notifications** (512-555): list, read-all, :id/read
3. **Dashboards** (558-742): admin, warden, student
4. **Hostels** (745-827): list, :id, create, update, delete
5. **Blocks** (830-865): list, create, update, delete
6. **Rooms** (868-1030): list, :id, create, update, delete, :id/status
7. **Students** (1033-1404): list, :id, create, update, delete, :id/room
8. **Wardens** (1407-1518): list, create, update, delete
9. **Allocations** (1521-1903): list, :id, student/allocation, student/application, create, :id/decision, :id/allocate, :id/checkin, :id/transfer, :id/cancel
10. **Complaints** (1906-2001): list, :id, :id/history, create, :id/action, student/complaints
11. **Leaves** (2004-2215): list, student/leaves, create, :id/decision, :id/activate, :id/complete
12. **Entry/Exit** (2218-2313): list, student/entry-exit, create
13. **Inventory** (2316-2358): list, create, update, delete
14. **Housekeeping** (2361-2399): list, create, update
15. **Mess** (2402-2576): feedback, complaints, inspections, mess-menu
16. **Wi-Fi** (2494-2510): list, :id update
17. **Medical** (2513-2558): list, dispensary update, incidents create/update
18. **Attendance** (2581-2633): list, warden register get/put, student
19. **Notices** (2636-2686): list, create, update, delete
20. **Committee** (2689-2734): list, meetings create/update
21. **Audit Logs** (2737-2747): list
22. **Parent** (2750-2775): ward
23. **Reports** (2778-2814): admin/reports
24. **Settings** (2817-2835): get, put

**Critical business logic:**
- `doAllocate` (353-379): `SELECT ... FOR UPDATE` on room → re-check status → re-check allocation status → `allocateRoomTx` → all in `Serializable` isolation with `withRetry`
- Student creation (1099-1214): transaction creates Student + User, validates regNo/email/password, warden restricted to own hostel
- Room assignment (1277-1404): locks both source+dest rooms (sorted by ID to avoid deadlock), updates room statuses, checks eligibility
- Leave creation (2027-2117): quota check + no-open-request check in serializable tx; OUTPASS validates ISO timestamps
- Leave activate/complete (2153-2215): auto-create EntryExit records

**Problems (see docs 13/17 for full audit):**
- 2835 lines in one file — no module separation
- `GET /attendance` (2581) and `GET /inventory` (2316) and `GET /hostels` (745) have **no auth** (public)
- `GET /admin/reports` (2778) uses `_req` — **no admin check** (public!)
- `PUT /medical/incidents/:id` (2549) has **no auth check**
- `withRetry` wraps only some transactions; leave decision (2129) uses default isolation (Read Committed) not Serializable
- `GET /settings` (2817) public (leaves in-times publicly — minor)

**Checklist:**
- Responsible for: all API logic, authorization, transactions
- Key concepts: RBAC, hostel scoping, serializable transactions, row locking
- Example: `POST /api/allocations/:id/allocate` → doAllocate
- Remember: this is the single biggest maintenance/security target

---

# PRISMA

## `backend/prisma/schema.prisma` (333 lines)

**Responsibility:** Source of truth for the database schema (29 models).

**Models:** User, Hostel, Block, Room, Student, Allocation, Complaint, ComplaintAction, InventoryItem, HousekeepingTask, Attendance, EntryExit, Notice, Leave, MessMenu, MessFeedback, MessComplaint, MessInspection, WifiAccessPoint, MedicalDispensary, MedicalIncident, CommitteeMember, CommitteeMeeting, AuditLog, Notification, Setting.

**Key relationships & constraints:**
- `User.regNo` → Student link (via findUnique, not FK)
- `Hostel → Block (Cascade) → Room`
- `Room.hostelId`, `Room.blockId` (FK)
- `Student.regNo` unique; `Student.roomId/hostelId/blockId` (nullable, denormalized)
- `Allocation.studentId` (FK RESTRICT), `Allocation.roomId` (FK)
- `Attendance @@unique([studentId, date])`
- `User.username`, `User.email`, `Hostel.code` unique

**Problems:**
- No foreign keys for most student-related relations (Student.roomId has no FK to Room; denormalized by design)
- Dates stored as `String` not `DateTime`
- `hostelPrefs`/`history`/`decisions`/`issues` as `Json` — no schema validation

**Checklist:**
- Responsible for: data model
- Key concepts: Prisma models, relations, constraints
- Example: `Student.roomId` null = not assigned
- Remember: run `prisma migrate dev` after schema changes

## `backend/prisma/seed.js` (519 lines)

**Responsibility:** Deterministic seed data generator.

**Key logic:**
- `HOSTEL_CONFIG`: 7 hostels (5 male, 2 female) with triple/double/single room counts
- `baseUsers`: admin, 3 wardens, chief_warden, caretaker, mess_manager, security, housekeeping, azadwarden, parent
- `generateRooms()`: ~379 rooms, some with maintenance/blocked/cleaning statuses, first single → medical_reserved
- `makeStudents()`: ~50 students across 4 groups, housed via `allocateRoom()`
- `buildAllocations()`: occupied + pipeline (applied/under_review/waitlisted/approved/rejected)
- Seed data for complaints, inventory, housekeeping, mess, attendance, entryExit, leaves, wifi, medical, committee, audit, notices, notifications, settings
- **Safety gate** (404-506): `seedDatabase()` checks `current_database()` name — only allows `hostel_management_test` OR `hostel_management_new` with `ALLOW_DESTRUCTIVE_SEED=true`, else throws
- `resetSequences()`: resyncs all autoincrement sequences after seed

**Problems:**
- Full destructive reseed (`deleteMany` on everything) — dangerous if safety gate bypassed
- Hardcoded `studentId: 40` for parent (assumes seed IDs)

**Checklist:**
- Responsible for: reproducible test/dev data
- Key concepts: deterministic seeding, safety gates, sequence reset
- Example: `node prisma/seed.js` against test DB
- Remember: refuses to run against production DB names

# BACKEND TESTS

| Test File | Lines | Type | Coverage |
|-----------|-------|------|----------|
| `api.test.js` | 1239 | Integration (real DB) | 40+ scenarios: auth, dashboards, hostels/rooms, student creation, warden scope, allocation workflow, leaves, out-pass, entry/exit, notifications, notices, complaints, inventory, housekeeping, mess, wifi, medical, security/mess/housekeeping/caretaker portals, committee, audit, parent, reports, hardening |
| `security.test.js` | 349 | Integration | Warden creation (temp password), password change enforcement, student password validation, password change flow |
| `concurrency.test.js` | 515 | Integration (race) | Last-bed race, transfer to full room, cancellation consistency, concurrent attendance, leave quota race, authorization matrix |
| `room-security.test.js` | 128 | Unit (mocked Prisma) | Room access control, status validation, warden block mismatch |
| `room-assignment.test.js` | 94 | Unit (mocked tx) | Full room rejection, active-allocation guard on room PUT |
| `seed-safety.test.js` | 67 | Unit (mocked) | DB name check, production refusal |
| `notifications.test.js` | 104 | Unit (mocked) | Notification scoping per role, 401 for invalid tokens |
| `admin-creation.test.js` | — | Integration | Admin creation flows |
| `api.test.js` (cors) | — | — | (in api.test hardening) |
| `health.test.js` | — | Integration | /health, /ready |
| `student-create.test.js` | — | Integration | Student creation edge cases |
| `wardens-api.test.js` | — | Integration | Warden CRUD |

**Test isolation:** Integration tests call `seedDatabase(prisma)` in `beforeEach`; unit tests mock Prisma via `vi.mock('../src/prisma.js')`.

# FRONTEND CORE

## `frontend/src/main.jsx` (25 lines)
- React root: `StrictMode > ErrorBoundary > ThemeProvider > AuthProvider > NotificationsProvider > BrowserRouter > App`
- Note: **ThemeProvider wraps AuthProvider** (theme available before auth)

## `frontend/src/App.jsx` (102 lines)
- `ConfigProvider` with custom theme (primary `#04335C`, dark/light algorithm)
- `AntApp` for message/notification APIs
- Route tree:
  - `/login` → Login
  - `/` → `HomeRedirect` (routes to role home)
  - `/admin` → `ProtectedRoute roles=['admin']` → `AdminLayout` → `AdminRoutes`
  - `/warden` → `ProtectedRoute roles=WARDEN_ROLES` → `WardenLayout` → `WardenRoutes`
  - `/student` → `ProtectedRoute roles=['student']` → `StudentLayout` → `StudentRoutes`
  - Portal routes (caretaker/mess/security/housekeeping/parent) → `PortalLayout` → `portalRoutes[portal]`
  - `*` → redirect to `/`
- `HOME_FOR_ROLE` maps role → home path

## `frontend/src/api/client.js` (58 lines)
- `API_BASE = import.meta.env.VITE_API_URL || '/api'` (appends `/api` if missing)
- `apiFetch(path, options)`: reads token, sets `Authorization: Bearer`, `Content-Type: application/json` (unless FormData), fetches, on `!response.ok` throws Error with `status` and parsed `message`
- `authApi`: login, me, logout
- `resourceApi`: get, getById, post, create, patch, put, update, remove

**Problems:**
- `let API_BASE` at module scope — not reactive to env (fine, set at load)
- No request timeout / retry

## `frontend/src/context/auth.js` (24 lines)
- Constants: `TOKEN_KEY`, `EXPIRY_KEY`, `SIDEBAR_KEY`, `USER_KEY`, `SESSION_DURATION = 24h`
- `AuthContext`, `readUser()`, `useAuth()` hook

**Note:** `SESSION_DURATION = 24h` but backend JWT expires in 2h by default → **mismatch** (frontend thinks session valid longer than backend token). See security doc.

## `frontend/src/context/AuthContext.jsx` (83 lines)
- `isSessionValid()`: token exists + expiry in future
- State: token, user, sidebarOpen (persisted)
- `login(newToken, newUser)`: stores token, expiry (now + 24h), user → localStorage
- `logout()`: calls `authApi.logout()` (fire-and-forget) + clears
- Session expiry check: on mount + every 60s → `clearSession()` if invalid
- `isAuthenticated = !!token && !!user`

## `frontend/src/context/theme.js` / `ThemeContext.jsx`
- Dark/light mode toggle, persisted to localStorage

## `frontend/src/context/notifications.js` / `NotificationsContext.jsx`
- `POLL_INTERVAL = 30000` (30s)
- State: items, unreadCount, loadedForToken
- `refresh()`: GET /notifications, guards against stale responses via `requestId` counter, on 401 → logout
- Polls every 30s + on `visibilitychange`
- Exposes: items, unreadCount, setNotifications, refresh, addNotification, markAllRead, markRead

## `frontend/src/hooks/useResource.js` (97 lines)
- Generic data-fetching hook: `{ data, setData, loading, error, reload }`
- Handles array or `{items}` responses
- `requestVersion` for dedup/stale guards
- Optional `refreshIntervalMs` + `refreshOnFocus` (visibility-aware)

## `frontend/src/hooks/useTableFilter.js`
- Client-side text filter across specified fields

# FRONTEND COMPONENTS

| Component | Lines | Purpose |
|-----------|-------|---------|
| `Brand.jsx` | 23 | Sidebar logo (collapsible) |
| `ConfirmDelete.jsx` | 15 | Popconfirm-wrapped delete button |
| `DataTable.jsx` | 17 | Ant Design Table wrapper (pagination, scroll, bordered) |
| `EntityModal.jsx` | ~80 | Reusable create/edit modal |
| `ErrorBoundary.jsx` | ~50 | React error boundary |
| `Navbar.jsx` | 144 | Top bar: sidebar toggle, breadcrumb, theme toggle, notification bell (Popover), user dropdown (profile/logout) |
| `NotificationsList.jsx` | 93 | Full notifications page |
| `PageHeader.jsx` | ~25 | Title/subtitle/extra header |
| `PagePlaceholder.jsx` | ~30 | "Coming soon" placeholder |
| `SidebarMenu.jsx` | ~30 | Renders nav items from `navForRole` |
| `StatusTag.jsx` | ~40 | Semantic status color tags |
| `TableSearchBar.jsx` | ~25 | Search input for tables |

# FRONTEND LAYOUTS

| Layout | Role |
|--------|------|
| `AppLayout.jsx` (2259 bytes) | Shared layout: Sidebar (Brand + SidebarMenu) + Navbar + content outlet |
| `AdminLayout.jsx` (120 bytes) | Wraps AppLayout for admin |
| `WardenLayout.jsx` (122 bytes) | Wraps AppLayout for warden |
| `StudentLayout.jsx` (124 bytes) | Wraps AppLayout for student |
| `PortalLayout.jsx` (130 bytes) | Wraps AppLayout for portals (accepts `portal` prop) |

# FRONTEND ROUTES

- `navigation.jsx` (152 lines): `ROLE_LABEL`, `PORTAL_FOR_ROLE`, `HOME_FOR_ROLE`, `portalForRole`, `NAV` (per-role menu), `navForRole`
- `ProtectedRoute.jsx` (17 lines): role guard
- `AdminRoutes.jsx` (51 lines): 17 lazy routes
- `WardenRoutes.jsx` (31 lines): 7 lazy routes (reuses admin Notices + Mess)
- `StudentRoutes.jsx` (31 lines): 11 lazy routes

# FRONTEND UTILS

- `breadcrumb.js`: path → breadcrumb items using nav config
- `format.js`: date/number formatters
- `roles.js`: `ROLE_COLOR` mapping for role tags

# FRONTEND PAGES (Pattern-Based)

All pages follow a consistent pattern:
1. **Dashboards** (Student/Warden/Admin): `useState` for data/loading/error + `useEffect` polling (5-30s) + focus/visibility refresh + Ant Design Cards/Statistics/Recharts
2. **List pages** (Students, Rooms, Complaints, Leaves, etc.): `useResource('/endpoint')` + `useTableFilter` + `DataTable` + status tabs
3. **Form pages** (AllocationApply, StudentLeave, etc.): Ant Design `Form.useForm()` + `resourceApi.post` + reload
4. **Detail pages** (HostelDetail, RoomDetail): `useParams` + fetch by ID

**Page inventory:**
- **Admin (17):** Dashboard, Hostels, HostelDetail, Rooms, RoomDetail, Allocations, WaitingList, AllocationHistory, Students, Wardens, EntryExit, Complaints, Inventory, Housekeeping, Mess, Wifi, Medical, Committee, Reports, AuditLogs, Settings, NotificationsList
- **Warden (7):** WardenDashboard, WardenAllocations, WardenRooms, WardenStudents, Leaves, WardenEntryExit, WardenAttendance, WardenComplaints, MessMenu, + Notices (reused), Mess (reused), NotificationsList
- **Student (11):** StudentDashboard, StudentProfile, AllocationApply, MyAllocation, StudentLeave, StudentEntryExit, StudentComplaints, StudentAttendance, StudentNotices, StudentMessMenu, StudentMessFeedback, NotificationsList
- **Portals:** CaretakerDashboard, HousekeepingDashboard, HousekeepingTasks, MessDashboard, MessComplaints, MessFeedback, MessInspections, MessMenuEdit, ParentDashboard, SecurityDashboard, SecurityEntryExit, PortalComingSoon

# FRONTEND TESTS

| Test | Coverage |
|------|----------|
| `auth.test.jsx` | Login flow, token storage, mustChangePassword |
| `adminWardens.test.jsx` | Warden creation UI |
| `allocationApply.test.jsx` | Application submission, resource reload |
| `apiClient.test.js` | apiFetch error handling, token header |
| `breadcrumb.test.js` | Breadcrumb generation |
| `format.test.js` | Date/number formatting |
| `navigation.test.js` | Role → portal mapping |
| `NotificationsContext.test.jsx` | Polling, scoping, 401 handling |
| `protected-route.test.jsx` | Role guard redirects |
| `studentDashboard.test.jsx` | Dashboard rendering, error states |
| `studentLeave.test.jsx` | Leave form, quota, tabs |
| `useResource.test.jsx` | Fetching, dedup, error |
| `useTableFilter.test.js` | Client-side filtering |
| `wardenDashboard.test.jsx` | Warden dashboard rendering |
| `wardenLeaves.test.jsx` | Leave decision UI |
| `setup.js` | Test setup (jest-dom, cleanup)