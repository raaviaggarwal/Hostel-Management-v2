# Fix Plan — Hostel Management System v2

**Generated:** 2026-11-20
**Audit Phase:** Phase 0 Complete
**Status:** Awaiting Phase 1 Approval

---

## Summary

This directory contains the complete remediation plan for the Hostel Management System v2 frontend audit. The plan is based on a comprehensive audit of 72 frontend files and backend API contracts, resulting in **30 verified issues** (20 frontend + 10 backend security).

### Documents

| File | Purpose |
|------|---------|
| `00_VERIFIED_ISSUE_REGISTRY.md` | Complete catalog of all verified issues with evidence, root causes, and groupings |
| `01_MASTER_REMEDIATION_ROADMAP.md` | Phase-by-phase plan with tasks, effort estimates, and deliverables |
| `02_PHASE_DEPENDENCIES.md` | Dependency graph, critical path, parallelization, and resource allocation |
| `03_TESTING_STRATEGY.md` | Unit, integration, E2E, security, performance, accessibility testing approach |
| `04_RISK_AND_ROLLBACK_PLAN.md` | Risk matrix, detailed rollback procedures, deployment strategy |
| `05_APPROVAL_AND_PROGRESS_TRACKER.md` | Approval gates, task tracking, sign-off log, release criteria |

---

## Issue Count by Severity

| Severity | Frontend | Backend | Total |
|----------|----------|---------|-------|
| **Critical (P0)** | 8 | 4 | **12** |
| **High (P1)** | 7 | 6 | **13** |
| **Medium (P2)** | 5 | — | **5** |
| **Low (P3)** | — | — | **0** |
| **Total** | **20** | **10** | **30** |

---

## Phase Overview

| Phase | Focus | Duration | Key Deliverables |
|-------|-------|----------|------------------|
| **Phase 1** | Security & Core Fixes | Week 1-2 | All P0/P1 fixed; WardenAttendance works; auth hardened |
| **Phase 2** | Authorization & Data Integrity | Week 3-4 | Hostel scoping verified; DateTime migration; router split |
| **Phase 3** | Code Quality & UX | Week 5-6 | TypeScript started; BullMQ+SSE; API versioned |
| **Phase 4** | Testing & Hardening | Week 7-8 | >80% coverage; E2E for 15 flows; CI security |

**Total Estimated Effort:** ~316 hours (~8 weeks with 2 developers)

---

## Critical Path (Must Complete in Order)

```
WardenAttendance fix (F1-1)
    → Warden Notices/Mess pages (F1-5)
        → Verify all warden scoping (F2-1..4)
            ↓
Session duration align (F1-12)
    → JWT secret required (B1-3)
        → Auth guards on 12+ endpoints (B1-1)
            → Zod schemas (B1-8 → B2-5)
                → Router split (B2-7)
                    → API versioning (B3-4)
```

---

## Top 5 Risks

| Risk | Mitigation |
|------|------------|
| WardenAttendance save flow breaks | Feature flag; keep old component; 10-min rollback |
| Session duration change logs out users | Coordinated FE+BE deploy; or proactive refresh token |
| DateTime migration corrupts data | Staging test first; full backup; validated migration script |
| EntityModal fix breaks 15 pages | Test matrix for all pages; visual regression; 10-min rollback |
| CSP headers break Ant Design | Report-only mode 1 week; then enforce with nonces |

---

## Quick Start (After Approval)

```bash
# 1. Review all 6 planning documents
# 2. Confirm Phase 1 approval in 05_APPROVAL_AND_PROGRESS_TRACKER.md

# 3. Begin Phase 1 implementation:
# Priority order (can parallelize):
# - F1-1: WardenAttendance (critical path)
# - F1-2: Remove demo credentials (quick win)
# - F1-4: Notifications duplicate fetch (quick win)
# - B1-3: Remove JWT secret fallback (security)
# - B1-1: Auth guards on public endpoints (security)
# - F1-3: CaretakerDashboard hostelId (with B1-11 backend change)
# - F1-5: Create WardenNotices + WardenMess pages
# - F1-6: StudentLeave date validation
# - F1-7: Password change flow
# - F1-8: Navbar profiles
# - F1-9: EntityModal fix
# - F1-10: max-content scroll
# - F1-11: Request timeouts
# - F1-12: Session duration alignment
# - B1-2: Medical incidents PUT auth
# - B1-4: Serializable leave decision
# - B1-5: Password validation
# - B1-6: Middleware perf
# - B1-7: Rate limiting
# - B1-8: Zod schemas (start with auth, leaves, complaints)
# - B1-9: CORS strict
# - B1-10: CSP report-only
# - B1-11: Add caretaker to /rooms roles
# - B1-12: Remove dead code
# - B1-13: Fix console.error

# 4. Run tests after each task:
cd frontend && npm run lint && npm run test
cd backend && npm run test

# 5. Deploy to staging, verify, then production
```

---

## File Structure

```
FIX_PLAN/
├── README.md                              # This file
├── 00_VERIFIED_ISSUE_REGISTRY.md         # All 30 issues with evidence
├── 01_MASTER_REMEDIATION_ROADMAP.md      # Phase plan with tasks
├── 02_PHASE_DEPENDENCIES.md              # Dependency graph & critical path
├── 03_TESTING_STRATEGY.md                # Testing approach
├── 04_RISK_AND_ROLLBACK_PLAN.md          # Risks & rollback procedures
└── 05_APPROVAL_AND_PROGRESS_TRACKER.md   # Approval gates & tracking
```

---

## Approval Required

**Phase 1 cannot begin without explicit approval.**

Review the documents above, then sign off in `05_APPROVAL_AND_PROGRESS_TRACKER.md`:

```
Phase 1 Approval Checklist:
- [ ] All 30 verified issues reviewed and accepted
- [ ] Phase 1 scope (28h FE + 30h BE) understood
- [ ] Resource allocation confirmed (1-2 developers)
- [ ] Timeline accepted (Week 1-2)
- [ ] Rollback procedures reviewed
- [ ] Staging environment available for testing
- [ ] Database backup strategy confirmed
- [ ] Feature flag infrastructure ready (Vercel env vars)

Approval Signature: _________________ Date: _________________
```

---

## Contact

For questions about this plan, refer to the audit findings in `docs/13_SECURITY_AND_PRODUCTION_AUDIT.md` and the technical debt roadmap in `docs/17_TECHNICAL_DEBT_AND_ROADMAP.md`.