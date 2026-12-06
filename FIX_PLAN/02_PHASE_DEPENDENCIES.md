# Phase Dependencies & Sequencing

**Generated:** 2026-11-20
**Purpose:** Define task dependencies, critical path, and parallelization opportunities

---

## Dependency Graph

```mermaid
graph TD
    %% Phase 1
    F1-1[F1-1: WardenAttendance fix] --> F1-5[F1-5: Warden pages]
    F1-2[F1-2: Remove demo creds] --> F1-7[F1-7: Password change]
    F1-3[F1-3: CaretakerDashboard] --> B1-11[B1-11: Backend /rooms roles]
    F1-4[F1-4: Notifications] --> F1-5
    F1-5[F1-5: WardenNotices/Mess] --> F2-1[F2-1: Verify warden scoping]
    F1-6[F1-6: Leave validation] --> B1-4[B1-4: Serializable leave decision]
    F1-7[F1-7: Password change] --> B1-5[B1-5: BE password validation]
    F1-8[F1-8: Navbar profiles] --> F2-1
    F1-9[F1-9: EntityModal fix] --> F1-5
    F1-10[F1-10: max-content] --> F1-5
    F1-11[F1-11: Timeouts] --> F1-1
    F1-12[F1-12: Session duration] --> B1-3[B1-3: JWT secret]

    %% Backend Phase 1
    B1-1[B1-1: Auth guards] --> B1-8[B1-8: Zod schemas]
    B1-2[B1-2: Medical incidents] --> B1-1
    B1-3[B1-3: JWT secret] --> B1-1
    B1-4[B1-4: Serializable leave] --> B1-5
    B1-5[B1-5: Password validation] --> B1-6
    B1-6[B1-6: Middleware perf] --> B1-7
    B1-7[B1-7: Rate limiting] --> B1-8
    B1-8[B1-8: Zod schemas] --> B2-5[B2-5: Complete Zod]
    B1-9[B1-9: CORS strict] --> B1-10
    B1-10[B1-10: CSP headers] --> B1-1
    B1-11[B1-11: /rooms roles] --> F1-3
    B1-12[B1-12: Dead code] -.-> B1-13[B1-13: console.error]

    %% Phase 2
    B2-1[B2-1: DateTime migration] --> B2-2[B2-2: Denormalized fields]
    B2-2[B2-2: Denormalized fields] --> B2-7[B2-7: Router split]
    B2-3[B2-3: Normalize hostelPrefs] --> B2-7
    B2-4[B2-4: Request ID] --> B2-5
    B2-5[B2-5: Complete Zod] --> B2-7
    B2-6[B2-6: Eager-load] --> F3-1
    B2-7[B2-7: Router split] --> B3-4[B3-4: API versioning]

    %% Phase 3
    F3-3[F3-3: TypeScript] --> F3-4[F3-4: TS migration]
    F3-4 --> B2-7
    F3-5[F3-5: BullMQ] --> F3-6[F3-6: SSE]
    B3-1[B3-1: Timeouts] --> F3-1
    B3-4[B3-4: API versioning] --> F3-7

    %% Phase 4
    T4-1[T4-1: Vitest coverage] --> T4-2[T4-2: E2E tests]
    T4-2 --> T4-3[T4-3: a11y tests]
    T4-3 --> T4-4[T4-4: Visual regression]
    T4-5[T4-5: Mutation testing] -.-> T4-2
    T4-6[T4-6: Performance] -.-> T4-2
    T4-7[T4-7: Dependency scan] --> T4-8[T4-8: Secret scan]
```

---

## Critical Path

```
F1-1 (WardenAttendance) → F1-5 (Warden pages) → F2-1 (Verify scoping)
     ↓
F1-12 (Session duration) → B1-3 (JWT secret) → B1-1 (Auth guards) → B1-8 (Zod) → B2-5 (Complete Zod) → B2-7 (Router split) → B3-4 (API versioning)
```

**Critical Path Duration:** ~58h (Phase 1) + ~72h (Phase 2 backend) + ~15h (Phase 3 backend) = **~145h**

---

## Parallelization Opportunities

### Can Run in Parallel (No Dependencies)

| Group | Tasks | Total Effort |
|-------|-------|--------------|
| **Group A: Independent Frontend Fixes** | F1-2, F1-4, F1-6, F1-10, F1-11 | 7h |
| **Group B: Independent Backend Fixes** | B1-2, B1-3, B1-11, B1-12, B1-13 | 4h |
| **Group C: Navbar & EntityModal** | F1-8, F1-9 | 5h |
| **Group D: Password Change** | F1-7, B1-5, B1-6 | 7h |

### Sequential Chains (Must Run in Order)

| Chain | Sequence | Total Effort |
|-------|----------|--------------|
| **Chain 1: WardenAttendance → Warden Pages** | F1-1 → F1-5 → F2-1 → F2-2 → F2-3 → F2-4 | 18h |
| **Chain 2: Auth Security** | F1-12 → B1-3 → B1-1 → B1-8 → B2-5 → B2-7 → B3-4 | 40h |
| **Chain 3: Data Migration** | B2-1 → B2-2 → B2-7 | 36h |
| **Chain 4: Real-time** | F3-5 → F3-6 | 24h |

---

## Task Dependency Matrix

| Task | Depends On | Blocks |
|------|------------|--------|
| F1-1 | — | F1-5, F1-11 |
| F1-2 | — | F1-7 |
| F1-3 | B1-11 | — |
| F1-4 | — | F1-5 |
| F1-5 | F1-1, F1-4, F1-9, F1-10 | F2-1, F2-2, F2-3, F2-4 |
| F1-6 | — | B1-4 |
| F1-7 | F1-2 | B1-5, B1-6 |
| F1-8 | — | F2-1 |
| F1-9 | — | F1-5 |
| F1-10 | — | F1-5 |
| F1-11 | — | F1-1 |
| F1-12 | — | B1-3 |
| B1-1 | B1-3, B1-10 | B1-8, B2-5 |
| B1-2 | — | B1-1 |
| B1-3 | F1-12 | B1-1 |
| B1-4 | F1-6 | B1-5 |
| B1-5 | B1-4, F1-7 | B1-6 |
| B1-6 | B1-5 | B1-7 |
| B1-7 | B1-6 | B1-8 |
| B1-8 | B1-1, B1-7 | B2-5 |
| B1-9 | — | B1-10 |
| B1-10 | B1-9 | B1-1 |
| B1-11 | — | F1-3 |
| B2-1 | — | B2-2 |
| B2-2 | B2-1 | B2-7 |
| B2-3 | — | B2-7 |
| B2-4 | — | B2-5 |
| B2-5 | B1-8, B2-4 | B2-7 |
| B2-6 | — | F3-1 |
| B2-7 | B2-2, B2-3, B2-5, F3-4 | B3-4 |
| F3-1 | B2-6 | — |
| F3-4 | — | B2-7 |
| F3-5 | — | F3-6 |
| F3-6 | F3-5 | — |
| B3-1 | — | F3-1 |
| B3-4 | B2-7 | F3-7 |

---

## Resource Allocation Recommendation

### 2-Developer Team (Optimal)

**Developer A (Frontend Focus):**
- Week 1: F1-1, F1-2, F1-4, F1-6, F1-10, F1-11 (14h)
- Week 2: F1-5, F1-7, F1-8, F1-9, F1-12 (14h)
- Week 3: F2-1, F2-2, F2-3, F2-4, F3-1 (10h)
- Week 4: F3-3, F3-4 (TypeScript) (40h+)

**Developer B (Backend Focus):**
- Week 1: B1-11, B1-2, B1-3, B1-12, B1-13, B1-9, B1-10 (10h)
- Week 2: B1-1, B1-4, B1-5, B1-6, B1-7, B1-8 (15h)
- Week 3: B2-1 (DateTime migration) (16h)
- Week 4: B2-2, B2-3, B2-4, B2-5 (32h)
- Week 5: B2-7 (Router split) (24h)
- Week 6: B3-4, F3-5, F3-6 (BullMQ + SSE) (24h)

### 1-Developer Team (Sequential)

Follow critical path strictly. Estimated duration: **8-10 weeks**.

---

## Risk Mitigation

| Risk | Impact | Mitigation |
|------|--------|------------|
| DateTime migration breaks frontend | High | Run migration in staging first; coordinate FE/BE deploy |
| Router split causes route conflicts | Medium | Split incrementally; test each module |
| TypeScript migration blocks other work | Medium | Do TS in separate branch; merge after Phase 2 |
| SSE requires BullMQ | Medium | Implement BullMQ first (F3-5 before F3-6) |
| Session duration change logs out users | High | Deploy FE+BE simultaneously; or implement refresh token |
| Zod schemas incomplete | Medium | Prioritize auth, leaves, complaints first |

---

## Go/No-Go Criteria Per Phase

### Phase 1 Go Criteria
- [ ] WardenAttendance loads, edits, saves correctly
- [ ] CaretakerDashboard shows correct hostel data
- [ ] Notifications single-fetch verified
- [ ] Warden Notices/Mess pages filter by hostel
- [ ] StudentLeave rejects invalid date ranges
- [ ] Password change works end-to-end
- [ ] All roles have profile navigation
- [ ] No console errors in production build
- [ ] Backend: all 12+ public endpoints have auth
- [ ] Backend: medical incidents PUT has auth
- [ ] Backend: JWT secret required (no fallback)
- [ ] Backend: leave decision uses Serializable
- [ ] Backend: password validation on change
- [ ] Backend: CORS strict, CSP configured

### Phase 2 Go Criteria
- [ ] All warden pages verified hostel-scoped
- [ ] DateTime migration complete (no string dates)
- [ ] Denormalized Student fields removed
- [ ] Request ID in all logs
- [ ] Zod on all endpoints
- [ ] Router split into modules

### Phase 3 Go Criteria
- [ ] TypeScript >50% coverage
- [ ] BullMQ processing notifications
- [ ] SSE delivering real-time updates
- [ ] API versioned (`/api/v1/`)
- [ ] Request timeouts configured

### Phase 4 Go Criteria
- [ ] Coverage >80%
- [ ] E2E tests pass for all critical flows
- [ ] a11y tests pass
- [ ] CI security scans clean
- [ ] Performance baselines established