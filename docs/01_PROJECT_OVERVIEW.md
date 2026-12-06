# Project Overview

## Project Name & Purpose

**Hostel Management System v2** — A full-stack web application for digitizing and streamlining hostel administration operations at Jaypee University of Information Technology (JUIT), Solan.

**Primary Purpose**: Replace manual hostel administration processes with a centralized digital platform providing role-based portals for Administrators, Wardens, and Students (plus Caretaker, Mess Manager, Security, Housekeeping, and Parent portals).

---

## Programming Languages

| Layer | Language |
|-------|----------|
| Backend | JavaScript (ES Modules, Node.js 18+) |
| Frontend | JavaScript (React 19, JSX) |
| Database | SQL (PostgreSQL dialect via Prisma) |
| Scripts | JavaScript (Node.js) |

---

## Frameworks, Libraries & SDKs

### Backend (Node.js/Express)

| Package | Version | Purpose |
|---------|---------|---------|
| express | ^4.21.2 | REST API framework |
| @prisma/client | 6.19.3 | Type-safe database ORM |
| prisma | 6.19.3 | Schema, migrations, CLI |
| bcryptjs | ^3.0.2 | Password hashing |
| jsonwebtoken | ^9.0.2 | JWT authentication |
| cors | ^2.8.5 | CORS handling |
| helmet | ^8.3.0 | Security headers |
| express-rate-limit | ^8.6.2 | API rate limiting |
| dotenv | ^16.4.7 | Environment config |

**Dev Dependencies:**
- vitest ^4.1.10 — Unit/integration testing
- supertest ^7.1.1 — HTTP assertion testing

### Frontend (React/Vite)

| Package | Version | Purpose |
|---------|---------|---------|
| react | ^19.2.0 | UI library |
| react-dom | ^19.2.0 | DOM renderer |
| react-router-dom | ^6.28.0 | Client-side routing |
| antd | ^6.6.1 | UI component library (Ant Design v6) |
| @ant-design/icons | ^6.3.2 | Icon set |
| recharts | ^3.10.1 | Data visualization (charts) |
| dayjs | (peer) | Date formatting |
| vite | ^8.2.0 | Build tool & dev server |
| @vitejs/plugin-react | ^6.0.4 | React plugin for Vite |

**Dev Dependencies:**
- vitest ^4.1.10 — Component testing
- @testing-library/react ^16.3.2 — React testing utilities
- @testing-library/jest-dom ^7.0.1 — DOM matchers
- jsdom ^30.0.1 — DOM environment for tests
- oxlint ^1.75.0 — Fast linter

---

## Frontend, Backend, Database & Infrastructure

```
┌─────────────────────────────────────────────────────────────────────┐
│                        ARCHITECTURE OVERVIEW                        │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│   ┌──────────────┐     REST API      ┌──────────────┐              │
│   │   FRONTEND   │ ◄──────────────►  │   BACKEND    │              │
│   │  (React 19)  │     JSON over     │  (Express)   │              │
│   │   Vite dev   │      HTTPS        │   Node.js    │              │
│   │   Port 5173  │                   │   Port 5000  │              │
│   └──────────────┘                   └──────┬───────┘              │
│                                              │                      │
│                                              ▼                      │
│                                    ┌──────────────────┐             │
│                                    │    DATABASE      │             │
│                                    │  PostgreSQL 17   │             │
│                                    │   (Prisma ORM)   │             │
│                                    └──────────────────┘             │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

### Frontend
- **Framework**: React 19 with Vite 8
- **UI Library**: Ant Design v6 (antd)
- **Routing**: react-router-dom v6 (hash/history routes)
- **State**: React Context (Auth, Notifications, Theme) + custom hooks (useResource, useTableFilter)
- **Styling**: CSS + Ant Design theming (custom primary color #04335C)
- **Charts**: Recharts (Pie, Bar charts for dashboards)

### Backend
- **Runtime**: Node.js (ES Modules, --watch for dev)
- **Framework**: Express.js with custom router wrapper
- **Auth**: JWT (HS256) with tokenVersion for invalidation
- **Validation**: Inline validation in route handlers
- **Rate Limiting**: express-rate-limit (general + login-specific)
- **Security**: Helmet headers, CORS with dynamic origin validation
- **Logging**: Custom JSON logger (debug/info/warn/error levels)

### Database
- **Engine**: PostgreSQL 17 (docker-compose for local, Prisma Postgres for prod)
- **ORM**: Prisma Client 6.19.3
- **Schema**: 29 models covering users, hostels, rooms, students, allocations, leaves, complaints, attendance, inventory, housekeeping, mess, medical, WiFi, notices, audit logs, notifications, settings, committee
- **Migrations**: 12 migration files (2026-08 to 2026-11)
- **Seeding**: Deterministic seed with 7 hostels, 379 rooms, ~50 students, demo users

### Infrastructure
| Component | Platform | Configuration |
|-----------|----------|---------------|
| Frontend | Vercel | SPA build, env VITE_API_URL |
| Backend | Render | Node.js service, build: `prisma generate && prisma migrate deploy` |
| Database | Prisma Postgres | Managed PostgreSQL, pooled + direct URLs |
| Local Dev | docker-compose.yml | PostgreSQL 17 + Adminer (port 8080) |
| CI/CD | GitHub Actions | Separate client/server jobs, PostgreSQL service container |

---

## Package Managers & Build Systems

| Layer | Manager | Build Command | Dev Command |
|-------|---------|---------------|-------------|
| Backend | npm | `npm run build` (prisma generate + migrate deploy + syntax check) | `npm run dev` (node --watch) |
| Frontend | npm | `npm run build` (vite build) | `npm run dev` (vite) |

---

## Environment Variables & Configuration

### Backend (`.env`)
```env
DATABASE_URL="postgresql://..."        # Pooled connection for app
DIRECT_URL="postgresql://..."          # Direct connection for Prisma CLI
PORT=5000
NODE_ENV=development
JWT_SECRET="secure-random-string"      # Required in production
JWT_EXPIRES_IN="2h"                    # Optional
BCRYPT_ROUNDS=10                       # Optional
CORS_ORIGIN="http://localhost:5173"    # Comma-separated list
TEST_DATABASE_URL="postgresql://..."   # For CI/tests only
LOG_LEVEL=info                         # debug/info/warn/error
```

### Frontend (`.env` or Vite config)
```env
VITE_API_URL=http://localhost:5000/api   # Backend API base
```

---

## Application Entry Points

| Entry Point | File | Purpose |
|-------------|------|---------|
| Backend API | `backend/src/index.js` | Creates Express app, starts HTTP server, graceful shutdown |
| Backend App Factory | `backend/src/app.js` | Express middleware, routes, error handling, static file serving |
| Frontend App | `frontend/src/main.jsx` | React root, providers (Theme, Auth, Notifications), BrowserRouter |
| Frontend Routes | `frontend/src/App.jsx` | Route definitions, role-based layouts, lazy-loaded pages |
| Prisma Client | `backend/src/prisma.js` | Singleton PrismaClient with test DB detection |
| Auth Utilities | `backend/src/auth.js` | JWT sign/verify, secrets, role constants |

---

## External APIs & Third-Party Integrations

| Integration | Purpose | Implementation |
|-------------|---------|----------------|
| PostgreSQL | Primary data store | Prisma Client |
| Prisma Postgres | Managed DB (prod) | `@prisma/client` + connection pooling |
| Adminer | DB admin UI (local) | docker-compose service on port 8080 |
| GitHub Actions | CI/CD | `.github/workflows/ci.yml` |
| Vercel | Frontend hosting | Static build deployment |
| Render | Backend hosting | Docker/Node.js service |

**No external payment, email, SMS, or notification services currently integrated.**

---

## Testing Frameworks & Organization

### Backend Tests (`backend/tests/`)
- **Framework**: Vitest + Supertest
- **Test Database**: Isolated `hostel_management_test` PostgreSQL (CI) or local
- **Seeding**: Full deterministic seed before each test file (`beforeEach`)
- **Coverage Areas**: Auth, Admin Dashboard, Hostels/Rooms, Student Creation, Warden Scope, Allocation Workflow, Leave/Out-Pass, Entry/Exit, Notifications, Notices, Maintenance (removed), Complaints, Inventory, Housekeeping, Mess, WiFi, Medical, Security Portal, Mess Manager Portal, Housekeeping Staff, Caretaker, Committee, Audit Logs, Parent Portal, Admin Reports, Server Hardening

### Frontend Tests (`frontend/src/__tests__/`)
- **Framework**: Vitest + React Testing Library + JSDOM
- **Coverage**: Admin Wardens, Allocation Apply, API Client, Auth, Breadcrumb, Format, Navigation, Notifications Context, Protected Route, Student Dashboard, Student Leave, useResource, useTableFilter, Warden Dashboard, Warden Leaves

---

## Deployment & Hosting Configuration

### docker-compose.yml (Local Development)
```yaml
services:
  db:
    image: postgres:17
    volumes: ./database/data:/var/lib/postgresql/data
    ports: "5432:5432"
    env: POSTGRES_USER=root, POSTGRES_PASSWORD=${POSTGRES_PASSWORD:-1234}, POSTGRES_DB=hostel_management
  adminer:
    image: adminer
    ports: "8080:8080"
```

### CI Pipeline (`.github/workflows/ci.yml`)
- **Client Job**: checkout → setup-node@24 → npm ci → lint → test → build
- **Server Job**: PostgreSQL service → checkout → setup-node → npm ci → prisma validate → generate → migrate deploy → lint → test

### Production Deployment
- **Frontend**: Vercel (auto-deploy from main)
- **Backend**: Render (build: `npm ci && npm run build`, start: `npm start`)
- **Database**: Prisma Postgres (managed)

---

## Documentation & Architecture Files

| File | Purpose |
|------|---------|
| `Readme.md` | Comprehensive project documentation (715 lines) |
| `backend/.env.example` | Template for backend environment |
| `backend/prisma/schema.prisma` | Database schema definition (source of truth) |
| `backend/prisma/migrations/*.sql` | Migration history (12 migrations) |
| `backend/prisma/seed.js` | Deterministic seed data generator |
| `frontend/README.md` | Frontend-specific documentation |
| `docker-compose.yaml` | Local infrastructure |

---

## Database Migrations & Schema Evolution

**12 Migrations (chronological):**

| Migration | Date | Description |
|-----------|------|-------------|
| `20260816000000_init` | 2026-08-16 | Initial schema (29 tables) |
| `20260818042235_fee_due_date_optional` | 2026-08-18 | Fee due date nullable |
| `20260820045501_phase1_complaints` | 2026-08-20 | Complaint enhancements |
| `20260820060000_phase2_remove_maintenance` | 2026-08-20 | Remove MaintenanceTicket |
| `20260820070000_phase3_remove_visitors` | 2026-08-20 | Remove Visitor |
| `20260820080000_phase4_remove_fees` | 2026-08-20 | Remove Fee table |
| `20260820090000_phase5_merge_leave_outpass` | 2026-08-20 | Merge Leave + Outpass |
| `20260820100000_phase6_auth_token_version` | 2026-08-20 | Add tokenVersion to User |
| `20260820110000_phase7_audit_enrich` | 2026-08-20 | Enrich AuditLog |
| `20260820120000_phase8_notifications` | 2026-08-20 | Add Notification table |
| `20261113000000_add_leave_request_type` | 2026-11-13 | Add requestType + timestamps to Leave |
| `20261118113011_add_must_change_password` | 2026-11-18 | Add mustChangePassword + indexes |

**Key Schema Evolution**: Started with separate Leave and Outpass tables → merged into single Leave table with `requestType` discriminator. Removed Fees, Maintenance, Visitors modules. Added tokenVersion for JWT invalidation, mustChangePassword for forced password rotation, AuditLog enrichment (actorId, actorRole, IP, User-Agent).

---

## Assets, Scripts, Utilities & Generated Files

| Category | Files |
|----------|-------|
| Backend Scripts | `bootstrap-admin.js` (create admin user), `check-warden.mjs` (debug warden account) |
| Database Data | `database/data/` — PostgreSQL data directory (gitignored in practice) |
| Database Dump | `backend/hostel_management_new.dump` — pg_dump backup |
| Frontend Assets | `public/favicon.svg`, `public/icons.svg` |
| Generated | `frontend/dist/` (build output), `node_modules/`, `.prisma/client/` |

---

## CI/CD Configurations

**`.github/workflows/ci.yml`** — Two parallel jobs:
1. **client**: Node 24, npm cache, lint (oxlint), test (vitest), build (vite)
2. **server**: PostgreSQL 17 service, Node 24, prisma validate/generate/migrate, lint (node --check), test (vitest)

---

## Git Structure & Meaningful History

- **Branch**: `main` (only branch visible)
- **Recent commits** show active development:
  - Merge commits from main
  - Security audit & workflow test reports added
  - Prisma CLI fix for Render deployment
  - CI configuration for test database
  - Student-Warden Request Flow Audit & Out-Pass feature
  - Enhanced error handling across dashboard pages
  - Login & user management functionality

**Deleted docs** (visible in git status): Previous audit reports, system documentation, interview prep materials — indicates a documentation overhaul is in progress.

---

## Directory Tree (Source Files Only)

```
Hostel-Management-v2/
├── .github/workflows/ci.yml
├── docker-compose.yaml
├── Readme.md
├── backend/
│   ├── .env / .env.example / .env.backup-before-new-db
│   ├── package.json / package-lock.json
│   ├── vitest.config.js
│   ├── prisma.config.ts
│   ├── check-warden.mjs
│   ├── hostel_management_new.dump
│   ├── prisma/
│   │   ├── schema.prisma          # 333 lines, 29 models
│   │   ├── seed.js                # 519 lines, deterministic data
│   │   ├── migrations/            # 12 migration files
│   │   └── migration_lock.toml
│   ├── src/
│   │   ├── index.js               # Entry point
│   │   ├── app.js                 # Express app factory (207 lines)
│   │   ├── auth.js                # JWT, bcrypt, roles (36 lines)
│   │   ├── prisma.js              # PrismaClient singleton (37 lines)
│   │   ├── logger.js              # JSON logger (40 lines)
│   │   └── routes/
│   │       └── index.js           # ALL API routes (2835 lines)
│   └── tests/                     # 10 test files
│       ├── api.test.js            # 1239 lines, comprehensive
│       ├── security.test.js       # 349 lines, auth/security
│       └── ... (8 more)
└── frontend/
    ├── package.json / package-lock.json
    ├── vite.config.js / vitest.config.js / vercel.json / .oxlintrc.json
    ├── index.html
    ├── public/favicon.svg / icons.svg
    ├── README.md
    └── src/
        ├── main.jsx               # React root
        ├── App.jsx                # Routes + role layouts
        ├── index.css              # Global styles
        ├── api/client.js          # API fetch wrapper
        ├── components/            # 12 reusable components
        ├── context/               # 4 contexts (auth, theme, notifications)
        ├── hooks/                 # 2 hooks (useResource, useTableFilter)
        ├── layout/                # 4 layouts (Admin, Warden, Student, Portal)
        ├── pages/                 # 30+ page components
        │   ├── admin/             # 17 admin pages
        │   ├── warden/            # 7 warden pages
        │   ├── student/           # 11 student pages
        │   ├── auth/              # Login
        │   ├── caretaker/         # 1 page
        │   ├── housekeeping/      # 2 pages
        │   ├── mess/              # 5 pages
        │   ├── parent/            # 1 page
        │   ├── portal/            # 1 page
        │   └── security/          # 2 pages
        ├── routes/                # 5 route files
        │   ├── navigation.jsx     # Nav config + role mappings
        │   ├── ProtectedRoute.jsx
        │   ├── AdminRoutes.jsx
        │   ├── WardenRoutes.jsx
        │   └── StudentRoutes.jsx
        ├── utils/                 # breadcrumb, format, roles
        └── __tests__/             # 11 test files
```

---

## Summary

This is a **production-ready, full-stack hostel management system** with:
- **Mature backend**: 2835-line route file covering 60+ API endpoints
- **Rich frontend**: 30+ pages, role-based routing, lazy loading, real-time polling
- **Comprehensive data model**: 29 Prisma models with complex relationships
- **Strong auth/authorization**: JWT with tokenVersion, role-based scoping, hostel-level isolation
- **Test coverage**: 100+ integration tests (backend) + component tests (frontend)
- **CI/CD**: GitHub Actions with isolated test database
- **Deployment ready**: Vercel + Render + Prisma Postgres configuration