# Master Remediation Roadmap

**Generated:** 2026-11-20
**Based on:** Verified Issue Registry (00_VERIFIED_ISSUE_REGISTRY.md)

---

## Phase Overview

| Phase | Focus | Duration | Priority |
|-------|-------|----------|----------|
| **Phase 1** | Security & Core Functionality Fixes | Week 1-2 | P0/P1 |
| **Phase 2** | Authorization & Data Integrity | Week 3-4 | P1 |
| **Phase 3** | Code Quality & UX Improvements | Week 5-6 | P2/P3 |
| **Phase 4** | Testing & Hardening | Week 7-8 | All |

---

## Phase 1: Security & Core Functionality (Week 1-2)

### Objective
Fix all critical security vulnerabilities and broken core functionality. No new features — only corrections.

### Frontend Tasks

| Task ID | Issue | File(s) | Description | Effort | Risk |
|---------|-------|---------|-------------|--------|------|
| F1-1 | FE-001, FE-002 | `WardenAttendance.jsx` | Fix `useResource` call; replace `setRecords` with local state + `setData`; use endpoint string `/warden/attendance/register` | 4h | Medium |
| F1-2 | FE-003 | `Login.jsx` | Remove `DEMO_ACCOUNTS` and `initialValues` in production build (use `import.meta.env.PROD`) | 1h | Low |
| F1-3 | FE-004 | `CaretakerDashboard.jsx` + `backend/routes/index.js` | Use `user.hostelId` from auth; add `'caretaker'` to `/rooms` allowed roles (line 869) | 2h | Low |
| F1-4 | FE-005 | `NotificationsList.jsx` | Remove `useResource('/notifications')`; use only `useNotifications` context | 1h | Low |
| F1-5 | FE-006, FE-007, FE-008 | New: `WardenNotices.jsx`, `WardenMess.jsx` + `WardenRoutes.jsx` | Create warden-scoped Notices and Mess pages with hostel filtering | 6h | Medium |
| F1-6 | FE-009 | `StudentLeave.jsx` | Add date range validator for LEAVE type (mirror OUTPASS validator lines 191-197) | 2h | Low |
| F1-7 | FE-010 | `api/client.js` + `Settings.jsx` | Add `changePassword` to `authApi`; enable Security tab with form | 2h | Low |
| F1-8 | FE-011 | `Navbar.jsx` + `navigation.jsx` + route files | Add profile routes for caretaker, mess_manager, security, housekeeping, parent | 3h | Low |
| F1-9 | FE-012 | `EntityModal.jsx` | Fix `initialValues` handling: use `onOpenChange` callback; ensure new object reference | 2h | Medium |
| F1-10 | FE-013 | `DataTable.jsx` + 3 pages | Change `scroll={{ x: 'max-content' }}` to `scroll={{ x: 1200 }}` (or percentage) | 1h | Low |
| F1-11 | FE-014 | `api/client.js` + `backend/app.js` | Add AbortController timeout (10s) client; `express-timeout` middleware server | 2h | Low |
| F1-12 | FE-015 | `frontend/auth.js` + `backend/auth.js` | Align JWT expiry to 24h (recommended) OR implement proactive token refresh at 1.5h | 2h | Medium |

### Backend Tasks

| Task ID | Issue | File(s) | Description | Effort | Risk |
|---------|-------|---------|-------------|--------|------|
| B1-1 | BE-001 | `routes/index.js` | Add auth guards to 12+ public endpoints: `/hostels`, `/inventory`, `/wifi`, `/mess-menu`, `/attendance`, `/admin/reports`, `/settings`, `/medical`, `/notices`, `/mess/feedback`, `/mess/complaints`, `/mess/inspections` | 4h | Low |
| B1-2 | BE-002 | `routes/index.js:2549` | Add warden/admin guard to `PUT /medical/incidents/:id` | 1h | Low |
| B1-3 | BE-003 | `auth.js:9` | Remove `dev-secret` fallback; throw if `JWT_SECRET` not set | 1h | Low |
| B1-4 | BE-004 | `routes/index.js:2129` | Add `{ isolationLevel: 'Serializable' }` to leave decision transaction | 1h | Medium |
| B1-5 | BE-005 | `routes/index.js:489` | Add password validation to change-password (min 8 chars, complexity) | 2h | Low |
| B1-6 | BE-006 | `routes/index.js:219` | Move `requirePasswordChange` to route-level middleware; cache `mustChangePassword` in JWT | 3h | Medium |
| B1-7 | BE-007 | `app.js:77` | Add user-scoped rate limiter for sensitive endpoints (login, change-password, leave submit) | 2h | Low |
| B1-8 | BE-008 | `routes/index.js` | Adopt Zod schemas for all endpoints (start with auth, leaves, complaints) | 8h | Medium |
| B1-9 | BE-009 | `app.js:92` | Strict CORS: explicit origin list; no wildcard even in dev | 1h | Low |
| B1-10 | BE-010 | `app.js:138` | Configure `helmet.contentSecurityPolicy()` with strict directives | 2h | Low |
| B1-11 | FE-016 | `backend/app.js:1-55` | Remove commented dead code | 0.5h | None |
| B1-12 | FE-017 | `backend/app.js:180` | Replace `console.error` with `logger.error` | 0.5h | None |

### Phase 1 Deliverables
- [ ] All P0/P1 frontend bugs fixed and tested
- [ ] All P0/P1 backend security issues remediated
- [ ] WardenAttendance functional (load, edit, save)
- [ ] CaretakerDashboard works for assigned hostel
- [ ] Notifications single-fetch
- [ ] Warden Notices/Mess pages with hostel scoping
- [ ] StudentLeave date validation
- [ ] Password change flow working end-to-end
- [ ] Navbar profiles for all roles
- [ ] Session duration aligned

---

## Phase 2: Authorization & Data Integrity (Week 3-4)

### Objective
Strengthen authorization, fix data consistency issues, improve API contracts.

### Frontend Tasks

| Task ID | Issue | File(s) | Description | Effort |
|---------|-------|---------|-------------|--------|
| F2-1 | — | `WardenStudents.jsx` | Verify hostel scoping works for room assignment | 2h |
| F2-2 | — | `WardenAllocations.jsx` | Verify allocation decisions respect hostel scope | 2h |
| F2-3 | — | `WardenComplaints.jsx` | Verify complaint filtering by hostel | 2h |
| F2-4 | — | `WardenEntryExit.jsx` | Verify entry-exit logs scoped to hostel | 2h |
| F2-5 | — | `StudentDashboard.jsx` | Add hostel context to student views | 2h |
| F2-6 | — | `StudentNotices.jsx` | Already filtered by backend for students | — |

### Backend Tasks

| Task ID | Issue | File(s) | Description | Effort |
|---------|-------|---------|-------------|--------|
| B2-1 | P1-4 | `schema.prisma` | Migrate string dates to `DateTime` (UTC) — major migration | 16h |
| B2-2 | P1-5 | `schema.prisma` + `routes/index.js` | Remove denormalized Student fields (`roomno`, `seater`, `hostelId`, `blockId`); use `include: { room: true }` | 12h |
| B2-3 | P2-3 | `schema.prisma` | Normalize `hostelPrefs` JSON → `AllocationPreference` table | 8h |
| B2-4 | P2-9 | `logger.js` + `routes/index.js` | Add request ID correlation middleware | 4h |
| B2-5 | P1-3 | `routes/index.js` | Complete Zod schema adoption for all endpoints | 8h |
| B2-6 | P2-10 | `App.jsx` + route files | Eager-load Login, dashboards; lazy-load rest | 2h |
| B2-7 | — | `routes/index.js` | Split monolithic router into feature modules | 24h |

### Phase 2 Deliverables
- [ ] All warden pages properly scoped to hostel
- [ ] DateTime migration complete
- [ ] Denormalized fields removed
- [ ] Request ID correlation in logs
- [ ] Zod validation on all endpoints
- [ ] Router split into modules

---

## Phase 3: Code Quality & UX (Week 5-6)

### Objective
Improve maintainability, developer experience, and user experience.

### Frontend Tasks

| Task ID | Issue | File(s) | Description | Effort |
|---------|-------|---------|-------------|--------|
| F3-1 | FE-018 | `App.jsx`, route files | Eager-load critical pages (Login, dashboards) | 2h |
| F3-2 | FE-019 | New: `GlobalLoadingContext` | Add global loading state provider | 3h |
| F3-3 | FE-020 | — | TypeScript migration (incremental) | 40h+ |
| F3-4 | P2-2 | Entire codebase | Begin TypeScript migration: shared types → API contracts → components | 40h+ |
| F3-5 | P2-4 | New: BullMQ setup | Add background job queue for notifications, audit logs, emails | 16h |
| F3-6 | P2-5 | New: SSE/WebSocket | Add SSE for real-time notifications | 8h |
| F3-7 | P1-6 | `routes/index.js` | Add API versioning (`/api/v1/`) | 8h |

### Backend Tasks

| Task ID | Issue | File(s) | Description | Effort |
|---------|-------|---------|-------------|--------|
| B3-1 | P2-6 | `api/client.js` + `app.js` | Request timeouts (client + server) | 4h |
| B3-2 | P2-7 | `auditMeta`, `schema.prisma` | Increase audit log IP/User-Agent field sizes | 2h |
| B3-3 | P2-8 | `app.js:179` | Sanitize production error messages | 1h |
| B3-4 | P3-3 | New: Swagger | Add OpenAPI/Swagger documentation | 8h |

### Phase 3 Deliverables
- [ ] Global loading state
- [ ] TypeScript migration started
- [ ] BullMQ for background jobs
- [ ] SSE for notifications
- [ ] API versioning
- [ ] Request timeouts configured
- [ ] Audit log fields expanded
- [ ] Swagger documentation

---

## Phase 4: Testing & Hardening (Week 7-8)

### Objective
Comprehensive testing, observability, production readiness.

### Tasks

| Task ID | Description | Effort |
|---------|-------------|--------|
| T4-1 | Configure Vitest coverage (`--coverage`) | 4h |
| T4-2 | Add E2E tests (Playwright) for critical flows: login, attendance, leave, allocation, complaints | 16h |
| T4-3 | Add accessibility tests (axe-core) | 4h |
| T4-4 | Add visual regression (Chromatic) | 4h |
| T4-5 | Add mutation testing (Stryker) | 8h |
| T4-6 | Add performance benchmarks (k6) | 8h |
| T4-7 | Dependency scanning in CI (`npm audit`) | 2h |
| T4-8 | Secret scanning in CI (gitleaks) | 2h |
| T4-9 | Health check details (DB connectivity, migrations) | 2h |
| T4-10 | Load testing critical endpoints | 8h |

### Phase 4 Deliverables
- [ ] >80% test coverage
- [ ] E2E tests for all critical user flows
- [ ] Accessibility compliance
- [ ] Visual regression baseline
- [ ] CI security scanning
- [ ] Performance baselines
- [ ] Production deployment checklist complete

---

## Effort Summary

| Phase | Frontend | Backend | Total |
|-------|----------|---------|-------|
| Phase 1 | ~28h | ~30h | ~58h |
| Phase 2 | ~12h | ~72h | ~84h |
| Phase 3 | ~95h | ~15h | ~110h |
| Phase 4 | ~30h | ~34h | ~64h |
| **Total** | **~165h** | **~151h** | **~316h** |

---

## Milestone Gates

| Milestone | Criteria | Go/No-Go |
|-----------|----------|----------|
| M1: Phase 1 Complete | All P0/P1 issues fixed; WardenAttendance works; security audit passes | Manual test + automated security scan |
| M2: Phase 2 Complete | Hostel scoping verified; DateTime migration; router split | Integration test suite passes |
| M3: Phase 3 Complete | TypeScript >50%; SSE working; API versioned | Build passes; no regressions |
| M4: Phase 4 Complete | Coverage >80%; E2E green; CI security clean | Release candidate ready |