# Security & Production Audit

## Executive Summary

**Overall Risk: HIGH** — Multiple critical and high-severity findings requiring immediate attention before production deployment.

---

## Findings Classification

| Severity | Count | Description |
|----------|-------|-------------|
| **Critical** | 4 | Direct data exposure, auth bypass, privilege escalation |
| **High** | 6 | Missing auth, weak session mgmt, race conditions |
| **Medium** | 8 | Info disclosure, weak validation, missing headers |
| **Low** | 5 | Code quality, logging gaps |
| **Informational** | 3 | Best practice improvements |

---

## Critical Findings

### C1: Public Endpoints Exposing Sensitive Data
**Location:** `backend/src/routes/index.js` — Multiple GET endpoints
**Evidence:** 12+ endpoints with NO authentication:
- `GET /hostels` (line 745) — All hostel details + occupancy
- `GET /inventory` (line 2316) — All room inventory items
- `GET /wifi` (line 2494) — All WiFi APs + status/issues
- `GET /mess-menu` (line 2561) — Weekly menu
- `GET /attendance` (line 2581) — **ALL student attendance records**
- `GET /admin/reports` (line 2778) — System stats (complaints, occupancy, mess rating)
- `GET /settings` (line 2817) — In-times, leave quota, warden contact
- `GET /medical` (line 2513) — Dispensary contacts + incidents
- `GET /notices` (line 2636) — All notices (student-scoped only but no auth)
- `GET /mess/feedback` (line 2402) — All mess feedback
- `GET /mess/complaints` (line 2434) — All mess complaints
- `GET /mess/inspections` (line 2475) — All inspections

**Risk:** Any unauthenticated user can enumerate hostels, see attendance of all students, view medical incidents, WiFi issues, inventory.

**Remediation:** Add `adminUser(req)` or `requestUser(req, res, [...])` guards to ALL endpoints. At minimum, require authentication.

---

### C2: PUT /medical/incidents/:id — No Authorization
**Location:** `backend/src/routes/index.js:2549`
**Evidence:**
```javascript
router.put('/medical/incidents/:id', async (req, res) => {
  const incident = await prisma.medicalIncident.findUnique({ where: { id: num(req.params.id) } })
  // NO AUTH CHECK!
  const updated = await prisma.medicalIncident.update({ ... })
})
```

**Risk:** Any user (including unauthenticated) can modify medical incident records.

**Remediation:** Add `if (!(await adminUser(req)) && !(await wardenUser(req))) return fail(res, 'Unauthorized', 401)`

---

### C3: Session Duration Mismatch (Frontend 24h vs JWT 2h)
**Location:** `frontend/src/context/auth.js:7` vs `backend/src/auth.js:21`
**Evidence:**
- Frontend: `SESSION_DURATION = 24 * 60 * 60 * 1000` (24 hours)
- Backend: `expiresIn: process.env.JWT_EXPIRES_IN || '2h'` (2 hours)

**Risk:** Frontend believes session valid for 24h; backend rejects token after 2h. User sees "valid" session but API calls fail with 401. May cause confusion, repeated logins.

**Remediation:** Align durations. Recommended: JWT 24h + frontend 24h, OR JWT 2h + frontend 2h with proactive refresh.

---

### C4: Leave Decision Race Condition (Read Committed Isolation)
**Location:** `backend/src/routes/index.js:2129-2146`
**Evidence:**
```javascript
const updated = await withRetry(() =>
  prisma.$transaction(async (tx) => {  // NO isolationLevel specified!
    await tx.leave.update(...)
    const used = await tx.leave.count(...)
    await tx.student.updateMany(...)
  })
)
```
**Concurrency test** (`concurrency.test.js:381-430`) validates this exact race: "allows only one leave when two requests race at quota limit" — but uses **serializable** for creation, not decision.

**Risk:** Two wardens approve leaves simultaneously → both pass quota check → student exceeds leave quota.

**Remediation:** Add `{ isolationLevel: 'Serializable' }` to the transaction (like leave creation).

---

## High Findings

### H1: No Password Strength on Change Password
**Location:** `backend/src/routes/index.js:489-508` (`POST /auth/change-password`)
**Evidence:** Validates current password only; **no validation on new password** (no length, complexity requirements).

**Risk:** Users can change to weak passwords ("123456").

**Remediation:** Reuse student creation password validation logic.

---

### H2: Password Change Middleware Runs on Every Request
**Location:** `backend/src/routes/index.js:219-230` (`requirePasswordChange`)
**Evidence:** Called in `requestUser()` and `getUserOrFail()` — runs on **every authenticated request**.

**Risk:** Performance overhead (extra DB check on every request); blocks legitimate API calls if `mustChangePassword=true`.

**Remediation:** Move to route-level middleware only on protected routes; or cache `mustChangePassword` in JWT payload.

---

### H3: No Rate Limiting Per User (Only Per IP)
**Location:** `backend/src/app.js:77-89`
**Evidence:** `express-rate-limit` uses IP only. Authenticated users can bypass by rotating IPs or sharing IP (NAT).

**Risk:** Credential stuffing, API abuse from authenticated users.

**Remediation:** Add user-scoped rate limiter (key by user ID from JWT) for sensitive endpoints.

---

### H4: No Request Validation Library
**Location:** Throughout `routes/index.js`
**Evidence:** Inline validation with manual `if` checks — inconsistent, error-prone.

**Risk:** Missing validation, inconsistent error messages, security bypasses.

**Remediation:** Adopt Zod/Yup schemas for all endpoints.

---

### H5: JWT Secret Fallback in Development
**Location:** `backend/src/auth.js:9`
**Evidence:**
```javascript
export const SECRET = configuredSecret || 'dev-secret'
```
**Risk:** If `NODE_ENV` not set to `production`, weak secret used. Dev secret may leak to prod if env misconfigured.

**Remediation:** Remove fallback; require `JWT_SECRET` always. Throw if missing regardless of env.

---

### H6: CORS Allows Credentials Without Origin Validation in Dev
**Location:** `backend/src/app.js:92-126`
**Evidence:** Dev mode allows `localhost:5173` + `CORS_ORIGIN` env, but no strict validation of request origin.

**Risk:** CSRF via wildcard in dev (mitigated by same-origin policy, but still).

**Remediation:** Explicit origin list even in dev; no wildcard.

---

## Medium Findings

| ID | Issue | Location | Risk |
|----|-------|----------|------|
| M1 | String dates (not DateTime) | Prisma schema | Timezone bugs, no range queries |
| M2 | Denormalized fields (roomno, seater on Student) | Student, Allocation | Sync bugs, data inconsistency |
| M3 | No FK on Student.roomId | Prisma schema | Orphaned roomId possible |
| M4 | JSON arrays without schema (hostelPrefs, history) | Allocation, Leave, Committee | Invalid data, no referential integrity |
| M5 | No security headers CSP | `helmet()` default only | XSS risk if XSS exists |
| M6 | No request timeout | `apiFetch` + Express | Hanging requests |
| M7 | Audit log IP/User-Agent truncation | `auditMeta`:255 char limit | Forensics incomplete |
| M8 | Notification polling only (no push) | Frontend + Backend | 30s latency, resource waste |
| M9 | Error messages leak stack in dev | `app.js:179` | Info disclosure |
| M10 | No API versioning | All routes | Breaking changes risk |

---

## Low Findings

| ID | Issue | Location |
|----|-------|----------|
| L1 | Commented dead code (55 lines) | `app.js:1-55` |
| L2 | `console.error` in production error handler | `app.js:180` |
| L3 | No structured logging (JSON only to stdout) | `logger.js` |
| L4 | No request ID correlation | All routes |
| L5 | `setTimeout` in shutdown never cleared | `index.js:22` |

---

## Informational

| ID | Recommendation |
|----|----------------|
| I1 | Add OpenAPI/Swagger spec for API documentation |
| I2 | Implement WebSocket/SSE for real-time notifications |
| I3 | Add database connection pooling monitoring |

---

## Dependency Vulnerabilities (Not Scanned — Not Verified)

Run: `npm audit` in both `backend/` and `frontend/`.

**Known concerns:**
- `jsonwebtoken@9.0.2` — check for alg confusion
- `bcryptjs@3.0.2` — native binding risks
- `express@4.21.2` — ensure no prototype pollution

---

## Production Readiness Checklist

| Item | Status | Notes |
|------|--------|-------|
| Auth on all endpoints | ❌ | 12+ public endpoints |
| JWT secret rotation | ❌ | Single secret, no rotation |
| Rate limiting per user | ❌ | IP only |
| Request validation | ❌ | Inline only |
| API versioning | ❌ | No version prefix |
| Health/readiness probes | ✅ | `/health`, `/ready` |
| Graceful shutdown | ✅ | SIGTERM/SIGINT handled |
| Structured logging | ✅ | JSON, but stdout only |
| Audit logging | ✅ | Comprehensive |
| Database backups | ? | Prisma Postgres managed |
| SSL/TLS termination | ? | Render/Vercel handle |
| CSP headers | ❌ | Helmet default only |
| CORS strict | ⚠️ | Dev allows localhost |
| Security headers | ✅ | Helmet enabled |
| Dependency scanning | ❌ | Not in CI |
| Secret scanning | ❌ | Not in CI |

---

## Recommended Immediate Actions (Before Prod)

1. **P0:** Add auth guards to all 12+ public endpoints
2. **P0:** Fix `PUT /medical/incidents/:id` auth
3. **P0:** Align JWT/frontend session duration
4. **P0:** Add Serializable isolation to leave decision
5. **P1:** Add password validation to change-password
6. **P1:** Move password-change check to route middleware
7. **P1:** Add user-scoped rate limiting
8. **P1:** Adopt Zod for request validation
8. **P1:** Remove `dev-secret` fallback
9. **P2:** Migrate string dates to DateTime
10. **P2:** Add API versioning (`/api/v1/`)
11. **P2:** Configure CSP headers
12. **P3:** Add request timeout (client + server)
13. **P3:** Remove dead code from `app.js`