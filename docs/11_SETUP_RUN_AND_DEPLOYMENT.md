# Setup, Run & Deployment Guide

## Prerequisites

| Software | Version | Purpose |
|----------|---------|---------|
| Node.js | 18+ (LTS recommended) | Runtime |
| npm | 9+ | Package manager |
| Git | Any | Version control |
| PostgreSQL | 17 | Database (local via Docker) |
| Docker & Docker Compose | Latest | Local DB + Adminer |

**Verify:**
```bash
node --version   # v18+
npm --version    # 9+
docker --version # 24+
docker compose version # v2+
```

---

## 1. Clone Repository

```bash
git clone https://github.com/raaviaggarwal/Hostel-Management-v2.git
cd Hostel-Management-v2
```

---

## 2. Local Database (Docker)

```bash
# Start PostgreSQL + Adminer
docker compose up -d

# Verify
docker compose ps
# db (postgres:17) on port 5432
# adminer on port 8080
```

**Connection details:**
- Host: `localhost`
- Port: `5432`
- Database: `hostel_management`
- User: `root`
- Password: `1234` (or `$POSTGRES_PASSWORD`)

**Adminer UI:** `http://localhost:8080`
- System: PostgreSQL
- Server: `db`
- Username: `root`
- Password: `1234`
- Database: `hostel_management`

---

## 3. Backend Setup

```bash
cd backend

# Install dependencies
npm ci

# Configure environment
cp .env.example .env
# Edit .env with your values (see below)

# Generate Prisma Client
npx prisma generate

# Run migrations (creates tables)
npx prisma migrate dev

# Seed database (deterministic test data)
npm run seed
# or: npx prisma db seed
```

### Backend `.env` (Required)

```env
# Database (use pooled URL for app, direct for Prisma CLI)
DATABASE_URL="postgresql://root:1234@localhost:5432/hostel_management?pgbouncer=true"
DIRECT_URL="postgresql://root:1234@localhost:5432/hostel_management"

# Server
PORT=5000
NODE_ENV=development

# JWT (CHANGE IN PRODUCTION!)
JWT_SECRET="your-super-secure-random-string-min-32-chars"
JWT_EXPIRES_IN="2h"

# CORS (frontend origin)
CORS_ORIGIN="http://localhost:5173"

# Optional
BCRYPT_ROUNDS=10
LOG_LEVEL=info
```

**Production notes:**
- Use Prisma Postgres pooled + direct URLs
- `JWT_SECRET` must be set (throws in production if missing)
- `NODE_ENV=production` enables prod CORS

---

## 4. Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Configure environment (optional - defaults work for local)
# Create .env if needed:
echo "VITE_API_URL=http://localhost:5000/api" > .env
```

### Frontend `.env` (Optional)

```env
VITE_API_URL=http://localhost:5000/api
```

---

## 5. Running Locally

### Terminal 1: Backend
```bash
cd backend
npm run dev
# or: npm start (production mode)
# Output: "Hostel Management API listening on :5000"
```

### Terminal 2: Frontend
```bash
cd frontend
npm run dev
# Output: "Local: http://localhost:5173"
```

### Access
- **Frontend:** `http://localhost:5173`
- **Backend API:** `http://localhost:5000/api`
- **Health:** `http://localhost:5000/health`
- **Readiness:** `http://localhost:5000/ready`
- **Adminer:** `http://localhost:8080`

---

## 6. Demo Credentials (from seed)

| Role | Username | Password | Portal |
|------|----------|----------|--------|
| Admin | admin | admin123 | /admin |
| Warden (Shastri) | warden | warden123 | /warden |
| Chief Warden | chief | warden123 | /warden |
| Warden (Geeta) | meena | warden123 | /warden |
| Warden (Azad) | azadwarden | warden123 | /warden |
| Student (Raavi) | student | student123 | /student |
| Student (Aarav) | 231030101 | student123 | /student |
| Caretaker | caretaker | caretaker123 | /caretaker |
| Mess Manager | mess | mess123 | /mess |
| Security | security | security123 | /security |
| Housekeeping | housekeeping | house123 | /housekeeping |
| Parent | parent | parent123 | /parent |

**Student usernames:** First name lowercase (e.g., `aarav`, `raavi`) or `student` for first seeded student.

---

## 7. Common Commands

### Backend
| Command | Description |
|---------|-------------|
| `npm run dev` | Start with `--watch` (auto-reload) |
| `npm start` | Production start |
| `npm run build` | Generate client + migrate deploy + syntax check |
| `npx prisma generate` | Generate Prisma Client |
| `npx prisma migrate dev` | Create & apply migration (dev) |
| `npx prisma migrate deploy` | Apply pending migrations (prod) |
| `npx prisma migrate reset` | **Destructive** - reset DB + reseed |
| `npx prisma studio` | Open Prisma Studio (port 5555) |
| `npm run seed` | Run seed script |
| `npm test` | Run Vitest tests |
| `npm run test:watch` | Watch mode |
| `npm run lint` | Syntax check (`node --check`) |

### Frontend
| Command | Description |
|---------|-------------|
| `npm run dev` | Vite dev server (port 5173) |
| `npm run build` | Production build → `dist/` |
| `npm run preview` | Preview build |
| `npm run lint` | oxlint |
| `npm test` | Vitest tests |
| `npm run test:watch` | Watch mode |

### Database
| Command | Description |
|---------|-------------|
| `docker compose up -d` | Start DB |
| `docker compose down` | Stop DB (keeps data in volume) |
| `docker compose down -v` | Stop + **delete data** |
| `npx prisma migrate status` | Check migration status |

---

## 8. Production Deployment

### Database (Prisma Postgres)
1. Create Prisma Postgres database in Prisma Data Platform
2. Copy **Pooled URL** → `DATABASE_URL`
3. Copy **Direct URL** → `DIRECT_URL`
4. Ensure `POSTGRES_PASSWORD` in docker-compose not used in prod

### Backend (Render)
1. Connect GitHub repo to Render
2. **Root Directory**: `backend`
3. **Build Command**: `npm ci && npm run build`
4. **Start Command**: `npm start`
5. **Environment Variables**:
   ```
   DATABASE_URL=<pooled-url>
   DIRECT_URL=<direct-url>
   JWT_SECRET=<secure-random>
   CORS_ORIGIN=<vercel-frontend-url>
   NODE_ENV=production
   PORT=10000  # Render assigns
   ```
6. Deploy

### Frontend (Vercel)
1. Import GitHub repo to Vercel
2. **Root Directory**: `frontend`
3. **Framework Preset**: Vite
4. **Build Command**: `npm run build`
5. **Output Directory**: `dist`
6. **Environment Variables**:
   ```
   VITE_API_URL=https://<render-backend>.onrender.com/api
   ```
7. Deploy

### Verify Deployment
```bash
# Backend health
curl https://<render-backend>.onrender.com/health
# → {"status":"ok","uptime":...}

# Backend readiness
curl https://<render-backend>.onrender.com/ready
# → {"status":"ready","database":"connected"}

# Frontend
# Open Vercel URL in browser
```

---

## 9. Common Startup Errors & Fixes

| Error | Cause | Fix |
|-------|-------|-----|
| `Error: JWT_SECRET must be set in production` | Missing JWT_SECRET in prod | Set `JWT_SECRET` in Render env |
| `P1001: Can't reach database server` | Wrong DATABASE_URL / DB not running | Check URL, ensure DB accessible |
| `P2021: Table doesn't exist` | Migrations not applied | Run `npx prisma migrate deploy` |
| `CORS not allowed for origin` | Frontend URL not in CORS_ORIGIN | Add frontend URL to backend CORS_ORIGIN |
| `tokenVersion mismatch` | Token from old version | Logout/login (tokenVersion incremented) |
| `Seed refused: connected database is 'X'` | Running seed against non-test DB | Only run seed on test DB or with `ALLOW_DESTRUCTIVE_SEED=true` |
| `Vite: failed to resolve import` | Missing dependency | `npm install` in frontend |
| `Port 5173 already in use` | Another dev server running | Kill process or change port in vite.config.js |

---

## 10. Troubleshooting Checklist

### Backend won't start
- [ ] `DATABASE_URL` correct and DB running?
- [ ] `npx prisma generate` done?
- [ ] `npx prisma migrate deploy` done?
- [ ] `JWT_SECRET` set (prod)?
- [ ] Port 5000 free?

### Frontend can't reach API
- [ ] Backend running on 5000?
- [ ] `VITE_API_URL` correct?
- [ ] CORS_ORIGIN includes frontend URL?
- [ ] Network tab: check `/api/health` response

### Database issues
- [ ] `docker compose ps` shows db healthy?
- [ ] Adminer connects?
- [ ] `npx prisma migrate status` shows all applied?

### Auth issues
- [ ] Login works with demo credentials?
- [ ] localStorage has token + user?
- [ ] Token not expired (2h JWT vs 24h frontend)?
- [ ] `mustChangePassword` not blocking?

---

## 11. Resetting Local Database

```bash
# Option 1: Full reset (destructive)
cd backend
npx prisma migrate reset
# Confirms: "Are you sure?" → y
# Re-runs all migrations + seed

# Option 2: Docker volume reset (destructive)
docker compose down -v
docker compose up -d
cd backend
npx prisma migrate deploy
npm run seed

# Option 3: Just re-seed (keeps schema)
cd backend
npm run seed
# Only works if DB name is 'hostel_management_test' or 'hostel_management_new' with ALLOW_DESTRUCTIVE_SEED=true
```

---

## 12. Useful Debug Commands

```bash
# Check Prisma Client version
cd backend && npx prisma version

# View generated SQL for a query (add to code temporarily)
prisma.$queryRaw`SELECT * FROM "User"`

# Open Prisma Studio
cd backend && npx prisma studio

# Check migration history
cd backend && npx prisma migrate status

# View database logs (Docker)
docker compose logs db

# Test API directly
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"usernameOrEmail":"admin","password":"admin123"}'

# Check token (decode at jwt.io)
# Or in node:
node -e "console.log(require('jsonwebtoken').decode('YOUR_TOKEN'))"
```

---

## 13. CI/CD Pipeline (GitHub Actions)

**File:** `.github/workflows/ci.yml`

**Client Job:**
- Node 24, npm cache
- `npm ci` → `npm run lint` (oxlint) → `npm run test` (vitest) → `npm run build` (vite)

**Server Job:**
- PostgreSQL 17 service (hostel_management_test)
- Node 24, npm cache
- `npm ci` → `npx prisma validate` → `generate` → `migrate deploy` → `npm run lint` (node --check) → `npm run test` (vitest)

**Run locally:**
```bash
# Backend tests (needs test DB)
cd backend
TEST_DATABASE_URL="postgresql://root:1234@localhost:5432/hostel_management_test" npm test

# Frontend tests
cd frontend
npm test
```

---

## 14. Environment-Specific Configs

| Config | Development | CI/Test | Production |
|--------|-------------|---------|------------|
| NODE_ENV | development | test | production |
| DATABASE_URL | Local Docker | GitHub Actions pg | Prisma Postgres pooled |
| DIRECT_URL | Local Docker | Same | Prisma Postgres direct |
| TEST_DATABASE_URL | — | GitHub Actions pg | — |
| JWT_SECRET | dev-secret | ci-secret | **Strong random** |
| CORS_ORIGIN | localhost:5173 | — | Vercel URL |
| LOG_LEVEL | debug | info | info/warn |
| VITE_API_URL | /api (proxied) | /api | Full backend URL |

---

## 15. Not Verified (Label: **Not Verified**)

- [ ] Render deployment with Prisma Postgres
- [ ] Vercel deployment with custom domain
- [ ] Production JWT_SECRET rotation
- [ ] Database backup/restore procedure
- [ ] Horizontal scaling (multiple backend instances)
- [ ] Load testing results
- [ ] SSL/TLS termination configuration