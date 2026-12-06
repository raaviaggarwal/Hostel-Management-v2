# Verified Issue Registry

**Generated:** 2026-11-20
**Audit Phase:** Phase 0 Complete
**Total Verified Issues:** 30 (20 Frontend + 10 Backend)

---

## Frontend Issues (Verified)

### Critical (P0)

| ID | Title | File | Line | Status | Root Cause |
|----|-------|------|------|--------|------------|
| FE-001 | WardenAttendance passes function to useResource | `WardenAttendance.jsx` | 35 | CONFIRMED | `useResource(loadAttendance, ...)` — expects endpoint string |
| FE-002 | setRecords undefined in WardenAttendance | `WardenAttendance.jsx` | 42-43 | CONFIRMED | `useResource` returns `setData`, not `setRecords` |
| FE-003 | Hardcoded demo credentials in Login | `Login.jsx` | 24-28, 82 | CONFIRMED | `DEMO_ACCOUNTS` + `initialValues` exposed in source |
| FE-004 | CaretakerDashboard hardcoded hostelId=2 | `CaretakerDashboard.jsx` | 9 | CONFIRMED | Ignores authenticated user's `hostelId` |
| FE-005 | Duplicate notification fetch | `NotificationsList.jsx` | 12-13 | CONFIRMED | `useResource('/notifications')` + `useNotifications()` both poll |
| FE-006 | WardenRoutes uses admin pages without hostel filtering | `WardenRoutes.jsx` | 14-15 | CONFIRMED | Imports `Notices`, `Mess` from admin; no hostel scoping |
| FE-007 | Admin Notices page no hostel filter | `Notices.jsx` | 12 | CONFIRMED | Backend `/notices` returns all for non-students |
| FE-008 | Admin Mess page no hostel filter | `Mess.jsx` | 16, 37 | CONFIRMED | No hostelId param; wardens see cross-hostel data |

### High (P1)

| ID | Title | File | Line | Status | Root Cause |
|----|-------|------|------|--------|------------|
| FE-009 | StudentLeave: No date range validation for LEAVE type | `StudentLeave.jsx` | 207-214 | CONFIRMED | Only OUTPASS has validator; LEAVE missing `to >= from` check |
| FE-010 | Settings: Password change disabled but backend supports it | `Settings.jsx` | 103-111 | CONFIRMED | `authApi` missing `changePassword` method |
| FE-011 | Navbar profile navigation inconsistent | `Navbar.jsx` | 37-42 | CONFIRMED | Only admin/student have profiles; others redirect to dashboard |
| FE-012 | EntityModal fragile initialValues dependency | `EntityModal.jsx` | 46-51 | CONFIRMED | `useEffect` depends on object reference; mutations don't trigger update |
| FE-013 | max-content scroll in DataTable | `DataTable.jsx` | 13 | CONFIRMED | CSS keyword may not work; also in 3 other files |
| FE-014 | No request timeout (client + server) | `api/client.js`, `backend/app.js` | — | CONFIRMED | `fetch` no timeout; Express no timeout middleware |
| FE-015 | Session duration mismatch (24h vs 2h) | `auth.js:7` vs `backend/auth.js:21` | — | CONFIRMED | Frontend 24h, Backend JWT 2h |

### Medium (P2)

| ID | Title | File | Line | Status |
|----|-------|------|------|--------|
| FE-016 | Commented dead code in backend app.js | `backend/app.js` | 1-55 | CONFIRMED |
| FE-017 | Console.error in production error handler | `backend/app.js` | 180 | CONFIRMED |
| FE-018 | Lazy-load ALL pages (critical pages delayed) | `App.jsx`, route files | — | CONFIRMED |
| FE-019 | No global loading state | — | — | CONFIRMED |
| FE-020 | String dates (no DateTime) in Prisma schema | `schema.prisma` | — | CONFIRMED |

---

## Backend Security Issues (Verified from Audit Doc)

### Critical (P0)

| ID | Title | File | Line | Status |
|----|-------|------|------|--------|
| BE-001 | 12+ public endpoints exposing sensitive data | `routes/index.js` | Multiple | CONFIRMED |
| BE-002 | PUT /medical/incidents/:id missing auth | `routes/index.js` | 2549 | CONFIRMED |
| BE-003 | JWT secret fallback `dev-secret` | `auth.js` | 9 | CONFIRMED |
| BE-004 | Leave decision race condition (Read Committed) | `routes/index.js` | 2129 | CONFIRMED |

### High (P1)

| ID | Title | File | Line | Status |
|----|-------|------|------|--------|
| BE-005 | No password validation on change-password | `routes/index.js` | 489 | CONFIRMED |
| BE-006 | Password change middleware on every request | `routes/index.js` | 219 | CONFIRMED |
| BE-007 | No per-user rate limiting (IP only) | `app.js` | 77 | CONFIRMED |
| BE-008 | No request validation library (Zod) | All routes | — | CONFIRMED |
| BE-009 | CORS dev allows localhost without strict validation | `app.js` | 92 | CONFIRMED |
| BE-010 | No CSP headers | `app.js` | 138 | CONFIRMED |

---

## Root Cause Groups

| Group | Issues | Fix Strategy |
|-------|--------|--------------|
| useResource misuse | FE-001, FE-002 | Fix WardenAttendance to use endpoint string + local state + `setData` |
| Hardcoded values | FE-003, FE-004 | Use auth context `user.hostelId`; remove demo creds in prod build |
| Missing hostel scoping | FE-006, FE-007, FE-008 | Create warden-specific pages with hostelId filter |
| Duplicate fetch | FE-005 | Remove `useResource` from NotificationsList; use only context |
| Missing validation | FE-009 | Add date range validator for LEAVE type (mirror OUTPASS) |
| API contract gap | FE-010 | Add `changePassword` to `authApi`; enable Settings security tab |
| Navbar role handling | FE-011 | Add profile routes for all portal roles |
| EntityModal pattern | FE-012 | Use `onOpenChange` callback; ensure new object reference |
| Scroll prop | FE-013 | Change to numeric/percentage value |
| Timeouts | FE-014 | Add AbortController timeout client-side; express-timeout server-side |
| Session duration | FE-015 | Align JWT to 24h OR implement proactive refresh |
| Backend auth guards | BE-001, BE-002 | Add `requestUser()` guards to all public GET endpoints |
| JWT secret | BE-003 | Remove fallback; require JWT_SECRET always |
| Race condition | BE-004 | Add `{ isolationLevel: 'Serializable' }` to leave decision transaction |
| Password validation | BE-005 | Reuse student creation validation logic |
| Middleware perf | BE-006 | Move to route-level middleware; cache in JWT |
| Rate limiting | BE-007 | Add user-scoped limiter for sensitive endpoints |
| Validation lib | BE-008 | Adopt Zod schemas for all endpoints |
| CORS strict | BE-009 | Explicit origin list; no wildcard |
| CSP headers | BE-010 | Configure `helmet.contentSecurityPolicy()` |

---

## False Positives / Non-Issues

| Claimed Issue | Verdict | Reason |
|---------------|---------|--------|
| Admin pages used by warden without auth | FALSE | Backend scopes `/complaints`, `/allocations`, `/leaves` by `requestStudentIds(user)` |
| DataTable max-content invalid | MINOR | Works in modern browsers; Ant Design passes through to CSS |
| StudentNotices references admin | FALSE | Subtitle text only; uses correct `/notices` endpoint |