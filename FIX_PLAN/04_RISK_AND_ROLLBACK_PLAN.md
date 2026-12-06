# Risk Assessment & Rollback Plan

**Generated:** 2026-11-20
**Scope:** All Phase 1-4 remediation tasks

---

## Risk Matrix

| Risk ID | Description | Likelihood | Impact | Severity | Mitigation |
|---------|-------------|------------|--------|----------|------------|
| R1 | WardenAttendance fix breaks existing save flow | Medium | High | **High** | Feature flag; keep old component; gradual rollout |
| R2 | CaretakerDashboard 401 on `/rooms` after role change | Low | High | **Medium** | Test in staging; backward-compatible role check |
| R3 | Session duration change logs out all users | High | Medium | **High** | Deploy FE+BE simultaneously; or implement refresh token |
| R4 | DateTime migration corrupts existing data | Low | Critical | **Critical** | Run in staging first; backup; migration script with rollback |
| R5 | Router split causes route conflicts | Medium | High | **High** | Incremental split; test each module; feature flag |
| R6 | TypeScript migration blocks other work | Medium | Medium | **Medium** | Separate branch; merge after Phase 2 |
| R7 | SSE requires BullMQ (circular dep) | Low | Medium | **Low** | Implement BullMQ first (F3-5 before F3-6) |
| R8 | Zod schemas incomplete for complex endpoints | Medium | Medium | **Medium** | Prioritize auth, leaves, complaints; iterate |
| R9 | Password change breaks existing sessions | Low | High | **Medium** | Token version increment; test logout flow |
| R10 | EntityModal fix breaks 15+ pages | Medium | High | **High** | Test each page's create/edit; visual regression |
| R11 | CORS strict blocks legitimate dev origins | Low | Medium | **Low** | Explicit allowlist; test all dev environments |
| R12 | CSP headers break inline styles/scripts | Medium | High | **High** | Report-only mode first; iterate to enforce |
| R13 | Rate limiting blocks legitimate users | Low | Medium | **Low** | Generous limits; monitor; adjust |
| R14 | JWT secret rotation invalidates all tokens | Low | Critical | **Critical** | Blue-green deploy; overlap period |
| R15 | Database migration fails in production | Low | Critical | **Critical** | Test on staging clone; have rollback script |

---

## Detailed Risk Analysis

### R1: WardenAttendance Fix Breaks Save Flow

**Scenario:** New implementation uses `setData` for local edits but PUT payload generation fails or sends wrong format.

**Detection:**
- Unit test: `save` calls `apiFetch` with correct payload
- E2E test: Warden edits attendance → clicks Save → data persists after refresh
- Manual: Check network tab for PUT `/warden/attendance/register`

**Rollback:**
```bash
# 1. Revert WardenAttendance.jsx to previous version
git checkout HEAD~1 -- frontend/src/pages/warden/WardenAttendance.jsx

# 2. If using feature flag:
# Set VITE_USE_NEW_ATTENDANCE=false in Vercel env
# Redeploy frontend only
```

**Recovery Time:** < 10 minutes (frontend-only deploy)

---

### R2: CaretakerDashboard 401 on `/rooms`

**Scenario:** Backend `/rooms` endpoint doesn't include `'caretaker'` in allowed roles.

**Detection:**
- Integration test: Caretaker user calls `/rooms?hostelId=5` → 200
- Manual: Login as caretaker → Dashboard loads room stats

**Rollback:**
```bash
# Backend hotfix - add caretaker to allowed roles
# In routes/index.js line 869:
const user = await requestUser(req, res, ['admin', ...WARDEN_ROLES, 'caretaker', 'housekeeping'])

# Deploy backend only
```

**Recovery Time:** < 5 minutes (backend-only deploy)

---

### R3: Session Duration Change Logs Out Users

**Scenario:** JWT expiry changed from 2h to 24h (or vice versa) without coordinated deploy.

**Detection:**
- Users report "random logouts" or "session expired" errors
- 401 responses on valid tokens

**Prevention:**
```javascript
// Option A: Align both to 24h (recommended)
// backend/auth.js
expiresIn: process.env.JWT_EXPIRES_IN || '24h'

// frontend/auth.js
export const SESSION_DURATION = 24 * 60 * 60 * 1000

// Option B: Proactive refresh (if keeping 2h JWT)
// frontend/AuthContext.jsx - add refresh at 1.5h
useEffect(() => {
  const refreshInterval = setInterval(async () => {
    const expiry = Number(localStorage.getItem(EXPIRY_KEY) || 0)
    const timeLeft = expiry - Date.now()
    if (timeLeft > 0 && timeLeft < 30 * 60 * 1000) { // < 30 min
      try {
        const { token, user } = await authApi.me() // or refresh endpoint
        login(token, user)
      } catch { logout() }
    }
  }, 5 * 60 * 1000)
  return () => clearInterval(refreshInterval)
}, [login, logout])
```

**Rollback:**
```bash
# Revert both files simultaneously
git checkout HEAD~1 -- frontend/src/context/auth.js backend/src/auth.js
# Deploy both FE + BE together
```

**Recovery Time:** < 15 minutes (coordinated deploy)

---

### R4: DateTime Migration Corrupts Data

**Scenario:** Prisma migration from `String` to `DateTime` fails or produces invalid dates.

**Prevention:**
```sql
-- Migration script with validation
-- 1. Add new DateTime columns
ALTER TABLE "Attendance" ADD COLUMN "date_new" TIMESTAMP;
ALTER TABLE "Leave" ADD COLUMN "from_new" TIMESTAMP, ADD COLUMN "to_new" TIMESTAMP;
-- ... all date columns

-- 2. Backfill with validation
UPDATE "Attendance" SET "date_new" = "date"::TIMESTAMP WHERE "date" ~ '^\d{4}-\d{2}-\d{2}$';
-- Log rows that fail

-- 3. Verify all rows migrated
SELECT COUNT(*) FROM "Attendance" WHERE "date_new" IS NULL AND "date" IS NOT NULL;
-- Should be 0

-- 4. Drop old, rename new
ALTER TABLE "Attendance" DROP COLUMN "date";
ALTER TABLE "Attendance" RENAME COLUMN "date_new" TO "date";
```

**Rollback:**
```bash
# 1. Restore database from pre-migration backup
pg_restore -d hostel_db backup_pre_datetime_migration.dump

# 2. Revert Prisma schema
git checkout HEAD~1 -- backend/prisma/schema.prisma
cd backend && npx prisma migrate reset --force

# 3. Deploy previous backend version
```

**Recovery Time:** 30-60 minutes (database restore)

---

### R5: Router Split Causes Route Conflicts

**Scenario:** Splitting `routes/index.js` into modules breaks route registration order or middleware.

**Prevention:**
```javascript
// Split incrementally - one feature at a time
// backend/src/routes/hostels.js
import { Router } from 'express'
import { adminUser } from '../auth.js'
import { prisma } from '../prisma.js'

export const hostelRouter = Router()
hostelRouter.get('/', adminUser, async (req, res) => { ... })
hostelRouter.post('/', adminUser, async (req, res) => { ... })

// In main index.js:
import { hostelRouter } from './hostels.js'
router.use('/hostels', hostelRouter)
```

**Testing Checklist Per Module:**
- [ ] All endpoints return 200/401/403 as expected
- [ ] Middleware (auth, rate limit, audit) still applied
- [ ] No duplicate route paths
- [ ] Swagger/OpenAPI still generates correctly

**Rollback:**
```bash
# Single commit revert
git revert <split-commit-hash>
# Or restore monolithic file
git checkout HEAD~1 -- backend/src/routes/index.js
```

**Recovery Time:** < 10 minutes

---

### R10: EntityModal Fix Breaks 15+ Pages

**Scenario:** Changed `initialValues` handling breaks form pre-fill on edit.

**Affected Pages (from grep):**
- WardenMessMenu, WardenComplaints, WardenStudents
- AdminHostels, AdminMess, AdminNotices, AdminHousekeeping, AdminMedical, AdminInventory, AdminComplaints, AdminCommittee, AdminRooms, AdminStudents, AdminWardens, AdminWifi
- MessMenuEdit

**Testing Matrix:**

| Page | Create Test | Edit Test | Validation Test |
|------|-------------|-----------|-----------------|
| WardenStudents | ✓ | ✓ | ✓ |
| WardenComplaints | — | ✓ | ✓ |
| AdminStudents | ✓ | ✓ | ✓ |
| AdminWardens | ✓ | ✓ | ✓ |
| AdminHostels | ✓ | ✓ | ✓ |
| AdminRooms | ✓ | ✓ | ✓ |
| AdminMess (4 tabs) | ✓ | ✓ | ✓ |
| AdminNotices | ✓ | ✓ | ✓ |
| ... | | | |

**Rollback:**
```bash
git checkout HEAD~1 -- frontend/src/components/EntityModal.jsx
# Deploy frontend only
```

**Recovery Time:** < 10 minutes

---

### R12: CSP Headers Break Inline Styles/Scripts

**Scenario:** `helmet.contentSecurityPolicy()` blocks Ant Design inline styles or React runtime.

**Phased Approach:**
```javascript
// Phase 1: Report-only (1 week)
app.use(helmet.contentSecurityPolicy({
  useDefaults: true,
  directives: {
    ...helmet.contentSecurityPolicy.getDefaultDirectives(),
    'script-src': ["'self'", "'unsafe-inline'"], // Allow inline for now
    'style-src': ["'self'", "'unsafe-inline'"],
    'report-uri': '/csp-report',
  },
  reportOnly: true, // Only logs violations
}))

// Phase 2: Analyze reports, add nonces/hashes
// Phase 3: Enforce
```

**Rollback:**
```bash
# Remove CSP or set reportOnly: true
git checkout HEAD~1 -- backend/src/app.js
```

---

## Rollback Procedures by Component

### Frontend Rollback (Vercel)
```bash
# 1. Quick rollback via Vercel CLI
vercel rollback <deployment-url> --token=$VERCEL_TOKEN

# 2. Or promote previous deployment
vercel promote <previous-deployment-url> --token=$VERCEL_TOKEN

# 3. Or git revert + redeploy
git revert <bad-commit>
git push origin main
# Vercel auto-deploys
```

**Time:** 2-5 minutes

### Backend Rollback (Render/Railway/Manual)
```bash
# 1. Render: Manual deploy previous commit
# Dashboard → Deploys → Previous successful → Deploy

# 2. Railway: CLI rollback
railway rollback <deployment-id>

# 3. Manual: SSH + PM2
ssh server
cd /app
git fetch
git checkout <good-commit>
npm ci --production
pm2 restart all
```

**Time:** 5-15 minutes

### Database Rollback
```bash
# 1. Prisma migration rollback (if down migration exists)
cd backend
npx prisma migrate resolve --rolled-back <migration-name>
npx prisma migrate deploy

# 2. Full restore from backup
pg_restore -d hostel_db -c backup_<timestamp>.dump

# 3. Point-in-time recovery (if using managed PG)
# AWS RDS / Prisma Postgres / Supabase dashboard
```

**Time:** 15-60 minutes

---

## Deployment Strategy

### Blue-Green for Critical Changes

| Change | Strategy |
|--------|----------|
| Session duration (R3) | Blue-green: deploy both FE+BE simultaneously |
| JWT secret rotation (R14) | Blue-green: overlap period with both secrets valid |
| DateTime migration (R4) | Maintenance window; full backup; staged rollout |
| Router split (R5) | Canary: split one module at a time |
| CSP enforcement (R12) | Report-only → enforce after 1 week |

### Feature Flags (Frontend)

```javascript
// src/config/features.js
export const FEATURES = {
  NEW_ATTENDANCE: import.meta.env.VITE_NEW_ATTENDANCE === 'true',
  NEW_ENTITY_MODAL: import.meta.env.VITE_NEW_ENTITY_MODAL === 'true',
  SSE_NOTIFICATIONS: import.meta.env.VITE_SSE_NOTIFICATIONS === 'true',
}

// Usage in components
if (FEATURES.NEW_ATTENDANCE) {
  return <NewWardenAttendance />
}
return <OldWardenAttendance />
```

### Environment Variables for Rollback

| Variable | Purpose | Rollback Value |
|----------|---------|----------------|
| `VITE_NEW_ATTENDANCE` | WardenAttendance version | `false` |
| `VITE_NEW_ENTITY_MODAL` | EntityModal version | `false` |
| `JWT_EXPIRES_IN` | Token lifetime | `2h` |
| `CSP_REPORT_ONLY` | CSP mode | `true` |

---

## Incident Response Runbook

### Severity Levels

| Level | Definition | Response Time | Escalation |
|-------|------------|---------------|------------|
| SEV-1 | Data loss, security breach, all users down | 15 min | Page on-call + management |
| SEV-2 | Major feature broken, subset of users affected | 1 hour | Page on-call |
| SEV-3 | Minor bug, workaround exists | 4 hours | Next business day |
| SEV-4 | Cosmetic, no functional impact | Next sprint | Track only |

### SEV-1 Runbook (Example: DateTime Migration Failure)

1. **Detect:** Alert from migration script / application errors
2. **Acknowledge:** On-call responds within 15 min
3. **Assess:** Check logs, determine scope
4. **Mitigate:** 
   - Stop migration
   - Enable maintenance mode
   - Restore database from backup
5. **Communicate:** Status page update; Slack #incidents
6. **Resolve:** Fix migration script; re-run in staging
7. **Postmortem:** Within 48 hours; document root cause, action items

---

## Monitoring & Alerting

### Key Metrics to Watch Post-Deploy

| Metric | Normal | Alert Threshold | Tool |
|--------|--------|-----------------|------|
| API error rate | <0.1% | >1% | Datadog / Grafana |
| API p95 latency | <500ms | >2s | Datadog / Grafana |
| Login success rate | >99% | <95% | Custom |
| Attendance save success | 100% | <100% | Custom |
| Active sessions | Stable | Drop >20% | Custom |
| Database connections | <80% pool | >90% | PG stats |
| Memory usage | Stable | Growth >10%/hr | PM2 / K8s |

### Health Check Endpoints

```javascript
// backend/src/routes/index.js
app.get('/health', (_req, res) => res.json({ status: 'ok' }))
app.get('/ready', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`
    res.json({ status: 'ready', database: 'connected' })
  } catch { res.status(503).json({ status: 'not ready' }) }
})
```

---

## Post-Deploy Checklist (Per Release)

- [ ] All unit tests pass (`npm run test`)
- [ ] All integration tests pass (`cd backend && npm run test`)
- [ ] E2E critical flows pass (`npm run test:e2e`)
- [ ] Security scan clean (`npm audit`, `gitleaks`)
- [ ] No accessibility violations (`axe-core`)
- [ ] Visual regression approved (Chromatic)
- [ ] Deploy to staging → smoke test
- [ ] Deploy to production (blue-green if critical)
- [ ] Monitor metrics for 30 min post-deploy
- [ ] Update deployment log with commit SHA
- [ ] Notify team of changes