# Testing Strategy

**Generated:** 2026-11-20
**Scope:** Unit, Integration, E2E, Security, Performance, Accessibility

---

## Current Test State

| Metric | Current | Target |
|--------|---------|--------|
| Unit Tests (Vitest) | 53 passing | >200 |
| Coverage | Not configured | >80% |
| E2E Tests | None | 15+ critical flows |
| Integration Tests | Backend: 40+ scenarios | All endpoints |
| Security Tests | None | CI integrated |
| Accessibility | None | WCAG 2.1 AA |
| Visual Regression | None | Baseline established |

---

## Test Pyramid

```
                    ┌─────────────┐
                    │   E2E       │  ← 15 critical flows (Playwright)
                    │   (10%)     │
               ┌────┴──────┬────┐  │
               │Integration │    │  │
               │  (30%)    │    │  │
         ┌─────┴────┐  ┌───┴──┐  │
         │  Unit    │  │      │  │
         │ (60%)    │  │      │  │
         └──────────┘  └──────┘  │
```

---

## Unit Testing (Vitest + React Testing Library)

### Current Coverage Areas
- `useResource` hook
- `useTableFilter` hook
- `AuthContext`
- `NotificationsContext`
- `ProtectedRoute`
- `StudentLeave` form
- `AllocationApply` form
- `WardenDashboard`
- `WardenLeaves`
- `AdminWardens`

### Required New Unit Tests

| Component | Test Cases | Priority |
|-----------|------------|----------|
| `WardenAttendance` | Load register, edit status, save payload, error handling | P0 |
| `CaretakerDashboard` | Hostel scoping, stats calculation | P0 |
| `NotificationsList` | Single fetch, mark read, mark all read | P0 |
| `WardenNotices` (new) | Hostel filter, CRUD | P1 |
| `WardenMess` (new) | Hostel filter, tabs | P1 |
| `StudentLeave` | LEAVE date validation, OUTPASS validation | P1 |
| `Settings` | Password change form, validation | P1 |
| `Navbar` | Profile navigation per role, notifications dropdown | P1 |
| `EntityModal` | initialValues update, form reset, submit | P2 |
| `DataTable` | scroll prop, pagination, sorting | P2 |
| `AuthContext` | Session expiry, auto-logout, refresh | P1 |
| `api/client` | Timeout, error handling, auth headers | P1 |

### Test Patterns

```javascript
// WardenAttendance example
describe('WardenAttendance', () => {
  it('loads attendance register for date and block', async () => {
    const { result } = renderHook(() => useResource('/warden/attendance/register?date=2026-01-15&blockId=1'))
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.data).toHaveLength(>0)
  })

  it('updates local status and saves to backend', async () => {
    // Mock PUT response
    // Simulate radio button change
    // Click save
    // Verify apiFetch called with correct payload
  })
})

// EntityModal example
describe('EntityModal', () => {
  it('resets form when initialValues changes', async () => {
    const { rerender } = render(<EntityModal open initialValues={{ name: 'A' }} fields={[]} />)
    // Change input
    rerender(<EntityModal open initialValues={{ name: 'B' }} fields={[]} />)
    expect(screen.getByDisplayValue('B')).toBeInTheDocument()
  })
})
```

---

## Integration Testing (Backend - Vitest + Real DB)

### Current: 40+ scenarios in `backend/tests/api.test.js`

### Required New Integration Tests

| Endpoint | Test Cases | Priority |
|----------|------------|----------|
| `/warden/attendance/register` GET | Returns records for date/block; scoped to warden hostel | P0 |
| `/warden/attendance/register` PUT | Upserts records; validates warden access | P0 |
| `/rooms` GET | Caretaker role allowed; filtered by hostelId | P0 |
| `/notifications` GET | Single response; audience filtering | P0 |
| `/notices` GET (warden) | Filtered by hostel | P1 |
| `/mess-menu` GET (warden) | Filtered by hostel | P1 |
| `/leaves` POST | LEAVE date validation (to >= from) | P1 |
| `/auth/change-password` | Validates current password; enforces complexity | P1 |
| `/complaints` GET (warden) | Scoped to hostel students | P1 |
| Public endpoints | All return 401 without auth | P0 |

### Test Database Strategy
- Use `backend/tests/concurrency.test.js` pattern
- Separate test database per test file
- Cleanup with `prisma.$transaction` rollback
- Seed minimal data per test

---

## E2E Testing (Playwright)

### Critical Flows (15 Scenarios)

| Flow | Steps | Roles Tested |
|------|-------|--------------|
| **E2E-01: Admin Login & Dashboard** | Login → Dashboard loads stats → Navigate all admin pages | admin |
| **E2E-02: Warden Attendance** | Login warden → Attendance → Select date/block → Edit statuses → Save → Verify persisted | warden |
| **E2E-03: Warden Notices** | Login warden → Notices → Create notice → Verify only hostel sees it | warden, student |
| **E2E-04: Warden Mess** | Login warden → Mess → View menu/feedback/complaints → Verify hostel scope | warden |
| **E2E-05: Student Leave** | Login student → Leave → Submit LEAVE (valid dates) → Submit OUTPASS (valid times) → Verify quota | student |
| **E2E-06: Student Leave Validation** | Submit LEAVE with to < from → Reject; OUTPASS with invalid times → Reject | student |
| **E2E-07: Password Change** | Login → Settings → Security → Change password → Login with new password | all roles |
| **E2E-08: Caretaker Dashboard** | Login caretaker → Dashboard → Verify rooms for assigned hostel only | caretaker |
| **E2E-09: Notifications** | Login → Navbar dropdown → Mark read → Mark all read → Verify count | all roles |
| **E2E-10: Allocation Workflow** | Admin creates student → Student applies → Warden approves → Allocates room → Check-in | admin, warden, student |
| **E2E-11: Complaint Flow** | Student submits complaint → Warden views → Takes action → Student sees update | student, warden |
| **E2E-12: Entry/Exit** | Security records punch → Student sees log → Warden sees scoped log | security, student, warden |
| **E2E-13: Session Expiry** | Login → Wait for JWT expiry (or mock time) → Auto-logout → Redirect to login | all roles |
| **E2E-14: Role-Based Navigation** | Login each role → Verify correct sidebar items → Verify no unauthorized access | all 10 roles |
| **E2E-15: Responsive Layout** | Mobile/tablet/desktop → Verify sidebar collapse, table scroll, forms | all roles |

### Playwright Configuration

```typescript
// playwright.config.ts
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  retries: 2,
  workers: 2,
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['iPhone 12'] } },
  ],
  webServer: {
    command: 'npm run dev',
    port: 5173,
    reuseExistingServer: !process.env.CI,
  },
})
```

---

## Security Testing

### Automated (CI)
- `npm audit` on every PR (frontend + backend)
- `gitleaks` / `trufflehog` for secret scanning
- `snyk` or `github codeql` for SAST
- Dependency review action

### Manual (Per Release)
- OWASP ZAP scan on staging
- JWT token validation tests
- CORS misconfiguration tests
- Rate limiting verification
- CSP header verification
- SQL injection tests (Prisma parameterized queries)
- XSS tests (React auto-escapes, but check dangerouslySetInnerHTML)

### Security Test Cases

| Test | Expected |
|------|----------|
| Access `/api/hostels` without token | 401 |
| Access `/api/warden/attendance/register` as student | 403 |
| Submit leave with SQL injection in reason | Sanitized/rejected |
| Change password with weak password | 400 |
| Rapid login attempts (20 in 1min) | Rate limited |
| CORS from unauthorized origin | 403 |
| CSP blocks inline scripts | Report-only → enforce |

---

## Performance Testing (k6)

### Scenarios

| Scenario | Virtual Users | Duration | Thresholds |
|----------|---------------|----------|------------|
| **Smoke** | 5 | 30s | p95 < 500ms |
| **Load** | 50 | 5m | p95 < 1s, error rate < 1% |
| **Stress** | 200 | 10m | p95 < 3s, error rate < 5% |
| **Spike** | 500 | 2m | p95 < 5s, no crashes |
| **Soak** | 100 | 1h | Memory stable, no leaks |

### Endpoints to Test
- `POST /api/auth/login`
- `GET /api/warden/attendance/register`
- `PUT /api/warden/attendance/register`
- `GET /api/leaves`
- `POST /api/leaves`
- `GET /api/complaints`
- `GET /api/notifications`
- `GET /api/students` (paginated)

### k6 Script Template

```javascript
import http from 'k6/http'
import { check, sleep } from 'k6'

export const options = {
  stages: [
    { duration: '30s', target: 50 },
    { duration: '5m', target: 50 },
    { duration: '30s', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<1000'],
    http_req_failed: ['rate<0.01'],
  },
}

export default function () {
  const loginRes = http.post(`${BASE_URL}/api/auth/login`, JSON.stringify({
    usernameOrEmail: 'warden',
    password: 'warden123',
  }), { headers: { 'Content-Type': 'application/json' } })

  const token = loginRes.json('token')
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }

  http.get(`${BASE_URL}/api/warden/attendance/register?date=2026-01-15`, { headers })
  sleep(1)
}
```

---

## Accessibility Testing (axe-core)

### Integration
```javascript
// vitest.setup.ts
import { injectAxe, checkA11y } from 'axe-playwright'

// In component tests
it('has no accessibility violations', async () => {
  const { container } = render(<WardenAttendance />)
  await checkA11y(container)
})
```

### WCAG 2.1 AA Checklist

| Criterion | Test Method |
|-----------|-------------|
| 1.1.1 Non-text Content | All images have alt; icons have aria-label |
| 1.3.1 Info and Relationships | Semantic HTML; form labels; table headers |
| 1.4.3 Contrast (Minimum) | Color contrast ≥ 4.5:1 (Ant Design tokens) |
| 1.4.4 Resize Text | Zoom to 200% — no loss of content/function |
| 2.1.1 Keyboard | All interactive elements reachable/operable |
| 2.4.3 Focus Order | Logical tab order; visible focus indicators |
| 2.4.6 Headings and Labels | Descriptive headings; form labels |
| 3.2.1 On Focus | No unexpected context changes on focus |
| 4.1.2 Name, Role, Value | ARIA roles; form control states |

---

## Visual Regression (Chromatic)

### Setup
```bash
npx chromatic --project-token=<token> --build-script-name=build
```

### Stories to Capture
- All page components (30+)
- All modal states (open, loading, error)
- All table states (empty, loading, data, pagination)
- All form states (pristine, dirty, validating, error, success)
- Dark/light theme variants
- Responsive breakpoints (mobile, tablet, desktop)

### Baseline
- Capture on `main` branch after Phase 1 complete
- Review on every PR
- Auto-approve on `main` merges

---

## Test Data Management

### Frontend (MSW - Mock Service Worker)
```javascript
// mocks/handlers.js
export const handlers = [
  http.get('/api/warden/attendance/register', () => {
    return HttpResponse.json({ records: [...], date: '2026-01-15' })
  }),
  http.put('/api/warden/attendance/register', async ({ request }) => {
    const body = await request.json()
    return HttpResponse.json({ ok: true })
  }),
]
```

### Backend (Test Database)
- Separate PostgreSQL instance for CI
- `prisma migrate deploy` before tests
- Seed minimal data per test file
- Cleanup with transactions

---

## CI/CD Pipeline

```yaml
# .github/workflows/ci.yml
jobs:
  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
      - run: npm ci
      - run: npm run lint

  unit-test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
      - run: npm ci
      - run: npm run test -- --coverage

  backend-test:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:17
        env:
          POSTGRES_PASSWORD: test
        ports: [5432:5432]
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
      - run: cd backend && npm ci
      - run: cd backend && npm run test

  e2e-test:
    runs-on: ubuntu-latest
    needs: [lint, unit-test, backend-test]
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
      - run: npm ci && cd frontend && npm ci
      - run: npx playwright install --with-deps
      - run: npm run test:e2e

  security:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm audit --audit-level=high
      - uses: gitleaks/gitleaks-action@v2
      - uses: github/codeql-action/init@v2
      - uses: github/codeql-action/analyze@v2

  deploy-staging:
    needs: [e2e-test, security]
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: ./deploy-staging.sh
```

---

## Test Metrics Dashboard

| Metric | Target | Current | Frequency |
|--------|--------|---------|-----------|
| Unit test coverage | >80% | Unknown | Every PR |
| Integration test coverage | >90% endpoints | 40+ scenarios | Every PR |
| E2E pass rate | 100% | 0% | Every PR |
| Security scan | 0 high/critical | Not run | Every PR |
| Accessibility violations | 0 | Not tested | Every PR |
| Visual regression | 0 unintended changes | Not tested | Every PR |
| Performance p95 | <1s | Unknown | Weekly |
| Build time | <3 min | ~2 min | Every PR |
| Deploy time | <10 min | Unknown | Every deploy |

---

## Test Execution Commands

```bash
# Frontend
cd frontend
npm run test              # Unit tests (watch)
npm run test -- --coverage # Coverage
npm run test:e2e          # E2E tests

# Backend
cd backend
npm run test              # Integration tests
npm run test:watch        # Watch mode

# Security
npm audit                 # Both directories
npx gitleaks detect       # Root

# Performance
cd frontend && npx k6 run ../k6/load-test.js
```