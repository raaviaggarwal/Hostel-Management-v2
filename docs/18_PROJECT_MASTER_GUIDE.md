# Hostel Management System v2 — Master Project Knowledge Base

## Welcome

This is the **single entry point** for understanding the entire Hostel Management System v2 project. Whether you're a new developer, a reviewer, or preparing for an interview, start here.

---

## Reading Order (Recommended)

### For Complete Beginners (New to Web Dev)
1. **15_BEGINNER_LEARNING_GUIDE.md** — Core concepts (REST, HTTP, SQL, JWT, React, etc.)
2. **01_PROJECT_OVERVIEW.md** — What this project is, tech stack, directory structure
3. **02_PRODUCT_AND_BUSINESS_LOGIC.md** — Problem solved, user roles, features
4. **08_FRONTEND_GUIDE.md** — Frontend architecture, pages, components
5. **09_BACKEND_GUIDE.md** — Backend architecture, auth, API flows
6. **16_PROJECT_EXPLANATION_AND_INTERVIEW_GUIDE.md** — 30s/2m/5m explanations, interview Q&A

### For Experienced Developers (New to This Project)
1. **01_PROJECT_OVERVIEW.md** — Quick orientation
2. **03_SYSTEM_ARCHITECTURE.md** — High-level diagrams, component relationships
3. **06_DATABASE_COMPLETE_GUIDE.md** — Schema, migrations, sample data
4. **07_API_AND_INTEGRATION_REFERENCE.md** — All endpoints, error formats
5. **10_FEATURE_EXECUTION_FLOWS.md** — End-to-end traces for core features
6. **14_DESIGN_DECISIONS_AND_TRADEOFFS.md** — Why key choices were made

### For Security/Production Review
1. **13_SECURITY_AND_PRODUCTION_AUDIT.md** — Critical findings, remediation
2. **17_TECHNICAL_DEBT_AND_ROADMAP.md** — Prioritized debt, milestones
3. **11_SETUP_RUN_AND_DEPLOYMENT.md** — Local, CI, production deployment

### For Testing/QA
1. **12_TESTING_AND_QUALITY.md** — Test structure, coverage, gaps, patterns

---

## Document Index

| # | Document | Purpose | Key Audience |
|---|----------|---------|--------------|
| 01 | PROJECT_OVERVIEW.md | Project identity, tech stack, directory tree | All |
| 02 | PRODUCT_AND_BUSINESS_LOGIC.md | Features, roles, user journeys, implementation status | PM, Dev, QA |
| 03 | SYSTEM_ARCHITECTURE.md | Diagrams, component relationships, deployment | Arch, Dev |
| 04 | FILE_BY_FILE_GUIDE.md | Every source file described | Dev, Onboarding |
| 05 | FUNCTION_AND_CLASS_REFERENCE.md | Functions, classes, helpers, call chains | Dev |
| 06 | DATABASE_COMPLETE_GUIDE.md | Schema, tables, migrations, sample data | Dev, DBA |
| 07 | API_AND_INTEGRATION_REFERENCE.md | Endpoints, errors, auth, integrations | Dev, FE, QA |
| 08 | FRONTEND_GUIDE.md | React architecture, routing, state, pages, components | FE Dev |
| 09 | BACKEND_GUIDE.md | Express, middleware, auth, RBAC, flows | BE Dev |
| 10 | FEATURE_EXECUTION_FLOWS.md | Step-by-step traces for 7 core features | Dev, QA |
| 11 | SETUP_RUN_AND_DEPLOYMENT.md | Prerequisites, local, Docker, CI, prod deploy | Dev, DevOps |
| 12 | TESTING_AND_QUALITY.md | Test org, patterns, coverage, gaps, CI | QA, Dev |
| 13 | SECURITY_AND_PRODUCTION_AUDIT.md | Findings (C/H/M/L), checklist, remediation | Sec, Dev, Ops |
| 14 | DESIGN_DECISIONS_AND_TRADEOFFS.md | 15 key decisions, alternatives, revisit triggers | Arch, Tech Lead |
| 15 | BEGINNER_LEARNING_GUIDE.md | Concept explanations with code examples | Juniors, Students |
| 16 | PROJECT_EXPLANATION_AND_INTERVIEW_GUIDE.md | Pitches, deep dive, interview Q&A, debugging | Interview Prep |
| 17 | TECHNICAL_DEBT_AND_ROADMAP.md | P0-P3 debt, milestones, effort estimates | Tech Lead, PM |
| 18 | PROJECT_MASTER_GUIDE.md | **This file** — navigation hub | All |

---

## Quick Reference: Key Facts

| Category | Detail |
|----------|--------|
| **Project Type** | Full-stack hostel management system |
| **Repo Structure** | Monorepo: `backend/` + `frontend/` |
| **Backend** | Node.js 24, Express 4, Prisma ORM, PostgreSQL |
| **Frontend** | React 18, Vite 6, Ant Design 6, React Router 6 |
| **Auth** | JWT (HS256) + `tokenVersion` invalidation |
| **Roles** | 9: admin, warden, chief_warden, student, caretaker, mess_manager, security, housekeeping, parent |
| **Database** | 29 Prisma models, 12 migrations, PostgreSQL |
| **API** | REST, JSON, `/api/*`, 2835-line routes file |
| **Key Features** | Room allocation, leave/outpass, complaints, attendance, entry/exit, inventory, housekeeping, mess, WiFi, medical, notifications, notices, committee, parent portal, audit logs |
| **Concurrency** | Serializable transactions + FOR UPDATE for room operations |
| **Testing** | Vitest (backend: 10 files, frontend: 11 files) |
| **CI/CD** | GitHub Actions (separate frontend/backend jobs) |
| **Deployment** | Frontend → Vercel, Backend → Render, DB → Prisma Postgres |

---

## Architecture at a Glance

```
┌─────────────────┐     HTTPS/JSON      ┌─────────────────┐
│   Frontend      │ ◄─────────────────► │   Backend       │
│   (Vercel)      │   REST API          │   (Render)      │
│   React + Vite  │   /api/v1/*         │   Express +     │
│   Ant Design    │                     │   Prisma        │
└─────────────────┘                     └────────┬────────┘
                                                 │
                                                 ▼
                                        ┌─────────────────┐
                                        │   Database      │
                                        │   (Prisma       │
                                        │    Postgres)    │
                                        └─────────────────┘
```

---

## Critical Files Map

### Backend (Start Here)
| File | Lines | Purpose |
|------|-------|---------|
| `backend/src/routes/index.js` | 2835 | **All API endpoints** — read this to understand the API |
| `backend/src/auth.js` | 60 | JWT sign/verify, tokenVersion |
| `backend/prisma/schema.prisma` | 500+ | **Database schema** — 29 models |
| `backend/src/app.js` | 200 | Express setup, middleware, error handling |
| `backend/prisma/seed.js` | 300+ | Deterministic test data |

### Frontend (Start Here)
| File | Purpose |
|------|---------|
| `frontend/src/main.jsx` | Providers, router, lazy pages |
| `frontend/src/App.jsx` | Route definitions with ProtectedRoute |
| `frontend/src/context/auth.js` | Auth state, login/logout, token management |
| `frontend/src/context/NotificationsContext.jsx` | Notification polling, scoping |
| `frontend/src/hooks/useResource.js` | Generic data fetching (polling, dedup, error) |
| `frontend/src/api/client.js` | `apiFetch` wrapper with auth header |

---

## Common Tasks & Where to Look

| Task | Go To |
|------|-------|
| Add new API endpoint | `backend/src/routes/index.js` (find similar pattern) |
| Add new database field | `backend/prisma/schema.prisma` → `prisma migrate dev` |
| Add new frontend page | `frontend/src/pages/<role>/NewPage.jsx` → add route in `App.jsx` |
| Fix authentication bug | `backend/src/auth.js`, `backend/src/routes/index.js` (getUser) |
| Fix authorization bug | `backend/src/routes/index.js` (adminUser, wardenUser, requestStudentIds) |
| Understand room allocation flow | `10_FEATURE_EXECUTION_FLOWS.md` → "Room Allocation" |
| Debug notification issue | `backend/src/routes/index.js` (notifications), `frontend/src/context/NotificationsContext.jsx` |
| Run tests locally | `12_TESTING_AND_QUALITY.md` → "Running Tests" |
| Deploy to production | `11_SETUP_RUN_AND_DEPLOYMENT.md` → "Production Deployment" |
| Understand concurrency safety | `14_DESIGN_DECISIONS_AND_TRADEOFFS.md` → "Serializable Isolation" |
| Prepare for interview | `16_PROJECT_EXPLANATION_AND_INTERVIEW_GUIDE.md` |

---

## Environment Variables Quick Reference

### Backend (`.env`)
```env
DATABASE_URL="postgresql://user:pass@host:5432/db?pgbouncer=true"
DIRECT_URL="postgresql://user:pass@host:5432/db"
JWT_SECRET="<64-char-random>"
PORT=5000
NODE_ENV=production
CORS_ORIGIN="https://your-frontend.vercel.app"
```

### Frontend (`.env`)
```env
VITE_API_URL=https://your-backend.onrender.com/api
```

---

## Commands Cheat Sheet

### Backend
```bash
cd backend
npm install                 # Install deps
npx prisma generate         # Generate Prisma Client
npx prisma migrate dev      # Create/apply migration (dev)
npx prisma migrate deploy   # Apply migrations (prod)
npx prisma db seed          # Run seed
npm run dev                 # Start dev server (tsx watch)
npm run build               # Syntax check only (node --check)
npm test                    # Run Vitest tests
npm run lint                # node --check on all source
```

### Frontend
```bash
cd frontend
npm install                 # Install deps
npm run dev                 # Vite dev server (5173)
npm run build               # Production build (dist/)
npm run preview             # Preview build
npm test                    # Run Vitest tests
npm run lint                # oxlint
```

### Docker (Local DB)
```bash
docker compose up -d        # Start PostgreSQL + Adminer
docker compose down         # Stop (keep data)
docker compose down -v      # Stop + DELETE data
docker compose logs db      # View DB logs
# Adminer: http://localhost:8080 (Server: db, User: root, Pass: 1234, DB: hostel_management)
```

---

## Known Issues (from Security Audit)

| Severity | Issue | File:Line |
|----------|-------|-----------|
| **Critical** | 12+ public GET endpoints (hostels, inventory, attendance, etc.) | `routes/index.js` |
| **Critical** | PUT /medical/incidents/:id missing auth | `routes/index.js:2549` |
| **Critical** | JWT 2h vs Frontend 24h session mismatch | `auth.js:21` vs `auth.js:7` (FE) |
| **Critical** | Leave decision uses Read Committed (race) | `routes/index.js:2129` |
| **High** | No password validation on change-password | `routes/index.js:489` |
| **High** | Password change check runs on every request | `routes/index.js:219` |
| **High** | No per-user rate limiting | `app.js:77` |
| **High** | No request validation library | All routes |

**Fix these before production.** See `13_SECURITY_AND_PRODUCTION_AUDIT.md` for full list and remediation.

---

## Glossary

| Acronym | Meaning |
|---------|---------|
| RBAC | Role-Based Access Control |
| JWT | JSON Web Token |
| ORM | Object-Relational Mapping |
| SPA | Single Page Application |
| CSR | Client-Side Rendering |
| API | Application Programming Interface |
| FK | Foreign Key |
| PK | Primary Key |
| TTL | Time To Live |
| CSP | Content Security Policy |
| CORS | Cross-Origin Resource Sharing |
| SSE | Server-Sent Events |
| CI/CD | Continuous Integration / Continuous Deployment |
| P0-P3 | Priority 0 (critical) to Priority 3 (nice-to-have) |

---

## Contributing to This Documentation

1. **Keep it current** — Update docs when code changes
2. **Follow the template** — Each doc has a defined structure
3. **Reference files with paths** — Use `backend/src/routes/index.js:123` format
4. **No invented functionality** — Only document what exists
5. **Mark unverified items** — Use `(Not Verified)` for unexecuted tests, unscanned deps

---

## Support & Escalation

| Need | Contact |
|------|---------|
| Code questions | Check relevant doc → Search codebase → Ask team |
| Security issues | See `13_SECURITY_AND_PRODUCTION_AUDIT.md` → Create private issue |
| Deployment issues | See `11_SETUP_RUN_AND_DEPLOYMENT.md` → Check Render/Vercel logs |
| Database issues | Check `06_DATABASE_COMPLETE_GUIDE.md` → Prisma Studio (`npx prisma studio`) |
| Frontend bugs | Check `08_FRONTEND_GUIDE.md` → React DevTools → Network tab |

---

## Final Note

This knowledge base represents a **living snapshot** of the Hostel Management System v2 as of November 2026. The codebase evolves; these documents should evolve with it. When in doubt, **read the source code** — it's the ultimate truth.

> *"Documentation is a love letter to your future self."* — Anonymous

---

**Last Updated:** November 19, 2026
**Version:** 1.0 (Complete 18-document set)
**Maintained By:** Development Team