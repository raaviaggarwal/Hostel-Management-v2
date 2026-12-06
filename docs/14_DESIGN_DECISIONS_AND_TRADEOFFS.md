# Design Decisions & Tradeoffs

## Overview

This document captures significant architectural and design choices, their rationale, alternatives, and when to reconsider.

---

## 1. Monolithic Router vs. Modular Routes

**Decision:** Single `routes/index.js` (2835 lines) with all endpoints and helpers.

**Problem Solved:** Simplicity — no route registration boilerplate, easy to search, single file for all API logic.

**Alternatives:**
- Modular routers per feature (`hostels.js`, `students.js`, etc.) with `router.use()`
- Controllers + services layer (MVC)

**Tradeoffs:**
| Aspect | Monolithic | Modular |
|--------|------------|---------|
| Navigation | Easy (single file) | Requires jumping files |
| Merge conflicts | High (single file) | Low |
| Testing | Harder to isolate | Easier to mock per module |
| Onboarding | One file to read | Multiple files |
| Code reuse | Copy-paste risk | Shared services |

**When to Change:** Team >2 developers; frequent merge conflicts; need for feature-specific middleware.

**Recommendation:** Split into feature routers when team grows. Keep helpers in separate modules.

---

## 2. String Dates vs. DateTime

**Decision:** All date/time fields stored as `String` (YYYY-MM-DD or YYYY-MM-DD HH:mm:ss) in Prisma schema.

**Problem Solved:** Avoids timezone complexity; matches frontend `dayjs` string parsing; simple SQLite/PostgreSQL compatibility.

**Alternatives:** Prisma `DateTime` (UTC) with frontend timezone handling.

**Tradeoffs:**
| Aspect | String | DateTime |
|--------|--------|----------|
| Timezone | Manual (app handles) | Automatic (UTC) |
| Range queries | Lexicographic only | Native |
| Sorting | String sort = date sort | Native |
| Frontend | Direct display | Requires formatting |
| Migration | Hard to change | Standard |

**When to Change:** Need complex date ranges, timezone-aware users, reporting across timezones.

**Recommendation:** Migrate to `DateTime` + UTC; store ISO strings; use `dayjs.utc()` in frontend.

---

## 3. Denormalized Fields (Student.roomno, seater, hostelId)

**Decision:** Duplicate Room fields on Student for list performance.

**Problem Solved:** Avoid joins when listing students with room info; single-query dashboards.

**Alternatives:** Pure normalized (join Room when needed); Prisma `include` with select.

**Tradeoffs:**
| Aspect | Denormalized | Normalized |
|--------|--------------|------------|
| Read performance | Fast (single table) | Slower (join) |
| Write complexity | High (sync multiple tables) | Low |
| Consistency risk | **High** (bugs in sync) | None |
| Storage | Higher | Lower |

**When to Change:** Sync bugs appear (already present in room assignment); read performance not critical.

**Recommendation:** Remove denormalized fields; use `include: { room: true }` with `select` for lists. Add DB indexes on `Student.roomId`.

---

## 4. JSON Arrays for Variable-Length Data

**Decision:** `hostelPrefs` (Allocation), `history` (Allocation), `decisions/actionItems` (Committee), `issues` (Wifi) as `Json` (JSONB).

**Problem Solved:** Flexible schema without join tables; variable-length preferences/history.

**Alternatives:** Separate relation tables (`AllocationPreference`, `AllocationHistory`).

**Tradeoffs:**
| Aspect | JSON | Relation Tables |
|--------|------|-----------------|
| Flexibility | High | Fixed schema |
| Querying | Limited (PostgreSQL JSONB ops) | Full SQL |
| Validation | None (app-level) | FK constraints |
| Migration | Easy (add fields) | Schema changes |

**When to Change:** Need to query/filter by array elements (e.g., "all allocations preferring hostel 1"); referential integrity needed.

**Recommendation:** Keep for history/logs; normalize `hostelPrefs` to `AllocationPreference` table.

---

## 5. JWT with TokenVersion Invalidation

**Decision:** Stateless JWT + `tokenVersion` in DB for server-side invalidation.

**Problem Solved:** Logout/password-change invalidates all tokens without token blacklist.

**Alternatives:** Token blacklist (Redis); short JWT + refresh tokens; opaque session tokens.

**Tradeoffs:**
| Aspect | TokenVersion | Blacklist | Refresh Tokens |
|--------|--------------|-----------|----------------|
| Scalability | High (no store) | Needs Redis | Medium |
| Latency | 1 DB read per request | 1 Redis check | 2 tokens |
| Logout | Immediate | Immediate | Immediate (access) |
| Complexity | Low | Medium | High |

**When to Change:** Need immediate logout across clusters without DB read; add refresh token rotation.

**Recommendation:** Current approach is solid for single-region. Add `tokenVersion` to JWT payload for client-side expiry detection.

---

## 6. Serializable Isolation for Room Operations

**Decision:** `Serializable` isolation + `SELECT ... FOR UPDATE` for room allocation/transfer/assignment.

**Problem Solved:** Prevents double-booking last bed; ensures room capacity invariants.

**Alternatives:** Optimistic locking (version column); application-level locks (Redis); pessimistic locking with `Read Committed`.

**Tradeoffs:**
| Aspect | Serializable + FOR UPDATE | Optimistic | Redis Locks |
|--------|---------------------------|------------|-------------|
| Correctness | **Guaranteed** | Retry on conflict | Depends on impl |
| Performance | Lower (locks) | Higher (retries) | Network hop |
| Deadlocks | Possible (mitigated by sort) | None | Possible |
| Complexity | Medium | Low | Medium |

**When to Change:** Contention too high (many concurrent allocations); move to optimistic with version column.

**Recommendation:** Current approach correct. Keep sorted lock acquisition (by room ID) to prevent deadlocks.

---

## 7. Hostel-Level Authorization (Warden Scoping)

**Decision:** Wardens only see data for their `hostelId`; Chief Warden (`hostelId=null`) sees all.

**Problem Solved:** Multi-hostel isolation; wardens cannot access other hostels' students.

**Alternatives:** Role-based only (warden sees all); organization-level tenancy.

**Tradeoffs:**
| Aspect | Hostel Scoping | Role-Only | Tenancy |
|--------|----------------|-----------|---------|
| Security | **High** | Low | High |
| Flexibility | Medium | High | High |
| Complexity | Medium (scoping functions) | Low | High |
| Chief Warden | Special case (null hostelId) | N/A | Parent org |

**When to Change:** Wardens need cross-hostel view (add `hostelId` array to User); multi-campus tenancy.

**Recommendation:** Current model works. Document Chief Warden as "super-warden" explicitly.

---

## 8. Merged Leave + OutPass Table

**Decision:** Single `Leave` table with `requestType` ('LEAVE'|'OUTPASS') + optional timestamps.

**Problem Solved:** Unified approval flow, quota, history; avoids code duplication.

**Alternatives:** Separate `Leave` and `Outpass` tables with shared interface.

**Tradeoffs:**
| Aspect | Merged | Separate |
|--------|--------|----------|
| Code reuse | High (single workflow) | Duplicate logic |
| Schema | Nullable columns | Cleaner |
| Queries | Filter by requestType | Simpler |
| Migration | Complex (data merge) | Easier |

**When to Change:** Leave/Outpass workflows diverge significantly (different approvers, fields, SLA).

**Recommendation:** Keep merged; add `requestType` index if querying by type frequently.

---

## 9. No Background Job Queue

**Decision:** All operations synchronous in request (notifications, audit logs, EntryExit linking).

**Problem Solved:** Simplicity — no Redis, no worker processes, no retry logic.

**Alternatives:** BullMQ/Redis, Agenda, pg-boss, Inngest.

**Tradeoffs:**
| Aspect | Sync | Async Queue |
|--------|------|-------------|
| Latency | Higher (blocks response) | Low (fire-and-forget) |
| Reliability | Fails with request | Retries, DLQ |
| Scalability | Limited | Horizontal |
| Complexity | None | Medium |
| Debugging | Easy | Harder |

**When to Change:** Notification volume high; email/SMS added; long-running tasks (reports, exports).

**Recommendation:** Add BullMQ when async needed. Start with notifications + audit logs.

---

## 10. Polling vs. WebSockets

**Decision:** Frontend polls (5-30s) for dashboards, notifications, lists.

**Problem Solved:** No WebSocket server, no connection management, works over HTTP/2.

**Alternatives:** Socket.io, native WebSockets, Server-Sent Events (SSE), GraphQL subscriptions.

**Tradeoffs:**
| Aspect | Polling | WebSocket/SSE |
|--------|---------|---------------|
| Server complexity | None | Medium |
| Latency | 5-30s | Real-time |
| Resource usage | Higher (idle requests) | Lower (persistent) |
| Scalability | Easy (stateless) | Sticky sessions/Redis |
| Browser support | Universal | Universal |

**When to Change:** Real-time UX critical (chat, live collaboration); high-frequency updates.

**Recommendation:** Keep polling for now. Add SSE for notifications when volume justifies.

---

## 11. React Context for Global State

**Decision:** Three Context providers (Auth, Theme, Notifications) at app root.

**Problem Solved:** Avoid prop drilling; simple global state without Redux/Zustand.

**Alternatives:** Redux Toolkit, Zustand, Jotai, React Query (TanStack Query).

**Tradeoffs:**
| Aspect | Context | Redux/Zustand | React Query |
|--------|---------|---------------|-------------|
| Boilerplate | Low | Medium | Low |
| DevTools | Basic | Excellent | Good |
| Performance | Re-renders all consumers | Selective | Automatic |
| Server state | Manual | Manual | **Built-in** |
| Learning curve | Low | Medium | Low |

**When to Change:** Complex client state (optimistic updates, cache invalidation); need devtools.

**Recommendation:** Migrate server state to React Query (`useQuery`/`useMutation`); keep Auth/Theme in Context.

---

## 12. Lazy Loading All Pages

**Decision:** Every page loaded via `React.lazy()` + `Suspense`.

**Problem Solved:** Smaller initial bundle; code splitting by route.

**Alternatives:** Eager loading; manual code splitting.

**Tradeoffs:**
| Aspect | Lazy All | Eager | Selective |
|--------|----------|-------|-----------|
| Initial load | Fastest | Slowest | Balanced |
| Navigation delay | First visit per route | None | Some |
| Complexity | Low (uniform) | None | Medium |

**When to Change:** Critical pages (login, dashboard) should load instantly; lazy-load rest.

**Recommendation:** Eager-load `Login`, `StudentDashboard`, `WardenDashboard`, `AdminDashboard`; lazy-load others.

---

## 13. Ant Design v6 with Custom Theme

**Decision:** Ant Design v6 + `ConfigProvider` theme token (`colorPrimary: '#04335C'`).

**Problem Solved:** Consistent UI, dark mode, component library.

**Alternatives:** Material UI, Chakra UI, Tailwind + Headless UI, custom CSS.

**Tradeoffs:**
| Aspect | Ant Design | MUI | Tailwind |
|--------|------------|-----|----------|
| Component richness | High | High | Low (build yourself) |
| Theming | Token-based | ThemeProvider | Config |
| Bundle size | Large | Large | Small |
| Dark mode | Built-in | Built-in | Manual |
| Learning curve | Medium | Medium | Low |

**When to Change:** Bundle size critical; need highly custom design system.

**Recommendation:** Stay with Ant Design; optimize bundle with tree-shaking (already ES modules).

---

## 14. No TypeScript

**Decision:** Plain JavaScript (ES Modules) with JSDoc-ready but no static types.

**Problem Solved:** Faster prototyping; no build step for types; lower barrier.

**Alternatives:** TypeScript (strict), JSDoc + TS-check, Flow.

**Tradeoffs:**
| Aspect | JS | TypeScript |
|--------|----|------------|
| Refactoring safety | Low | **High** |
| Autocomplete | Basic | **Full** |
| Onboarding | Easier | Harder |
| Build time | Faster | Slower |
| Runtime errors | More | Fewer |

**When to Change:** Team >3; frequent refactoring; production bugs from type errors.

**Recommendation:** Migrate to TypeScript incrementally (start with shared types, API contracts).

---

## 15. Prisma ORM vs. Raw SQL

**Decision:** Prisma Client for all database access.

**Problem Solved:** Type-safe queries, migrations, schema management, seeding.

**Alternatives:** Raw SQL (pg), Knex, Drizzle ORM, SQL query builders.

**Tradeoffs:**
| Aspect | Prisma | Raw SQL | Drizzle |
|--------|--------|---------|---------|
| Type safety | High | None | High |
| Migration DX | Excellent | Manual | Good |
| Performance | Good (some overhead) | Best | Best |
| Flexibility | Limited (no raw for some) | Full | High |
| Learning curve | Low | Medium | Low |

**When to Change:** Complex queries Prisma can't express; performance critical paths.

**Recommendation:** Stay with Prisma; use `$queryRaw` for FOR UPDATE and complex analytics.

---

## Summary: When to Revisit Each Decision

| Decision | Revisit Trigger |
|----------|-----------------|
| Monolithic router | Team >2, merge conflicts |
| String dates | Timezone bugs, reporting needs |
| Denormalized fields | Sync bugs, consistency issues |
| JSON arrays | Query/filter needs, referential integrity |
| TokenVersion | Multi-region, refresh tokens |
| Serializable isolation | Contention, deadlocks |
| Hostel scoping | Cross-hostel roles, multi-campus |
| Merged Leave table | Workflow divergence |
| Sync operations | Notification volume, email/SMS |
| Polling | Real-time UX requirements |
| Context state | Complex client state, devtools need |
| Lazy all pages | Critical page load times |
| Ant Design | Bundle size, custom design |
| No TypeScript | Team growth, refactoring pain |
| Prisma | Complex queries, performance |