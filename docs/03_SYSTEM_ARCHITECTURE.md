# System Architecture

## High-Level Architecture

```mermaid
graph TB
    subgraph "Client Layer"
        UI[React 19 SPA<br/>Vite + Ant Design]
    end

    subgraph "API Gateway"
        LB[Reverse Proxy<br/>Vercel/Render]
    end

    subgraph "Application Layer"
        API[Express.js API<br/>Node.js 18+]
        AUTH[JWT Middleware<br/>Role Guards]
        RATE[Rate Limiter<br/>Helmet/CORS]
    end

    subgraph "Data Layer"
        PRISMA[Prisma Client 6.19]
        PG[(PostgreSQL 17<br/>Prisma Postgres)]
    end

    subgraph "Infrastructure"
        DOCKER[Docker Compose<br/>Local Dev]
        CI[GitHub Actions<br/>CI/CD]
        ADMINER[Adminer UI<br/>Port 8080]
    end

    UI -->|HTTPS/REST| LB
    LB --> API
    API --> AUTH
    API --> RATE
    API --> PRISMA
    PRISMA --> PG
    DOCKER --> PG
    CI --> PG
    ADMINER --> PG
```

---

## Frontend Architecture

### Technology Stack
- **React 19** with functional components + hooks
- **Vite 8** for dev server (HMR) and production build
- **React Router v6** for client-side routing
- **Ant Design v6** for component library
- **Recharts** for data visualization
- **Custom Context + Hooks** for state management

### Application Structure

```
src/
├── main.jsx                 # App bootstrap, providers
├── App.jsx                  # Route definitions, role layouts
├── index.css                # Global styles + Ant Design overrides
├── api/
│   └── client.js            # Fetch wrapper + API methods
├── components/              # 12 reusable UI components
├── context/
│   ├── auth.js              # AuthContext + constants
│   ├── AuthContext.jsx      # Token/user/session management
│   ├── theme.js             # Theme constants
│   ├── ThemeContext.jsx     # Dark/light mode
│   ├── notifications.js     # Notification constants
│   └── NotificationsContext.jsx # Polling notification center
├── hooks/
│   ├── useResource.js       # Data fetching + caching + polling
│   └── useTableFilter.js    # Client-side search/filter
├── layout/
│   ├── AdminLayout.jsx      # Sidebar + navbar for admin
│   ├── WardenLayout.jsx     # Sidebar + navbar for warden
│   ├── StudentLayout.jsx    # Sidebar + navbar for student
│   └── PortalLayout.jsx     # Generic portal layout
├── pages/                   # 30+ page components (lazy-loaded)
│   ├── admin/               # 17 pages
│   ├── warden/              # 7 pages
│   ├── student/             # 11 pages
│   └── ... (5 portal dirs)
├── routes/
│   ├── navigation.jsx       # Nav config + role mappings
│   ├── ProtectedRoute.jsx   # Role-based guard
│   ├── AdminRoutes.jsx      # Lazy admin routes
│   ├── WardenRoutes.jsx     # Lazy warden routes
│   └── StudentRoutes.jsx    # Lazy student routes
└── utils/
    ├── breadcrumb.js        # Path → breadcrumb items
    ├── format.js            # Date/number formatting
    └── roles.js             # Role color mapping
```

### Routing & Role-Based Access

```mermaid
graph TD
    ROOT[/] --> LOGIN[/login]
    ROOT --> HOME[HomeRedirect]

    HOME -->|admin| ADMIN[/admin/*]
    HOME -->|warden*| WARDEN[/warden/*]
    HOME -->|student| STUDENT[/student/*]
    HOME -->|caretaker| CARETAKER[/caretaker/*]
    HOME -->|mess_manager| MESS[/mess/*]
    HOME -->|security| SECURITY[/security/*]
    HOME -->|housekeeping| HK[/housekeeping/*]
    HOME -->|parent| PARENT[/parent/*]

    ADMIN --> AL[AdminLayout]
    AL --> AD[AdminRoutes - 17 lazy pages]

    WARDEN --> WL[WardenLayout]
    WL --> WD[WardenRoutes - 7 lazy pages]

    STUDENT --> SL[StudentLayout]
    SL --> SD[StudentRoutes - 11 lazy pages]

    PORTALS --> PL[PortalLayout]
    PL --> PR[PortalRoutes - 1-5 pages each]
```

**ProtectedRoute** (`routes/ProtectedRoute.jsx:5-16`):
- Checks `isAuthenticated` + `user` from AuthContext
- Redirects to `/login` if not authenticated
- Redirects to role's home if role not in allowed `roles` array
- Renders `<Outlet />` for nested routes

### State Management

| State | Mechanism | Scope |
|-------|-----------|-------|
| Auth (token, user, session) | React Context (AuthContext) | Global |
| Theme (dark/light) | React Context (ThemeContext) | Global |
| Notifications (list, unread count) | React Context (NotificationsContext) | Global |
| Sidebar open/closed | localStorage + Context | Global |
| Server data (lists, dashboards) | `useResource` hook | Per-component |
| Client-side filters | `useTableFilter` hook | Per-component |
| Form state | Ant Design `Form.useForm()` | Per-form |

### Data Fetching: `useResource` Hook

```javascript
// frontend/src/hooks/useResource.js
export function useResource(path, { refreshIntervalMs = 0, refreshOnFocus = false }) {
  // Returns: { data, setData, loading, error, reload }
  // Features:
  // - Request deduplication (requestVersion)
  // - Automatic polling (setInterval)
  // - Focus/visibility refresh
  // - Response normalization (array or {items})
  // - Error boundary integration
}
```

**Usage Pattern** (in pages):
```javascript
const { data, loading, reload, error } = useResource('/api/endpoint', {
  refreshIntervalMs: 30000,
  refreshOnFocus: true
});
```

### Component Patterns

- **Lazy Loading**: All pages loaded via `React.lazy()` + `Suspense` (in layouts)
- **PageHeader**: Consistent title/subtitle + optional actions
- **DataTable**: Wrapper around Ant Design Table with pagination, scroll, bordered
- **StatusTag**: Semantic color coding for statuses (pending=gold, approved=green, etc.)
- **EntityModal**: Reusable create/edit modal (used in some admin pages)

---

## Backend Architecture

### Technology Stack
- **Node.js 18+** with ES Modules (`"type": "module"`)
- **Express.js 4.21** with custom router wrapper
- **Prisma Client 6.19** for database access
- **Custom middleware** for auth, rate limiting, CORS, error handling

### Application Structure

```
src/
├── index.js                 # Entry: createApp() → listen()
├── app.js                   # Express app factory (207 lines)
├── auth.js                  # JWT constants, sign/verify, roles
├── prisma.js                # PrismaClient singleton + test DB detection
├── logger.js                # JSON structured logger
└── routes/
    └── index.js             # ALL routes (2835 lines, 60+ endpoints)
```

### Express App Factory (`app.js`)

```mermaid
graph TD
    APP[createApp()]
    APP --> HELMET[helmet()]
    APP --> CORS[cors(dynamic origins)]
    APP --> OPTIONS[app.options * preflight]
    APP --> JSON[express.json 2mb]
    APP --> RATE_GEN[generalLimiter /api]
    APP --> RATE_LOGIN[loginLimiter /api/auth/login]
    APP --> HEALTH[GET /health]
    APP --> READY[GET /ready + DB check]
    APP --> ROUTES[app.use /api router]
    APP --> STATIC[static frontend if dist exists]
    APP --> SPA[SPA fallback for non-API GET]
    APP --> ERROR[error handler + CORS errors]
    APP --> NOTFOUND[404 handler]
```

**Key Features:**
- **CORS**: Dynamic origin validation (dev: localhost:5173 + env; prod: env only)
- **Rate Limiting**: 1000 req/15min general, 10 req/15min login
- **Health/Readiness**: `/health` (liveness), `/ready` (DB connectivity)
- **Static Serving**: Serves `frontend/dist` if built (production single-origin)
- **Error Handling**: JSON responses, CORS errors surfaced as 403

### Router Wrapper (`routes/index.js:16-20`)

```javascript
const wrap = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next)

for (const method of ['get','post','put','delete','patch']) {
  const original = router[method].bind(router)
  router[method] = (...args) =>
    original(args[0], ...args.slice(1).map(arg =>
      typeof arg === 'function' ? wrap(arg) : arg))
}
```
- **Purpose**: Auto-catch async errors in route handlers → pass to Express error middleware
- **Eliminates**: Try/catch boilerplate in every handler

### Helper Utilities (Top of routes/index.js)

| Helper | Purpose |
|--------|---------|
| `ok(res, body, status)` | Success response |
| `fail(res, message, status, meta)` | Error response |
| `today()` | `YYYY-MM-DD` string |
| `now()` | `YYYY-MM-DD HH:mm:ss` string |
| `num(value)` | Safe Number conversion |
| `pick(obj, keys)` | Whitelist object keys |
| `timeToMinutes(t)` | Parse "H:MM am/pm" → minutes |
| `withRetry(fn, retries, delay)` | Retry on serialization deadlocks (P2033/P2034) |
| `paginate(req, model, args)` | Cursor pagination with count |
| `paginateList(req, items)` | In-memory pagination for arrays |

---

## Database Architecture

### Prisma Schema Overview

```mermaid
erDiagram
    USER ||--o{ STUDENT : "regNo"
    USER ||--o{ ALLOCATION : "via student"
    HOSTEL ||--o{ BLOCK : "hostelId"
    HOSTEL ||--o{ ROOM : "hostelId"
    BLOCK ||--o{ ROOM : "blockId"
    ROOM ||--o{ ALLOCATION : "roomId"
    ROOM ||--o{ INVENTORY_ITEM : "roomId"
    STUDENT ||--o{ ALLOCATION : "studentId"
    STUDENT ||--o{ ATTENDANCE : "studentId"
    STUDENT ||--o{ ENTRY_EXIT : "studentId"
    STUDENT ||--o{ LEAVE : "studentId"
    STUDENT ||--o{ COMPLAINT : "studentId"
    STUDENT ||--o{ MESS_FEEDBACK : "studentId"
    STUDENT ||--o{ MESS_COMPLAINT : "studentId"
    STUDENT ||--o{ MEDICAL_INCIDENT : "studentId"
    COMPLAINT ||--o{ COMPLAINT_ACTION : "complaintId"
    HOSTEL ||--o{ HOUSEKEEPING_TASK : "hostelId"
    HOSTEL ||--o{ WIFI_ACCESS_POINT : "hostelId"
    LEAVE ||--o{ ENTRY_EXIT : "linkedLeaveId"

    USER {
        int id PK
        string name
        string username UK
        string email UK
        string password
        string role
        string regNo
        int hostelId FK
        int blockId FK
        int studentId FK
        int tokenVersion
        boolean mustChangePassword
    }

    HOSTEL {
        int id PK
        string code UK
        string name
        string gender
        string type
        string campus
        string address
        int seats
        int roomCount
        string note
    }

    ROOM {
        int id PK
        int hostelId FK
        int blockId FK
        int floor
        string roomNo
        string type
        int seater
        string status
        boolean medicalReserved
    }

    STUDENT {
        int id PK
        string regNo UK
        string name
        string gender
        int year
        string course
        float cgpa
        string contactno
        string emailid
        int roomId FK
        int hostelId FK
        int blockId FK
        string roomno
        int seater
        string stayfrom
        string guardianName
        string guardianRelation
        string guardianContactno
        boolean active
        int leaveUsed
    }

    ALLOCATION {
        int id PK
        int studentId FK
        string studentName
        string regNo
        string gender
        int year
        Json hostelPrefs
        string roomType
        string status
        int hostelId FK
        int roomId FK
        string roomNo
        int bedNo
        string appliedDate
        string updatedDate
        Json history
    }

    LEAVE {
        int id PK
        int studentId FK
        string studentName
        string from
        string to
        string reason
        string destination
        boolean parentApproved
        string status
        string actualReturn
        string departure
        string requestType
        string requestedDepartureAt
        string expectedReturnAt
    }

    COMPLAINT {
        int id PK
        int complainNumber
        int studentId FK
        string studentName
        string complaintType
        string complaintDetails
        string complaintStatus
        string registrationDate
        string preferredVisitingHours
    }

    ATTENDANCE {
        int id PK
        int studentId FK
        string date
        string status
        @@unique(studentId, date)
    }

    ENTRY_EXIT {
        int id PK
        int studentId FK
        string date
        string time
        string type
        string gate
        string status
        int lateMinutes
        int linkedLeaveId FK
    }

    NOTIFICATION {
        int id PK
        string title
        string description
        boolean read
        string date
        string audience
        string category
        int userId FK
    }

    SETTING {
        int id PK
        string hostelName
        string messDinnerTime
        string wardenContact
        string summerInTime
        string winterInTime
        string girlsInTime
        int leaveTotal
    }
```

### Key Design Decisions

| Decision | Rationale |
|----------|-----------|
| **String dates** (not DateTime) | Simplifies timezone handling, matches frontend dayjs usage |
| **JSON for arrays** (hostelPrefs, history, decisions) | Flexible schema, avoids join tables for variable-length data |
| **Denormalized fields** (studentName, regNo on Allocation/Leave/Complaint) | Read performance, avoids joins for list views |
| **Unique constraints** (User.username, email; Student.regNo; Attendance.studentId_date) | Data integrity at DB level |
| **Cascade deletes** (Block→Hostel, ComplaintAction→Complaint) | Referential integrity |
| **Serializable isolation** for allocations | Prevents race conditions on room capacity |

### Connection Management

```javascript
// backend/src/prisma.js
function getTestDatabaseUrl() {
  const isTestRuntime = process.env.VITEST === 'true' || process.env.NODE_ENV === 'test'
  // Validates TEST_DATABASE_URL points to a test database (name contains 'test')
  // Throws if not set in test mode
}

export const prisma = new PrismaClient(
  testDatabaseUrl ? { datasourceUrl: testDatabaseUrl } : undefined
)
```
- **Singleton** PrismaClient per process
- **Test isolation**: Separate `TEST_DATABASE_URL` required for Vitest runs
- **Validation**: Test DB name must contain 'test' (prevents accidental prod wipe)

---

## Communication Between Components

### Frontend → Backend

| Mechanism | Details |
|-----------|---------|
| **Protocol** | HTTPS (prod) / HTTP (dev) |
| **Format** | JSON request/response |
| **Base URL** | `VITE_API_URL` or `/api` (proxied via Vite) |
| **Auth** | `Authorization: Bearer <JWT>` header |
| **Error Format** | `{ message: string, code?: string }` |
| **Pagination** | Query params: `page`, `pageSize` → `{ items, total, page, pageSize, totalPages }` |

### Request Lifecycle

```mermaid
sequenceDiagram
    participant UI as React Component
    participant Hook as useResource
    participant API as apiFetch
    participant Backend as Express Router
    participant Auth as JWT Middleware
    participant DB as Prisma/PostgreSQL

    UI->>Hook: useResource('/endpoint')
    Hook->>API: apiFetch('/endpoint')
    API->>API: Read token from localStorage
    API->>Backend: GET /api/endpoint + Authorization
    Backend->>Auth: verifyToken + findUser + tokenVersion check
    Auth-->>Backend: user object or null
    Backend->>Backend: Role guards (adminUser, wardenUser, etc.)
    Backend->>DB: Prisma queries
    DB-->>Backack: Data
    Backend->>API: JSON response
    API->>Hook: Parsed JSON
    Hook->>UI: { data, loading, error }
```

### Real-Time / Polling

| Feature | Mechanism | Interval |
|---------|-----------|----------|
| Student Dashboard | `useResource` + focus/visibility | 5s |
| Warden Dashboard | `useResource` + focus/visibility | 30s |
| Admin Dashboard | Manual `setInterval` in component | 30s |
| Notifications | `NotificationsContext` polling | 30s |
| Allocation/Leave lists | `useResource` with refreshInterval | 30-60s |

**No WebSockets, Server-Sent Events, or GraphQL subscriptions.**

---

## Authentication & Authorization

### JWT Structure

```javascript
// Payload (backend/src/auth.js:16-27)
{
  sub: user.id,           // User ID
  role: user.role,        // Role string
  ver: user.tokenVersion, // Token version for invalidation
  iat: timestamp,
  exp: timestamp + 2h,    // Configurable via JWT_EXPIRES_IN
  iss: 'hostel-management',
  aud: 'hostel-management-web',
  jti: randomUUID()       // Unique token ID
}
```

### Token Invalidation

- **Logout**: `POST /auth/logout` → `tokenVersion++` → all existing tokens invalid
- **Password Change**: `POST /auth/change-password` → `tokenVersion++` + `mustChangePassword=false`
- **Verification**: Every request checks `user.tokenVersion === payload.ver`

### Role Hierarchy & Guards

```javascript
// backend/src/routes/index.js:14-119
const WARDEN_ROLES = ['warden', 'chief_warden', 'deputy_warden', 'assistant_warden']

async function getUser(req)           // Any authenticated user
async function adminUser(req)         // role === 'admin'
async function wardenUser(req)        // role in WARDEN_ROLES
async function roleUser(req, roles)   // role in custom array
async function messUser(req)          // mess_manager, admin, warden roles
async function staffHostelUser(req)   // caretaker, housekeeping with hostelId
async function guardUser(req)         // admin, security, warden roles
async function parentUser(req)        // role === 'parent'
async function studentScope(req)      // role === 'student' + linked Student record
```

### Hostel-Level Authorization (Critical)

```javascript
// Warden scoping - only see own hostel's data
async function requestStudentIds(user) {
  if (user.role === 'admin' || (user.role === 'chief_warden' && !user.hostelId)) return null
  if (!user.hostelId) return []
  return prisma.student.findMany({ where: { hostelId: user.hostelId }, select: { id: true } })
}

// Allocation access check
async function canAccessAllocation(user, allocation) {
  if (user.role === 'admin') return true
  if (WARDEN_ROLES.includes(user.role)) {
    if (user.role === 'chief_warden' && !user.hostelId) return true
    if (!user.hostelId) return false
    return allocation.hostelId === user.hostelId
      || (allocation.hostelId === null && allocation.hostelPrefs?.includes(user.hostelId))
  }
  // Student: own allocation only
}
```

### Forced Password Change

```javascript
// Middleware check (routes/index.js:219-230)
const PASSWORD_CHANGE_EXEMPT_PATHS = ['/auth/me', '/auth/change-password', '/auth/logout']

function requirePasswordChange(req, res) {
  if (!req.user?.mustChangePassword) return null
  if (PASSWORD_CHANGE_EXEMPT_PATHS.includes(req.path)) return null
  return { error: 'Password change required', status: 403, code: 'PASSWORD_CHANGE_REQUIRED' }
}
```

---

## State Management Summary

| Layer | Technology | Persistence |
|-------|------------|-------------|
| **Server State** | Prisma + PostgreSQL | ACID, durable |
| **Session State** | JWT (stateless) + tokenVersion (DB) | Token in localStorage, version in DB |
| **Client Cache** | `useResource` hook (in-memory) | Per-session, refreshed on interval/focus |
| **UI State** | React useState/useContext | In-memory |
| **User Preferences** | localStorage (sidebar, theme) | Browser |

---

## Caching Strategy

| Layer | Strategy |
|-------|----------|
| **Database** | Prisma query cache (default), no Redis |
| **API Responses** | No server-side caching (dynamic per-user scoping) |
| **Frontend** | `useResource` deduplication + polling |
| **Static Assets** | Vite build hashes, browser cache |
| **Prisma Client** | Singleton per process |

---

## Background Processing

**No background job queue** (Bull, Agenda, etc.). All operations synchronous within request:

- Notifications: Created inline in transaction
- Audit Logs: Created inline
- EntryExit auto-linking: In leave activate/complete transaction
- Email/SMS: Not implemented

**Tradeoff**: Simplicity vs. scalability. Current load (single hostel system) handles sync writes fine.

---

## Event Handling

No event-driven architecture. Direct function calls:

```javascript
// In route handlers:
await addNotification(title, description, opts)  // Direct Prisma create
await logAudit(actor, action, entity, target, before, after, meta)  // Direct Prisma create
```

---

## File Storage

**No file storage service**. All data in PostgreSQL:
- No profile images
- No complaint attachments (complaintDoc JSON field unused)
- No document uploads

---

## Configuration Management

| Config | Location | Runtime Access |
|--------|----------|----------------|
| Database URLs | `.env` → `process.env` | `prisma.js` |
| JWT Secret | `.env` → `process.env` | `auth.js` |
| CORS Origins | `.env` → `process.env` | `app.js` |
| Port | `.env` → `process.env` | `index.js` |
| bcrypt Rounds | `.env` → `process.env` | `auth.js` |
| Frontend API Base | `.env` → `import.meta.env` | `api/client.js` |
| Feature Flags | None | N/A |

---

## Dependency Management

### Backend (package.json)
```json
{
  "dependencies": {
    "@prisma/client": "6.19.3",
    "bcryptjs": "^3.0.2",
    "cors": "^2.8.5",
    "dotenv": "^16.4.7",
    "express": "^4.21.2",
    "express-rate-limit": "^8.6.2",
    "helmet": "^8.3.0",
    "jsonwebtoken": "^9.0.2",
    "prisma": "6.19.3"
  },
  "devDependencies": {
    "supertest": "^7.1.1",
    "vitest": "^4.1.10"
  }
}
```
- **Version pinning**: Prisma client + CLI locked to same version (6.19.3)
- **No lockfile in repo** for backend (package-lock.json in .gitignore)

### Frontend (package.json)
```json
{
  "dependencies": {
    "@ant-design/icons": "^6.3.2",
    "antd": "^6.6.1",
    "react": "^19.2.0",
    "react-dom": "^19.2.0",
    "react-router-dom": "^6.28.0",
    "recharts": "^3.10.1"
  },
  "devDependencies": {
    "@testing-library/jest-dom": "^7.0.1",
    "@testing-library/react": "^16.3.2",
    "@types/react": "^19.2.17",
    "@types/react-dom": "^19.2.3",
    "@vitejs/plugin-react": "^6.0.4",
    "jsdom": "^30.0.1",
    "oxlint": "^1.75.0",
    "vite": "^8.2.0",
    "vitest": "^4.1.10"
  }
}
```

---

## Error Handling

### Backend
- **Async wrapper** (`wrap`) catches all promise rejections
- **Central error middleware** (`app.js:178-197`):
  - Logs structured error (message, stack, path, method, IP)
  - CORS errors → 403 with message
  - All others → 500 "Internal server error"
- **404 handler** (`app.js:200-204`): JSON `{ message: "Not found" }`
- **Validation**: Inline in handlers, returns 400/409 with specific messages

### Frontend
- **ErrorBoundary** (`components/ErrorBoundary.jsx`): Catches render errors, shows fallback
- **API Errors**: `apiFetch` throws `Error` with `status` property
- **Component Level**: `useResource` returns `error` state, pages render `Alert` components
- **Auth Errors**: 401 → AuthContext.logout() → redirect to login

---

## Logging

### Backend Logger (`logger.js`)
```javascript
// Structured JSON logs
{
  "timestamp": "2026-11-19T10:30:00.000Z",
  "level": "info",
  "message": "Hostel Management API listening on :5000",
  "meta": {}
}

// Levels: debug(0) < info(1) < warn(2) < error(3)
// Controlled by LOG_LEVEL env (default: info)
```
- Outputs to stdout/stderr (container-friendly)
- Used in `app.js` error handler, route handlers for audit

### Frontend
- `console.error` for API failures
- No structured logging service (Sentry, Datadog, etc.)

---

## Deployment Architecture

```mermaid
graph TB
    subgraph "Production"
        VERCEL[Vercel<br/>Frontend SPA]
        RENDER[Render<br/>Node.js Service]
        PRISMA_DB[(Prisma Postgres<br/>Managed PostgreSQL)]
    end

    subgraph "CI/CD"
        GH[GitHub Actions]
    end

    subgraph "Development"
        DOCKER[Docker Compose<br/>PostgreSQL + Adminer]
        VITE[Vite Dev Server<br/>Port 5173]
        NODE[Node --watch<br/>Port 5000]
    end

    GH -->|Deploy| VERCEL
    GH -->|Deploy| RENDER
    VERCEL -->|API Calls| RENDER
    RENDER -->|Prisma| PRISMA_DB
    DOCKER -.->|Local DB| NODE
    VITE -.->|Proxy /api| NODE
```

### Environment Promotion

| Env | Frontend | Backend | Database |
|-----|----------|---------|----------|
| **Local** | `npm run dev` (5173) | `npm run dev` (5000) | Docker PostgreSQL |
| **CI Test** | `npm run test` (jsdom) | `npm run test` (Vitest + pg service) | GitHub Actions PostgreSQL |
| **Production** | Vercel (static) | Render (Node service) | Prisma Postgres (managed) |

### Build Commands

| Platform | Build Command | Start Command |
|----------|---------------|---------------|
| Render (Backend) | `npm ci && npm run build` | `npm start` |
| Vercel (Frontend) | `npm run build` | N/A (static) |
| Local | `npm run build` (both) | `npm start` (backend) |

**Backend Build** (`package.json:10`):
```bash
npx prisma generate && npx prisma migrate deploy && node --check src/index.js
```

---

## Architecture Strengths

| Strength | Evidence |
|----------|----------|
| **Clear separation** | Distinct frontend/backend repos in monorepo |
| **Role-based security** | Multi-layer: JWT → role guards → hostel scoping |
| **Data integrity** | Serializable transactions, unique constraints, FK cascades |
| **Testability** | Isolated test DB, deterministic seed, 100+ integration tests |
| **Developer experience** | Vite HMR, `--watch` backend, hot reload, TypeScript-ready |
| **Deployment ready** | CI/CD, health checks, static serving fallback |

## Architecture Risks

| Risk | Impact | Mitigation |
|------|--------|------------|
| **Single routes file** (2835 lines) | Maintenance burden, merge conflicts | Split into feature routers |
| **No background jobs** | Long requests block event loop | Add BullMQ/Redis for notifications, audit |
| **Polling only** | Resource waste, latency | WebSockets for notifications |
| **No API versioning** | Breaking changes risk | Add `/api/v1/` prefix |
| **String dates** | Query complexity, timezone bugs | Migrate to `DateTime` + UTC |
| **JSON arrays** (hostelPrefs) | No referential integrity | Normalize to relation table |
| **No rate limit per user** | Abuse potential | Add user-scoped limiter |
| **No request validation lib** | Inconsistent validation | Add Zod/Yup schemas |