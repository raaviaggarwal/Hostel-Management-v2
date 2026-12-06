# Testing & Quality Review

## Test Organization

### Backend Tests (`backend/tests/`) — Vitest + Supertest

| Test File | Lines | Type | Coverage |
|-----------|-------|------|----------|
| `api.test.js` | 1239 | Integration (real DB) | 40+ scenarios: auth, dashboards, hostels/rooms, students, warden scope, allocation workflow, leaves/outpass, entry/exit, notifications, notices, maintenance (removed), complaints, inventory, housekeeping, mess, wifi, medical, portals, committee, audit, parent, reports, hardening |
| `security.test.js` | 349 | Integration | Warden creation (temp password), password change enforcement, student password validation, password change flow |
| `concurrency.test.js` | 515 | Integration (race) | Last-bed race, transfer to full room, cancellation consistency, concurrent attendance, leave quota race, authorization matrix |
| `room-security.test.js` | 128 | Unit (mocked Prisma) | Room access control, status validation, warden block mismatch |
| `room-assignment.test.js` | 94 | Unit (mocked tx) | Full room rejection, active-allocation guard |
| `seed-safety.test.js` | 67 | Unit (mocked) | DB name check, production refusal |
| `notifications.test.js` | 104 | Unit (mocked) | Notification scoping per role, 401 for invalid tokens |
| `admin-creation.test.js` | — | Integration | Admin creation |
| `cors.test.js` | — | Integration | CORS headers |
| `health.test.js` | — | Integration | /health, /ready |
| `student-create.test.js` | — | Integration | Student creation edge cases |
| `wardens-api.test.js` | — | Integration | Warden CRUD |

**Total: ~10 test files, 2500+ lines**

### Frontend Tests (`frontend/src/__tests__/`) — Vitest + React Testing Library + JSDOM

| Test File | Coverage |
|-----------|----------|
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
| `setup.js` | Test setup (jest-dom, cleanup) |

**Total: 11 test files**

---

## Test Infrastructure

### Backend Test Setup (`backend/vitest.config.js`)
```javascript
// Uses Vitest with Node environment
// Test DB: PostgreSQL service in CI, or local TEST_DATABASE_URL
// Each test file: beforeEach → seedDatabase(prisma) → full reseed
// afterAll → prisma.$disconnect()
```

### Frontend Test Setup (`frontend/vitest.config.js`)
```javascript
// JSDOM environment
// @testing-library/react + @testing-library/jest-dom
// Global setup: frontend/src/__tests__/setup.js
```

### CI Test Database (`.github/workflows/ci.yml`)
```yaml
services:
  postgres:
    image: postgres:17
    env:
      POSTGRES_USER: root
      POSTGRES_PASSWORD: 1234
      POSTGRES_DB: hostel_management_test
    ports: 5432:5432
env:
  DATABASE_URL: postgresql://root:1234@localhost:5432/hostel_management_test
  TEST_DATABASE_URL: postgresql://root:1234@localhost:5432/hostel_management_test
```

---

## Running Tests

### Backend
```bash
cd backend

# All tests
npm test
# or: npx vitest run

# Watch mode
npm run test:watch

# Single file
npx vitest run tests/api.test.js

# With coverage (if configured)
npx vitest run --coverage
```

### Frontend
```bash
cd frontend

# All tests
npm test
# or: npx vitest run

# Watch mode
npm run test:watch

# Single file
npx vitest run src/__tests__/auth.test.jsx
```

---

## Test Patterns

### Integration Test Pattern (Backend)
```javascript
import { describe, it, expect, beforeEach, afterAll } from 'vitest'
import request from 'supertest'
import jwt from 'jsonwebtoken'
import { prisma } from '../src/prisma.js'
import { seedDatabase } from '../prisma/seed.js'
import { createApp } from '../src/app.js'
import { SECRET, JWT_ISSUER, JWT_AUDIENCE } from '../src/auth.js'

const app = createApp()

const tokenFor = (role, id) => jwt.sign({ sub: id, role, ver: 0 }, SECRET, { expiresIn: '24h', issuer: JWT_ISSUER, audience: JWT_AUDIENCE })
const auth = (role, id) => ({ Authorization: `Bearer ${tokenFor(role, id)}` })

const get = async (url, headers) => { const res = await request(app).get(url).set(headers || {}); return res.body }
const post = async (url, body, headers) => { const res = await request(app).post(url).set('Content-Type', 'application/json').set(headers || {}).send(body || {}); return { status: res.status, body: res.body } }

beforeEach(async () => { await seedDatabase(prisma) })
afterAll(async () => { await prisma.$disconnect() })

describe('Feature', () => {
  it('does something', async () => {
    const admin = await prisma.user.findUnique({ where: { username: 'admin' } })
    const result = await get('/api/endpoint', auth('admin', admin.id))
    expect(result).toMatchObject({ ... })
  })
})
```

### Unit Test with Mocks (Backend)
```javascript
import { beforeEach, describe, expect, it, vi } from 'vitest'
import request from 'supertest'
import { signToken } from '../src/auth.js'

const { prismaMock } = vi.hoisted(() => ({
  prismaMock: {
    user: { findUnique: vi.fn() },
    room: { findUnique: vi.fn(), findMany: vi.fn(), update: vi.fn() },
    // ...
  }
}))

vi.mock('../src/prisma.js', () => ({ prisma: prismaMock }))
const { createApp } = await import('../src/app.js')
const app = createApp()

beforeEach(() => { vi.clearAllMocks(); prismaMock.user.findUnique.mockResolvedValue(admin) })

describe('Feature', () => {
  it('does something', async () => {
    const response = await request(app).get('/api/endpoint').set(auth(admin))
    expect(response.status).toBe(200)
    expect(prismaMock.room.findUnique).toHaveBeenCalledWith({ where: { id: 1 } })
  })
})
```

### Frontend Component Test
```javascript
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { BrowserRouter } from 'react-router-dom'
import { AuthProvider } from '../context/AuthContext'
import Login from '../pages/auth/Login'

// Mock API
vi.mock('../api/client', () => ({
  authApi: { login: vi.fn().mockResolvedValue({ token: 'test', user: { role: 'student' } }) }
}))

describe('Login', () => {
  it('shows error on invalid credentials', async () => {
    const { getByText } = render(
      <BrowserRouter>
        <AuthProvider>
          <Login />
        </AuthProvider>
      </BrowserRouter>
    )
    // ... test interactions
  })
})
```

---

## Test Coverage Analysis

### Covered (Confirmed by Tests)

| Area | Test Count | Notes |
|------|------------|-------|
| Auth (login/logout/me/change-password) | 8+ | Credentials, token invalidation, password change |
| Admin Dashboard | 3 | Hostels, occupancy, pipeline |
| Hostels/Rooms CRUD | 6+ | List, detail, create, update, delete |
| Student CRUD | 4+ | Create (admin/warden), validation, scoping |
| Warden Scoping | 10+ | Allocations, leaves, complaints, rooms, students |
| Allocation Workflow | 8+ | Apply, decision, allocate, checkin, transfer, cancel |
| Leave/Out-Pass | 10+ | Create, quota, decision, activate, complete, race |
| Entry/Exit | 8+ | Late/violation, leave linking, scoping |
| Notifications | 4+ | Scoping, read, 401 handling |
| Notices Audience | 1 | Girls/boys filtering |
| Complaints | 1 (comprehensive) | Create, action, history, scoping |
| Inventory | 2 | Admin CRUD, non-admin rejected |
| Housekeeping | 2 | Scoping, admin CRUD |
| Mess | 4 | Feedback, complaints, inspections, menu |
| WiFi | 2 | Admin update, filter by hostel |
| Medical | 3 | Dispensary, incidents |
| Portals | 5 | Security, Mess Manager, Housekeeping, Caretaker, Parent |
| Committee | 3 | Members, meetings |
| Audit Logs | 2 | Admin only, filtering |
| Parent Portal | 2 | Ward view, rejection |
| Admin Reports | 1 | Mess rating, complaints |
| Server Hardening | 4 | 500 JSON, 404 JSON, Helmet, SPA fallback |
| Concurrency | 7 | Race conditions, authorization matrix |
| Security | 10 | Warden creation, password enforcement, validation |

### Not Tested / Gaps

| Area | Gap |
|------|-----|
| Frontend integration (E2E) | No Cypress/Playwright |
| Visual regression | None |
| API contract testing | None |
| Performance/load testing | None |
| Accessibility (a11y) | None |
| Browser compatibility | None |
| Mobile responsiveness | Manual only |
| Error boundary rendering | Partial |
| Theme context | Not tested |
| useResource hook edge cases | Basic only |
| Admin Settings page | Not tested |
| Warden Attendance UI | Not tested |
| Student Profile page | Not tested |
| Mess/Inventory/Housekeeping UI | Minimal |
| Portal pages (caretaker, etc.) | Not tested |

---

## Quality Metrics

### Linting
- **Backend**: `npm run lint` → `node --check` on all source files (syntax only)
- **Frontend**: `npm run lint` → `oxlint` (fast Rust linter)

### Type Checking
- **No TypeScript** — JavaScript with JSDoc-ready but no static types
- **Recommendation**: Migrate to TypeScript for type safety

### Code Coverage
- **Not configured** — no coverage reports generated
- **Recommendation**: Add `@vitest/coverage-v8` and run `vitest run --coverage`

---

## Running Tests in CI

```bash
# Backend (requires test DB)
cd backend
TEST_DATABASE_URL="postgresql://root:1234@localhost:5432/hostel_management_test" npm test

# Frontend
cd frontend
npm test
```

---

## Test Quality Recommendations

| Priority | Recommendation |
|----------|----------------|
| P0 | Add API contract tests (OpenAPI spec + Dredd/Schemathesis) |
| P0 | Configure coverage reporting (`vitest --coverage`) |
| P1 | Add E2E tests for critical flows (Cypress/Playwright) |
| P1 | Add accessibility tests (axe-core) |
| P1 | Migrate to TypeScript for compile-time safety |
| P2 | Add visual regression (Chromatic/Percy) |
| P2 | Add performance benchmarks (k6/Artillery) |
| P2 | Test error boundary rendering |
| P3 | Test all portal pages |
| P3 | Add mutation testing (Stryker) |

---

## Test Results (Not Executed — Not Verified)

> **Note**: Tests were not executed in this analysis. The following is based on code inspection only.

| Suite | Expected Tests | Expected Pass |
|-------|----------------|---------------|
| backend/api.test.js | ~50 | ✅ |
| backend/security.test.js | ~12 | ✅ |
| backend/concurrency.test.js | ~15 | ✅ |
| backend/room-security.test.js | ~6 | ✅ |
| backend/room-assignment.test.js | ~2 | ✅ |
| backend/seed-safety.test.js | ~3 | ✅ |
| backend/notifications.test.js | ~5 | ✅ |
| frontend (11 files) | ~40 | ✅ |

**Total expected: ~130+ tests**

---

## Known Flaky Areas

| Test | Reason |
|------|--------|
| Concurrency tests | Timing-dependent, may fail under load |
| Dashboard refresh tests | Polling + focus events, async timing |
| Notification polling | Interval + focus, requestId race guards |
| Room allocation race | Serializable tx, but depends on DB scheduling |

---

## Test Data Management

- **Integration tests**: Full `seedDatabase()` in `beforeEach` → isolated per test file
- **Unit tests**: Mocked Prisma with `vi.mock('../src/prisma.js')`
- **Seed safety**: `seedDatabase()` refuses non-test DBs (checks `current_database()`)
- **Cleanup**: `afterAll` disconnects Prisma; integration tests re-seed so no manual cleanup needed