# Frontend Complete Guide

## Overview

React 19 SPA with Vite 8, Ant Design v6, React Router v6, Recharts. Role-based routing with lazy-loaded pages. Context-based state (Auth, Theme, Notifications). Custom hooks for data fetching (`useResource`) and filtering (`useTableFilter`).

## Architecture

```
src/
├── main.jsx                    # Bootstrap
├── App.jsx                     # Route definitions
├── index.css                   # Global styles
├── api/client.js               # API layer
├── components/                 # 12 reusable components
├── context/                    # 3 contexts (auth, theme, notifications)
├── hooks/                      # 2 hooks (useResource, useTableFilter)
├── layout/                     # 5 layouts
├── pages/                      # 30+ pages (lazy-loaded)
│   ├── admin/ (17)
│   ├── warden/ (7)
│   ├── student/ (11)
│   ├── auth/ (1)
│   ├── caretaker/ (1)
│   ├── housekeeping/ (2)
│   ├── mess/ (5)
│   ├── parent/ (1)
│   ├── portal/ (1)
│   └── security/ (2)
├── routes/                     # 5 route files
└── utils/                      # 3 utility modules
```

---

## Routing & Role-Based Access

### Route Tree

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

    ADMIN --> AL[AdminLayout] --> ADR[AdminRoutes: 17 lazy pages]
    WARDEN --> WL[WardenLayout] --> WDR[WardenRoutes: 7 lazy pages]
    STUDENT --> SL[StudentLayout] --> SDR[StudentRoutes: 11 lazy pages]
    PORTALS --> PL[PortalLayout] --> PR[PortalRoutes: 1-5 pages each]
```

### ProtectedRoute (`routes/ProtectedRoute.jsx`)

```jsx
export default function ProtectedRoute({ roles }) {
  const { isAuthenticated, user } = useAuth()
  if (!isAuthenticated || !user) return <Navigate to="/login" replace />
  if (roles && !roles.includes(user.role)) return <Navigate to={HOME_FOR_ROLE[user.role] || '/login'} replace />
  return <Outlet />
}
```

### Role Mappings (`routes/navigation.jsx`)

| Role | Portal | Home Path |
|------|--------|-----------|
| admin | admin | /admin/dashboard |
| warden, chief_warden, deputy_warden, assistant_warden | warden | /warden/dashboard |
| student | student | /student/dashboard |
| caretaker | caretaker | /caretaker/dashboard |
| mess_manager | mess | /mess/dashboard |
| security | security | /security/dashboard |
| housekeeping | housekeeping | /housekeeping/dashboard |
| parent | parent | /parent/dashboard |

### Nav Config (`routes/navigation.jsx`)

```javascript
export const NAV = {
  admin: [
    { key: '/admin/dashboard', label: 'Dashboard', icon: <DashboardOutlined /> },
    { key: '/admin/hostels', label: 'Hostel Mgmt', icon: <HomeOutlined /> },
    // ... 17 items
  ],
  warden: [
    { key: '/warden/dashboard', label: 'Dashboard', icon: <DashboardOutlined /> },
    { key: '/warden/allocations', label: 'Allocations', icon: <FileDoneOutlined /> },
    // ... 7 items
  ],
  student: [
    { key: '/student/dashboard', label: 'Dashboard', icon: <DashboardOutlined /> },
    { key: '/student/profile', label: 'Profile', icon: <UserOutlined /> },
    // ... 11 items
  ],
  // ... portal navs
}
```

---

## State Management

### AuthContext (`context/AuthContext.jsx`)

**State:**
- `token` — JWT from localStorage
- `user` — User object from localStorage
- `sidebarOpen` — boolean from localStorage
- `isAuthenticated` — `!!token && !!user`

**Session validation:**
- `isSessionValid()`: token exists + `expiry > Date.now()`
- `SESSION_DURATION = 24h` (frontend) vs JWT 2h (backend) → **mismatch**
- Check on mount + every 60s → auto-logout

**Methods:**
- `login(token, user)`: stores token, expiry (now+24h), user
- `logout()`: calls `authApi.logout()` (fire-and-forget) + clears localStorage
- `toggleSidebar()`: persists to localStorage

### ThemeContext (`context/ThemeContext.jsx`)

- Dark/light mode toggle
- Persisted to localStorage
- Provides `mode`, `toggleTheme`

### NotificationsContext (`context/NotificationsContext.jsx`)

**State:**
- `items` — notification list
- `unreadCount` — filtered count
- `loadedForToken` — token fingerprint for cache invalidation

**Polling:**
- `POLL_INTERVAL = 30000` (30s)
- `refresh()`: GET /notifications, guards with `requestId` against stale responses
- On `visibilitychange` + focus → refresh
- On 401 → logout

**Methods:**
- `markAllRead()`: POST /notifications/read-all + local update
- `markRead(id)`: POST /notifications/:id/read + local update
- `addNotification(item)`: optimistic add (used by backend real-time? no — backend doesn't push)

---

## Data Fetching: useResource (`hooks/useResource.js`)

```javascript
export function useResource(path, { refreshIntervalMs = 0, refreshOnFocus = false }) {
  // Returns: { data, setData, loading, error, reload }
  // Features:
  // - requestVersion for dedup
  // - Auto polling via setInterval
  // - Focus/visibility refresh
  // - Response normalization: array or {items}
}
```

**Usage in pages:**
```javascript
const { data, loading, reload, error } = useResource('/student/leaves', {
  refreshIntervalMs: 5000,
  refreshOnFocus: true
})
```

**Page pattern (StudentDashboard.jsx):**
```javascript
useEffect(() => {
  let active = true, latestRequest = 0
  const load = async () => {
    const requestId = ++latestRequest
    try {
      const result = await resourceApi.get('/student/dashboard')
      if (active && requestId === latestRequest) { setData(result); setError(null) }
    } catch (e) {
      if (!active || requestId !== latestRequest) return
      if (e.status === 404) { setData(null); setError(null) }
      else setError(e)
    } finally {
      if (active && requestId === latestRequest) setLoading(false)
    }
  }
  const refreshIfVisible = () => { if (document.visibilityState === 'visible') void load() }
  void load()
  const intervalId = window.setInterval(refreshIfVisible, 5000)
  window.addEventListener('focus', refreshIfVisible)
  document.addEventListener('visibilitychange', refreshIfVisible)
  return () => { active = false; clearInterval(intervalId); removeEventListeners }
}, [])
```

---

## Page Inventory

### Admin Pages (`pages/admin/`)

| Page | Path | Description |
|------|------|-------------|
| Dashboard | `/admin/dashboard` | Stats, occupancy charts, hostel table |
| Hostels | `/admin/hostels` | List + create hostels |
| HostelDetail | `/admin/hostels/:id` | Rooms + wings for hostel |
| Rooms | `/admin/rooms` | List + filter + create rooms |
| RoomDetail | `/admin/rooms/:id` | Occupants + inventory |
| Allocations | `/admin/allocation` | Pipeline: tabs for statuses |
| WaitingList | `/admin/allocation/waitlist` | Waitlisted allocations |
| AllocationHistory | `/admin/allocation/history` | Historical allocations |
| Students | `/admin/students` | CRUD + room assignment |
| Wardens | `/admin/wardens` | CRUD wardens |
| EntryExit | `/admin/entry-exit` | Gate logs |
| Complaints | `/admin/complaints` | All complaints + actions |
| Inventory | `/admin/inventory` | Room inventory CRUD |
| Housekeeping | `/admin/housekeeping` | Tasks CRUD |
| Mess | `/admin/mess` | Menu, feedback, complaints, inspections |
| Wifi | `/admin/wifi` | Access points |
| Medical | `/admin/medical` | Dispensary + incidents |
| Committee | `/admin/committee` | Members + meetings |
| Reports | `/admin/reports` | System stats |
| AuditLogs | `/admin/audit-logs` | Filterable audit trail |
| Settings | `/admin/settings` | System config |
| NotificationsList | `/admin/notifications` | Notifications center |

### Warden Pages (`pages/warden/`)

| Page | Path | Description |
|------|------|-------------|
| WardenDashboard | `/warden/dashboard` | Hostel-scoped stats + charts |
| WardenAllocations | `/warden/allocations` | Scoped allocations + decisions |
| WardenRooms | `/warden/rooms` | Hostel rooms list |
| WardenStudents | `/warden/students` | Hostel students + room assign |
| Leaves | `/warden/leaves` | Leave/outpass decisions + activate/complete |
| WardenEntryExit | `/warden/entry-exit` | Scoped gate logs |
| WardenAttendance | `/warden/attendance` | Daily register + bulk upsert |
| WardenComplaints | `/warden/complaints` | Scoped complaints + actions |
| MessMenu | `/warden/mess-menu` | Read-only menu |

**Reused admin pages:** Notices (`/warden/notices`), Mess (`/warden/mess`), Notifications (`/warden/notifications`)

### Student Pages (`pages/student/`)

| Page | Path | Description |
|------|------|-------------|
| StudentDashboard | `/student/dashboard` | Personal stats + allocation + notices |
| StudentProfile | `/student/profile` | Profile view |
| AllocationApply | `/student/apply` | Hostel application form |
| MyAllocation | `/student/allocation` | Track application status |
| StudentLeave | `/student/leave` | Leave/outpass form + history (tabs) |
| StudentEntryExit | `/student/entry-exit` | Personal gate logs |
| StudentComplaints | `/student/complaints` | Submit + track complaints |
| StudentAttendance | `/student/attendance` | Attendance calendar |
| StudentNotices | `/student/notices` | Filtered notices |
| StudentMessMenu | `/student/mess-menu` | Weekly menu |
| StudentMessFeedback | `/student/mess-feedback` | Rating form + history |

### Portal Pages

| Portal | Pages |
|--------|-------|
| Caretaker | CaretakerDashboard |
| Housekeeping | HousekeepingDashboard, HousekeepingTasks |
| Mess | MessDashboard, MessComplaints, MessFeedback, MessInspections, MessMenuEdit |
| Parent | ParentDashboard |
| Security | SecurityDashboard, SecurityEntryExit |
| Portal | PortalComingSoon |

---

## Components

| Component | Purpose | Props |
|-----------|---------|-------|
| `Brand` | Sidebar logo (collapsible) | `collapsed` |
| `ConfirmDelete` | Popconfirm delete | `onConfirm`, `title`, `children` |
| `DataTable` | Ant Design Table wrapper | `rowKey`, `loading`, `dataSource`, `columns` |
| `EntityModal` | Create/edit modal | Reusable form modal |
| `ErrorBoundary` | React error boundary | Fallback UI |
| `Navbar` | Top bar: sidebar toggle, breadcrumb, theme, notifications, user menu | — |
| `NotificationsList` | Notifications page | — |
| `PageHeader` | Title + subtitle + actions | `title`, `subtitle`, `extra` |
| `PagePlaceholder` | Coming soon placeholder | `title`, `description` |
| `SidebarMenu` | Renders nav from config | — |
| `StatusTag` | Semantic status colors | `status` |
| `TableSearchBar` | Search input for tables | `query`, `onQuery`, `placeholder` |

---

## Layouts

| Layout | Used By |
|--------|---------|
| `AppLayout` | Base: Sidebar + Navbar + content outlet |
| `AdminLayout` | Admin routes (wraps AppLayout) |
| `WardenLayout` | Warden routes |
| `StudentLayout` | Student routes |
| `PortalLayout` | Portal routes (accepts `portal` prop) |

---

## Forms & Validation

All forms use Ant Design `Form.useForm()`:
- `StudentLeave`: Radio (LEAVE/OUTPASS) → DatePicker.RangePicker / RangePicker with showTime
- `AllocationApply`: Select multiple (max 3) + Radio group (room type)
- Validation: `Form.Item` rules (required, custom validators)

---

## Charts (Recharts)

- **Admin Dashboard**: Stacked bar (occupied/available per hostel)
- **Warden Dashboard**: Pie (complaints by status, leaves by status), Bar (block occupancy)
- **Colors**: `#04335C` (primary), `#1B8A6B`, `#E8A13A`, `#C0392B`, `#5A67D8`

---

## Styling

- **Ant Design theming**: `ConfigProvider` with custom token `{ colorPrimary: '#04335C', borderRadius: 6 }`
- **Dark mode**: `antdTheme.darkAlgorithm` vs `defaultAlgorithm`
- **Global CSS**: `index.css` (852 lines) — Ant Design overrides, layout, utility classes
- **Responsive**: Ant Design grid (`Row`/`Col` with `xs`/`sm`/`md`/`lg`)

---

## Error Handling

- **ErrorBoundary**: Catches render errors, shows fallback
- **API errors**: `apiFetch` throws `Error` with `.status` property
- **Page-level**: `useResource` returns `error` state; pages render `Alert` components
- **Auth errors**: 401 → `AuthContext.logout()` → redirect to login

---

## Build & Dev

| Command | Description |
|---------|-------------|
| `npm run dev` | Vite dev server (port 5173) with `/api` proxy |
| `npm run build` | `vite build` → `dist/` |
| `npm run preview` | Preview production build |
| `npm run lint` | `oxlint` |
| `npm run test` | `vitest run` (jsdom) |
| `npm run test:watch` | `vitest` |

---

## Deployment

- **Platform**: Vercel
- **Build**: `npm run build`
- **Output**: `dist/`
- **Env**: `VITE_API_URL` (e.g., `https://api.example.com/api`)
- **SPA fallback**: Vercel handles client-side routing

---

## Known Issues

| Issue | Impact |
|-------|--------|
| Session duration mismatch | Frontend 24h vs JWT 2h → frontend thinks valid when backend rejects |
| No request timeout | Hanging requests possible |
| No global loading state | Per-component only |
| Notifications polling only | 30s latency, no push |
| Date handling | `dayjs` + string dates from API; timezone edge cases |
| Lazy loading all pages | Initial load chunk per route (good for code splitting) |