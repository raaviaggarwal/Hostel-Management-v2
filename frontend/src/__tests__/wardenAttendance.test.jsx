import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import dayjs from 'dayjs'
import React from 'react'

const { resourceApi, requestData } = vi.hoisted(() => ({
  resourceApi: { get: vi.fn(), post: vi.fn(), put: vi.fn() },
  requestData: {
    blocks: [{ id: 1, name: 'A Wing', hostelId: 1 }],
    register: {
      records: [
        { studentId: 1, regNo: '231030101', name: 'Aarav Sharma', roomno: 'SH-01-101', status: 'present' },
        { studentId: 2, regNo: '231030102', name: 'Vivaan Gupta', roomno: 'SH-01-102', status: 'present' },
        { studentId: 3, regNo: '231030103', name: 'Advait Singh', roomno: 'SH-01-103', status: 'present' },
      ],
      date: '2026-01-15',
    },
  },
}))

vi.mock('../api/client', () => ({ resourceApi }))

vi.mock('../../hooks/useResource', () => ({
  useResource: (path) => ({
    data: path === '/blocks' ? requestData.blocks : path.startsWith('/warden/attendance/register') ? requestData.register.records : [],
    loading: false,
    reload: vi.fn(),
    error: null,
  }),
}))

vi.mock('../context/auth', () => ({
  useAuth: () => ({ user: { hostelId: 1, name: 'Test Warden' } }),
}))

vi.mock('../components/PageHeader', () => ({ default: () => null }))
vi.mock('../components/DataTable', () => ({
  default: ({ columns, dataSource }) => (
    <pre data-testid="datatable">
      {JSON.stringify(dataSource)}
    </pre>
  ),
}))
vi.mock('../components/TableSearchBar', () => ({ default: () => null }))
vi.mock('../hooks/useTableFilter', () => ({
  useTableFilter: (data) => ({ query: '', setQuery: vi.fn(), filtered: data }),
}))

const RadioButton = ({ value, children, ...props }) => (
  <button type="button" value={value} {...props}>{children}</button>
)

const RadioGroup = ({ value, onChange, children, ...props }) => (
  <div {...props} data-testid="radio-group">
    {React.Children.map(children, (child) =>
      React.cloneElement(child, {
        checked: child.props.value === value,
        onChange: (e) => onChange({ target: { value: child.props.value } }),
      })
    )}
  </div>
)

const Radio = Object.assign(({ children, ...props }) => <label {...props}>{children}</label>, {
  Group: RadioGroup,
  Button: RadioButton,
})

const TypographyText = ({ children, ...props }) => <span {...props}>{children}</span>
const Typography = Object.assign(({ children, ...props }) => <span {...props}>{children}</span>, {
  Text: TypographyText,
})

vi.mock('antd', () => {
  const Button = ({ children, onClick, loading, disabled, type, icon, 'aria-label': ariaLabel, ...props }) => (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || loading}
      data-testid={ariaLabel ? `btn-${ariaLabel}` : 'btn-save'}
      {...props}
    >
      {children}
    </button>
  )
  const DatePicker = ({ value, onChange, allowClear, ...props }) => (
    <input
      type="date"
      value={value?.format('YYYY-MM-DD')}
      onChange={(e) => onChange(e.target.value ? dayjs(e.target.value) : null)}
      {...props}
    />
  )
  const Select = ({ value, onChange, options, placeholder, allowClear, style, ...props }) => (
    <select
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value || undefined)}
      data-testid="block-select"
      {...props}
    >
      <option value="">{placeholder}</option>
      {options?.map((opt) => (
        <option key={opt.value} value={opt.value}>{opt.label}</option>
      ))}
    </select>
  )
  const Card = ({ children, title, style, loading, ...props }) => <div data-loading={loading} {...props}>{children}</div>
  const Space = ({ children, wrap, size, ...props }) => <div data-testid="space" {...props}>{children}</div>
  const Tag = ({ children, color, ...props }) => <span data-testid="tag" {...props}>{children}</span>
  const Alert = ({ children, action, ...props }) => <div data-testid="alert" {...props}>{children}{action}</div>
  const Modal = ({ open, onOk, onCancel, title, content, okText, cancelText, okDanger, children, ...props }) => (
    open ? (
      <div data-testid="confirm-modal" {...props}>
        <h3>{title}</h3>
        <p>{content}</p>
        <button onClick={onOk} data-testid="confirm-ok">{okText}</button>
        <button onClick={onCancel} data-testid="confirm-cancel">{cancelText}</button>
      </div>
    ) : null
  )
  const App = { useApp: () => ({ message: { success: vi.fn(), error: vi.fn() } }) }
  return {
    Alert,
    App,
    Button,
    Card,
    DatePicker,
    Modal,
    Radio,
    Select,
    Space,
    Tag,
    Typography,
  }
})
vi.mock('@ant-design/icons', () => ({
  SaveOutlined: () => <span data-testid="save-icon" />,
  SyncOutlined: () => <span data-testid="sync-icon" />,
}))

const { default: WardenAttendance } = await import('../pages/warden/WardenAttendance')

describe('WardenAttendance', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    resourceApi.get.mockResolvedValue(requestData.register)
    resourceApi.put.mockResolvedValue({ ok: true })
  })

  it('loads attendance register on mount', async () => {
    render(<WardenAttendance />)

    await screen.findByTestId('datatable', { timeout: 10000 })
    expect(screen.getByTestId('datatable')).toBeInTheDocument()
    const calls = resourceApi.get.mock.calls.map((c) => c[0])
    expect(calls).toContain('/blocks')
    expect(calls.some((c) => c.includes('/warden/attendance/register'))).toBe(true)
  })
})