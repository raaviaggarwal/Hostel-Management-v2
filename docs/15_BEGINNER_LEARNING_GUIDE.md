# Beginner Learning Guide

This guide explains the main concepts used in this project for someone with basic programming knowledge.

---

## Table of Contents

1. [REST APIs](#1-rest-apis)
2. [HTTP](#2-http)
3. [JSON](#3-json)
4. [SQL & PostgreSQL](#4-sql--postgresql)
5. [Prisma ORM](#5-prisma-orm)
6. [Authentication (JWT)](#6-authentication-jwt)
7. [Role-Based Access Control (RBAC)](#7-role-based-access-control-rbac)
8. [Async JavaScript & Promises](#8-async-javascript--promises)
9. [React Fundamentals](#9-react-fundamentals)
10. [State Management (Context + Hooks)](#10-state-management-context--hooks)
11. [Client-Side Routing](#11-client-side-routing)
12. [Database Transactions](#12-database-transactions)
13. [Race Conditions & Concurrency](#13-race-conditions--concurrency)
14. [Environment Variables](#14-environment-variables)
15. [Docker & Docker Compose](#15-docker--docker-compose)
16. [CI/CD with GitHub Actions](#16-cicd-with-github-actions)
17. [Testing](#17-testing)
18. [Deployment](#18-deployment)

---

## 1. REST APIs

### What is it?
**REST** (Representational State Transfer) is an architectural style for building web APIs. It uses HTTP methods to perform operations on resources.

### Key Concepts
| Method | Purpose | Example |
|--------|---------|---------|
| GET | Read resource | `GET /api/students` |
| POST | Create resource | `POST /api/students` |
| PUT | Replace resource | `PUT /api/students/1` |
| PATCH | Partial update | `PATCH /api/students/1` |
| DELETE | Remove resource | `DELETE /api/students/1` |

### In This Project
- All endpoints under `/api/`
- JSON request/response bodies
- Standard HTTP status codes (200, 201, 400, 401, 403, 404, 500)

### Example
```javascript
// Create student
fetch('/api/students', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer <token>' },
  body: JSON.stringify({ regNo: 'NEW001', name: 'John', ... })
})
```

---

## 2. HTTP

### What is it?
**HTTP** (Hypertext Transfer Protocol) is the foundation of web communication — client sends request, server sends response.

### Request Components
```
POST /api/students HTTP/1.1
Host: localhost:5000
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json

{"regNo":"NEW001","name":"John"}
```

### Response Components
```
HTTP/1.1 201 Created
Content-Type: application/json

{"id":101,"regNo":"NEW001","name":"John",...}
```

### Status Codes
| Code | Meaning |
|------|---------|
| 200 | OK |
| 201 | Created |
| 400 | Bad Request (validation error) |
| 401 | Unauthorized (no/invalid token) |
| 403 | Forbidden (authenticated but not allowed) |
| 404 | Not Found |
| 409 | Conflict (duplicate, capacity) |
| 500 | Server Error |

---

## 3. JSON

### What is it?
**JSON** (JavaScript Object Notation) — lightweight data interchange format.

### Structure
```json
{
  "string": "value",
  "number": 42,
  "boolean": true,
  "null": null,
  "array": [1, 2, 3],
  "object": { "nested": "value" }
}
```

### In This Project
- All API requests/responses use JSON
- Frontend: `JSON.stringify()` to send, `response.json()` to parse
- Backend: `express.json()` middleware parses automatically

---

## 4. SQL & PostgreSQL

### What is it?
**SQL** (Structured Query Language) — language for relational databases.
**PostgreSQL** — advanced open-source relational database.

### Key Concepts
| Concept | Description |
|---------|-------------|
| Table | Collection of rows (like spreadsheet) |
| Column | Field with type (integer, text, boolean) |
| Row | Single record |
| Primary Key | Unique identifier (usually `id SERIAL`) |
| Foreign Key | References another table's PK |
| Index | Speeds up queries |
| Constraint | Rules (UNIQUE, NOT NULL, CHECK) |

### Example Query
```sql
-- Find students in hostel 1
SELECT * FROM "Student" WHERE "hostelId" = 1;

-- Join student with room
SELECT s.name, r."roomNo"
FROM "Student" s
JOIN "Room" r ON s."roomId" = r.id
WHERE s."hostelId" = 1;
```

---

## 5. Prisma ORM

### What is it?
**Prisma** — Next-generation ORM (Object-Relational Mapping) for TypeScript/JavaScript.

### Key Files
| File | Purpose |
|------|---------|
| `prisma/schema.prisma` | Database schema definition |
| `prisma/migrations/*.sql` | Migration history |
| `prisma/seed.js` | Deterministic seed data |

### Schema Example
```prisma
model Student {
  id        Int      @id @default(autoincrement())
  regNo     String   @unique
  name      String
  gender    String
  year      Int
  roomId    Int?     // Nullable FK
  room      Room?    @relation(fields: [roomId], references: [id])
}
```

### Usage in Code
```javascript
import { PrismaClient } from '@prisma/client'
const prisma = new PrismaClient()

// Create
const student = await prisma.student.create({
  data: { regNo: 'NEW001', name: 'John', gender: 'male', year: 1, ... }
})

// Read with relation
const student = await prisma.student.findUnique({
  where: { regNo: 'NEW001' },
  include: { room: true }
})

// Update
await prisma.student.update({
  where: { id: 101 },
  data: { roomId: 5 }
})

// Transaction
await prisma.$transaction(async (tx) => {
  await tx.student.update(...)
  await tx.room.update(...)
})
```

---

## 6. Authentication (JWT)

### What is it?
**JWT** (JSON Web Token) — compact, URL-safe token for transmitting claims between parties.

### Structure (3 parts, base64url encoded)
```
xxxxx.yyyyy.zzzzz
Header.Payload.Signature
```

### Payload Example
```json
{
  "sub": 101,           // User ID
  "role": "student",    // Role
  "ver": 0,             // Token version (for invalidation)
  "iat": 1700000000,    // Issued at
  "exp": 1700072000,    // Expires at (2 hours)
  "iss": "hostel-management",
  "aud": "hostel-management-web",
  "jti": "uuid-v4"      // Unique token ID
}
```

### In This Project
- **Backend** (`src/auth.js`): `signToken(user)`, `verifyToken(token)`
- **Frontend**: Stored in `localStorage` (token, expiry, user)
- **Authorization header**: `Authorization: Bearer <token>`
- **Invalidation**: `tokenVersion` in DB incremented on logout/password change

### Flow
```
1. User logs in → POST /auth/login
2. Backend verifies credentials → signToken(user) → returns { token, user }
3. Frontend stores token + user in localStorage
4. Subsequent requests: Authorization: Bearer <token>
5. Backend verifies token, checks tokenVersion matches DB
6. On logout: tokenVersion++ → all old tokens invalid
```

---

## 7. Role-Based Access Control (RBAC)

### What is it?
**RBAC** — restricting system access based on user roles.

### Roles in This Project
| Role | Description | Portal |
|------|-------------|--------|
| admin | Full system access | /admin |
| warden | Hostel supervisor (one hostel) | /warden |
| chief_warden | All hostels | /warden |
| student | Self-service | /student |
| caretaker | Inventory/housekeeping | /caretaker |
| mess_manager | Food services | /mess |
| security | Gate entry/exit | /security |
| housekeeping | Cleaning tasks | /housekeeping |
| parent | Ward's info | /parent |

### Implementation
```javascript
// Backend guards (routes/index.js)
async function adminUser(req) { return (await getUser(req))?.role === 'admin' ? user : null }
async function wardenUser(req) { return WARDEN_ROLES.includes((await getUser(req))?.role) ? user : null }

// Hostel scoping for wardens
async function requestStudentIds(user) {
  if (user.role === 'admin' || (user.role === 'chief_warden' && !user.hostelId)) return null
  if (!user.hostelId) return []
  return prisma.student.findMany({ where: { hostelId: user.hostelId }, select: { id: true } })
}
```

### Frontend Protection
```jsx
// routes/ProtectedRoute.jsx
export default function ProtectedRoute({ roles }) {
  const { isAuthenticated, user } = useAuth()
  if (!isAuthenticated || !user) return <Navigate to="/login" />
  if (roles && !roles.includes(user.role)) return <Navigate to={HOME_FOR_ROLE[user.role]} />
  return <Outlet />
}
```

---

## 8. Async JavaScript & Promises

### What is it?
JavaScript is single-threaded. **Async/await** makes asynchronous code look synchronous.

### Key Patterns
```javascript
// Promise-based
fetch('/api/data')
  .then(res => res.json())
  .then(data => console.log(data))
  .catch(err => console.error(err))

// Async/await (cleaner)
async function loadData() {
  try {
    const res = await fetch('/api/data')
    const data = await res.json()
    return data
  } catch (err) {
    console.error(err)
  }
}

// Parallel execution
const [users, rooms] = await Promise.all([
  fetch('/api/users'),
  fetch('/api/rooms')
])

// Sequential (dependent)
const user = await fetch('/api/user/1')
const profile = await fetch(`/api/profile/${user.id}`)
```

### In This Project
- Backend: All route handlers are `async` (wrapped with `wrap` for error handling)
- Frontend: `useResource` hook uses `fetch` with async/await
- Database: Prisma returns Promises

---

## 9. React Fundamentals

### Components
```jsx
// Functional component with hooks
function StudentDashboard() {
  const { data, loading, error } = useResource('/student/dashboard')
  
  if (loading) return <Skeleton />
  if (error) return <Alert message={error.message} />
  
  return (
    <Card title="My Stats">
      <Statistic value={data.stats.complaintsOpen} />
    </Card>
  )
}
```

### Hooks Used
| Hook | Purpose |
|------|---------|
| `useState` | Local component state |
| `useEffect` | Side effects (fetch, subscriptions) |
| `useCallback` | Memoize functions |
| `useMemo` | Memoize computed values |
| `useContext` | Consume Context |
| `useRef` | Mutable ref (doesn't trigger re-render) |

### JSX
- HTML-like syntax in JavaScript
- `{expression}` for dynamic values
- `className` not `class`
- Self-closing tags: `<Input />`

---

## 10. State Management (Context + Hooks)

### Why Not Redux?
This project uses **React Context** + custom hooks — simpler for this scale.

### Three Contexts
```jsx
// main.jsx
<ThemeProvider>
  <AuthProvider>
    <NotificationsProvider>
      <App />
    </NotificationsProvider>
  </AuthProvider>
</ThemeProvider>
```

### AuthContext
```jsx
// Provides: token, user, isAuthenticated, login, logout, sidebarOpen
const { user, login, logout } = useAuth()
```

### NotificationsContext
```jsx
// Provides: items, unreadCount, refresh, markRead, markAllRead
const { items, unreadCount } = useNotifications()
```

### Custom Hook: useResource
```jsx
// Generic data fetching with polling, dedup, error handling
const { data, loading, error, reload } = useResource('/api/endpoint', {
  refreshIntervalMs: 30000,
  refreshOnFocus: true
})
```

---

## 11. Client-Side Routing

### React Router v6
```jsx
// App.jsx
<Routes>
  <Route path="/login" element={<Login />} />
  <Route path="/admin" element={<ProtectedRoute roles={['admin']} />}>
    <Route element={<AdminLayout />}>
      <Route path="dashboard" element={<Dashboard />} />
      <Route path="students" element={<Students />} />
    </Route>
  </Route>
</Routes>
```

### Key Concepts
| Concept | Description |
|---------|-------------|
| `<Routes>` | Container for all routes |
| `<Route path>` | Matches URL path |
| `<Outlet />` | Renders child routes (in layouts) |
| `<Navigate to>` | Programmatic redirect |
| `useNavigate()` | Hook for navigation |
| `useParams()` | Access URL parameters (`/rooms/:id`) |

### Lazy Loading
```jsx
const Dashboard = lazy(() => import('./pages/admin/Dashboard'))
// Wrapped in <Suspense> in layout
```

---

## 12. Database Transactions

### What is it?
A **transaction** groups multiple operations — all succeed or all fail (atomicity).

### In Prisma
```javascript
await prisma.$transaction(async (tx) => {
  // All operations use `tx` instead of `prisma`
  await tx.student.update({ where: { id: 1 }, data: { roomId: 5 } })
  await tx.room.update({ where: { id: 5 }, data: { status: 'partially_occupied' } })
  // If any throws, ALL rolled back
})
```

### Isolation Levels
| Level | Dirty Read | Non-Repeatable Read | Phantom Read |
|-------|------------|---------------------|--------------|
| Read Uncommitted | Yes | Yes | Yes |
| Read Committed | No | Yes | Yes |
| Repeatable Read | No | No | Yes |
| **Serializable** | No | No | No |

### In This Project
```javascript
// Room allocation uses Serializable + FOR UPDATE
await prisma.$transaction(async (tx) => {
  const lockedRoom = await tx.$queryRaw`SELECT * FROM "Room" WHERE id = ${roomId} FOR UPDATE`
  // ... capacity checks, updates
}, { isolationLevel: 'Serializable' })
```

---

## 13. Race Conditions & Concurrency

### What is it?
Multiple requests modifying same data simultaneously → inconsistent state.

### Example: Last Bed Race
```
Request A          Request B
  │                  │
  ├─ Check capacity │
  │    (1/1 free)   │
  │                  ├─ Check capacity
  │                  │    (1/1 free)
  ├─ Allocate       │
  │                  ├─ Allocate  ← OVERBOOKED!
```

### Solutions in This Project
1. **Serializable isolation** — database handles conflicts
2. **Row locking** — `SELECT ... FOR UPDATE` locks row until transaction ends
3. **Retry logic** — `withRetry` catches serialization errors (P2033/P2034) and retries
4. **Sorted lock acquisition** — always lock rooms in ID order to prevent deadlocks

```javascript
// Deadlock prevention: sort by ID
const roomIds = [...new Set([sourceId, destId])].sort((a,b) => a-b)
for (const roomId of roomIds) {
  const locked = await tx.$queryRaw`SELECT * FROM "Room" WHERE id = ${roomId} FOR UPDATE`
}
```

---

## 14. Environment Variables

### What are they?
Configuration values that change between environments (dev, test, prod) — **never commit secrets**.

### Backend (`.env`)
```env
DATABASE_URL="postgresql://user:pass@host:5432/db?pgbouncer=true"
DIRECT_URL="postgresql://user:pass@host:5432/db"
JWT_SECRET="super-secret-random-string"
PORT=5000
NODE_ENV=development
CORS_ORIGIN="http://localhost:5173"
```

### Frontend (`.env`)
```env
VITE_API_URL=http://localhost:5000/api
```

### In Code
```javascript
// Backend (Node.js)
const port = process.env.PORT || 5000
const secret = process.env.JWT_SECRET

// Frontend (Vite)
const apiBase = import.meta.env.VITE_API_URL || '/api'
```

### Security
- **Never commit `.env`** (in `.gitignore`)
- Use different values per environment
- Production: use secret manager (Render/Vercel env vars)

---

## 15. Docker & Docker Compose

### What is Docker?
Containerization platform — packages app + dependencies into portable images.

### docker-compose.yml
```yaml
services:
  db:
    image: postgres:17
    volumes:
      - ./database/data:/var/lib/postgresql/data
    ports:
      - "5432:5432"
    environment:
      POSTGRES_USER: root
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:-1234}
      POSTGRES_DB: hostel_management

  adminer:
    image: adminer
    ports:
      - "8080:8080"
```

### Commands
```bash
docker compose up -d      # Start in background
docker compose down       # Stop (keeps data)
docker compose down -v    # Stop + DELETE data
docker compose logs db    # View DB logs
docker compose ps         # List containers
```

---

## 16. CI/CD with GitHub Actions

### What is CI/CD?
**Continuous Integration** — auto-test on every push.
**Continuous Deployment** — auto-deploy on merge.

### `.github/workflows/ci.yml`
```yaml
jobs:
  client:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
      - run: npm ci
      - run: npm run lint
      - run: npm run test
      - run: npm run build

  server:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:17
    steps:
      - uses: actions/checkout@v4
      - run: npm ci
      - run: npx prisma validate
      - run: npx prisma generate
      - run: npx prisma migrate deploy
      - run: npm run test
```

### Key Points
- Separate jobs for frontend/backend
- PostgreSQL service for backend tests
- Node 24 (specified in setup-node)
- Caches `node_modules` via `package-lock.json`

---

## 17. Testing

### Types
| Type | Tool | Purpose |
|------|------|---------|
| Unit | Vitest | Test single functions |
| Integration | Vitest + Supertest | Test API endpoints with real DB |
| Component | Vitest + React Testing Library | Test React components |
| E2E | (Not configured) | Test full user flows |

### Running Tests
```bash
# Backend
cd backend && npm test

# Frontend
cd frontend && npm test
```

### Test Patterns
```javascript
// Backend integration test
it('creates student', async () => {
  const res = await post('/api/students', { regNo: 'NEW', ... }, auth('admin', adminId))
  expect(res.status).toBe(201)
  expect(res.body.student.regNo).toBe('NEW')
})

// Frontend component test
it('shows error on invalid login', async () => {
  render(<Login />)
  fireEvent.click(screen.getByText('Login'))
  await waitFor(() => expect(screen.getByText('Invalid credentials')).toBeInTheDocument())
})
```

---

## 18. Deployment

### Platforms
| Component | Platform | Why |
|-----------|----------|-----|
| Frontend | Vercel | Static hosting, global CDN, preview deployments |
| Backend | Render | Node.js service, managed PostgreSQL addon |
| Database | Prisma Postgres | Managed PostgreSQL, connection pooling, backups |

### Build Commands
```bash
# Backend (Render)
npm ci && npm run build
# → prisma generate && prisma migrate deploy && node --check src/index.js

# Frontend (Vercel)
npm run build
# → vite build → dist/
```

### Environment Promotion
| Env | Frontend | Backend | Database |
|-----|----------|---------|----------|
| Local | `npm run dev` (5173) | `npm run dev` (5000) | Docker PostgreSQL |
| CI | `npm test` + `npm run build` | `npm test` (pg service) | GitHub Actions pg |
| Prod | Vercel (static) | Render (Node) | Prisma Postgres |

---

## Glossary

| Term | Definition |
|------|------------|
| API | Application Programming Interface |
| ORM | Object-Relational Mapping |
| JWT | JSON Web Token |
| RBAC | Role-Based Access Control |
| SPA | Single Page Application |
| CSR | Client-Side Rendering |
| SSR | Server-Side Rendering |
| CDN | Content Delivery Network |
| CI/CD | Continuous Integration / Continuous Deployment |
| ORM | Object-Relational Mapping |
| FK | Foreign Key |
| PK | Primary Key |
| TZ | Timezone |
| ISO 8601 | Date/time format (e.g., 2026-12-01T10:30:00+05:30) |

---

## What to Learn Next

1. **TypeScript** — Add static types to catch bugs early
2. **React Query / TanStack Query** — Replace `useResource` for server state
3. **WebSockets / SSE** — Real-time notifications
4. **Docker** — Containerize backend for consistent deployments
5. **Observability** — Add logging (Pino), metrics (Prometheus), tracing (OpenTelemetry)
6. **Security** — CSP headers, rate limiting per user, dependency scanning
7. **Database** — Migrate to DateTime, add indexes, connection pooling
8. **Testing** — E2E tests (Playwright), coverage reports