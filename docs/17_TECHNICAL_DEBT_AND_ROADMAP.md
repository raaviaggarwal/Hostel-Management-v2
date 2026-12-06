# Technical Debt & Roadmap

## Debt Classification

| Priority | Definition | SLA |
|----------|------------|-----|
| **P0** | Security, data loss, production outage | Fix immediately |
| **P1** | Major bug, significant UX impact, blocks feature | Next sprint |
| **P2** | Code quality, maintainability, minor bug | Within quarter |
| **P3** | Nice-to-have, tech improvement, future-proofing | Backlog |

---

## P0 — Critical (Do First)

| ID | Item | Location | Impact | Remediation |
|----|------|----------|--------|-------------|
| P0-1 | **12+ public endpoints exposing sensitive data** | `routes/index.js` | Data breach, compliance | Add `adminUser()`/`requestUser()` guards to ALL GET endpoints |
| P0-2 | **PUT /medical/incidents/:id missing auth** | `routes/index.js:2549` | Unauthorized medical data modification | Add warden/admin guard |
| P0-3 | **JWT/Frontend session duration mismatch (2h vs 24h)** | `auth.js:21` vs `auth.js:7` (frontend) | Confusing UX, repeated logins | Align to 24h both sides OR 2h with proactive refresh |
| P0-4 | **Leave decision race condition (Read Committed)** | `routes/index.js:2129` | Quota exceeded, data corruption | Add `{ isolationLevel: 'Serializable' }` to transaction |
| P0-5 | **No password validation on change-password** | `routes/index.js:489` | Weak passwords | Reuse student creation validation |
| P0-6 | **JWT secret fallback `dev-secret`** | `auth.js:9` | Weak secret in prod if env missing | Remove fallback; require `JWT_SECRET` always |

---

## P1 — High

| ID | Item | Location | Impact | Remediation |
|----|------|----------|--------|-------------|
| P1-1 | **Password change middleware on every request** | `routes/index.js:219` | Performance, blocks valid requests | Move to route-level middleware; cache in JWT |
| P1-2 | **No per-user rate limiting (IP only)** | `app.js:77` | Authenticated abuse, credential stuffing | Add user-scoped limiter for sensitive endpoints |
| P1-3 | **No request validation library** | All routes | Inconsistent validation, security gaps | Adopt Zod schemas for all endpoints |
| P1-4 | **String dates (no DateTime)** | `schema.prisma` | Timezone bugs, no range queries | Migrate to `DateTime` + UTC; ISO strings |
| P1-5 | **Denormalized Student fields (roomno, seater, hostelId)** | `schema.prisma`, `routes/index.js` | Sync bugs, data inconsistency | Remove denormalized fields; use `include: { room: true }` |
| P1-6 | **No API versioning** | All routes | Breaking changes risk | Add `/api/v1/` prefix; version headers |
| P1-7 | **CORS dev allows localhost without strict validation** | `app.js:92` | CSRF risk in dev | Explicit origin list; no wildcard |
| P1-8 | **No CSP headers** | `app.js:138` (helmet default) | XSS risk | Configure `helmet.contentSecurityPolicy()` |

---

## P2 — Medium

| ID | Item | Location | Impact | Remediation |
|----|------|----------|--------|-------------|
| P2-1 | **Monolithic routes/index.js (2835 lines)** | `routes/index.js` | Merge conflicts, hard to navigate | Split into feature routers (`hostels.js`, `students.js`, etc.) |
| P2-2 | **No TypeScript** | Entire codebase | Refactoring risk, no compile-time safety | Incremental migration: shared types → API contracts → components |
| P2-3 | **JSON arrays without schema (hostelPrefs, history, decisions)** | `schema.prisma` | Invalid data, no referential integrity | Normalize `hostelPrefs` → `AllocationPreference` table |
| P2-4 | **No background job queue** | All async ops | Blocks response, no retries | Add BullMQ for notifications, audit logs, emails |
| P2-5 | **Polling only (no WebSocket/SSE)** | Frontend + Backend | 30s latency, resource waste | Add SSE for notifications; WebSocket for real-time |
| P2-6 | **No request timeout (client/server)** | `apiFetch`, Express | Hanging requests | Add `timeout` to fetch; `express-timeout` middleware |
| P2-7 | **Audit log IP/User-Agent truncated (255 chars)** | `auditMeta`, `AuditLog` model | Forensics incomplete | Increase to 1000 or use TEXT |
| P2-8 | **Error messages leak stack in dev** | `app.js:179` | Info disclosure | Sanitize production errors; dev only |
| P2-9 | **No structured logging correlation (request ID)** | `logger.js` | Hard to trace requests | Add `requestId` middleware; include in all logs |
| P2-10 | **Lazy-load ALL pages (critical pages delayed)** | `App.jsx` | Slow first paint for dashboard/login | Eager-load Login, dashboards; lazy-load rest |

---

## P3 — Low / Nice to Have

| ID | Item | Location | Remediation |
|----|------|----------|-------------|
| P3-1 | Commented dead code (55 lines) | `app.js:1-55` | Remove |
| P3-2 | `console.error` in production error handler | `app.js:180` | Use logger |
| P3-3 | No OpenAPI/Swagger spec | — | Add `swagger-jsdoc` + `swagger-ui-express` |
| P3-4 | No dependency scanning in CI | `.github/workflows/ci.yml` | Add `npm audit` step |
| P3-5 | No secret scanning in CI | — | Add `gitleaks` or `trufflehog` |
| P3-6 | `setTimeout` in shutdown never cleared | `index.js:22` | Clear on successful shutdown |
| P3-7 | No mutation testing | — | Add Stryker |
| P3-8 | No visual regression testing | — | Add Chromatic/Percy |
| P3-9 | No accessibility (a11y) testing | — | Add axe-core |
| P3-10 | No performance/load testing | — | Add k6/Artillery |

---

## Roadmap

### Milestone 1: Security Hardening (Week 1-2)
- [ ] P0-1: Auth guards on all public endpoints
- [ ] P0-2: Fix medical incidents PUT auth
- [ ] P0-3: Align JWT/frontend session duration
- [ ] P0-4: Serializable isolation for leave decision
- [ ] P0-5: Password validation on change
- [ ] P0-6: Remove JWT secret fallback
- [ ] P1-7: Strict CORS origins
- [ ] P1-8: Configure CSP headers

### Milestone 2: Data Integrity & Quality (Week 3-4)
- [ ] P1-4: Migrate string dates → DateTime
- [ ] P1-5: Remove denormalized Student fields
- [ ] P2-3: Normalize hostelPrefs
- [ ] P2-9: Add request ID correlation logging
- [ ] P1-3: Adopt Zod for request validation
- [ ] P2-10: Eager-load critical pages

### Milestone 3: Architecture & Scalability (Week 5-8)
- [ ] P2-1: Split monolithic router into feature modules
- [ ] P2-2: Begin TypeScript migration (shared types first)
- [ ] P1-6: Add API versioning (`/api/v1/`)
- [ ] P2-4: Add BullMQ for background jobs
- [ ] P2-5: Add SSE for real-time notifications
- [ ] P1-2: Per-user rate limiting

### Milestone 4: Observability & Reliability (Week 9-12)
- [ ] P2-6: Request timeouts (client + server)
- [ ] P2-7: Increase audit log field sizes
- [ ] P2-8: Sanitize production error messages
- [ ] P3-3: OpenAPI/Swagger documentation
- [ ] P3-4: Dependency scanning in CI
- [ ] P3-5: Secret scanning in CI
- [ ] Add health check details (DB connectivity, migrations)

### Milestone 5: Testing & Quality (Ongoing)
- [ ] Configure Vitest coverage (`--coverage`)
- [ ] Add E2E tests (Playwright) for critical flows
- [ ] Add accessibility tests (axe-core)
- [ ] Add visual regression (Chromatic)
- [ ] Add mutation testing (Stryker)
- [ ] Add performance benchmarks (k6)

---

## Effort Estimates

| Item | Effort | Risk |
|------|--------|------|
| P0-1 (auth guards) | 4h | Low |
| P0-4 (leave decision serializable) | 2h | Medium (test concurrency) |
| P1-4 (DateTime migration) | 16h | High (data migration, frontend changes) |
| P1-5 (denormalized fields) | 12h | High (sync logic throughout) |
| P2-1 (split router) | 24h | Medium (testing) |
| P2-2 (TypeScript) | 40h+ | Medium (incremental) |
| P2-4 (BullMQ) | 16h | Low |
| P2-5 (SSE) | 8h | Low |

---

## Dependency Graph

```mermaid
graph TD
    P0-1 --> P1-3
    P0-4 --> P1-4
    P1-4 --> P1-5
    P1-5 --> P2-1
    P2-2 --> P2-1
    P2-4 --> P2-5
    P1-6 --> P2-1
```

**Key dependencies:**
- DateTime migration (P1-4) should precede denormalized removal (P1-5)
- TypeScript (P2-2) makes router split (P2-1) safer
- Zod validation (P1-3) helps router split
- BullMQ (P2-4) enables SSE (P2-5) for notifications

---

## Decision Log

| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-11-19 | Prioritize P0 security over all | Production deployment blocker |
| 2026-11-19 | DateTime migration before denormalized removal | Denormalized fields include date strings |
| 2026-11-19 | Incremental TypeScript migration | Big bang too risky |
| 2026-11-19 | BullMQ before SSE | Queue needed for reliable delivery |
| 2026-11-19 | API versioning with router split | Natural boundary |

---

## Metrics to Track

| Metric | Target | Current |
|--------|--------|---------|
| Critical security findings | 0 | 4 |
| Public endpoints without auth | 0 | 12+ |
| Test coverage | >80% | Unknown (not configured) |
| TypeScript coverage | 100% | 0% |
| Mean time to deploy | <10 min | Unknown |
| Build time | <3 min | ~2 min |
| Bundle size (gzipped) | <200 KB | Unknown |
| API response time (p95) | <200ms | Unknown |
| Error rate | <0.1% | Unknown |