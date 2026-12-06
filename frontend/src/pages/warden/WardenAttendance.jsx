import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Alert, App as AntApp, Button, Card, DatePicker, Modal, Radio, Select, Space, Tag, Typography } from 'antd'
import { SaveOutlined, SyncOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { apiFetch, resourceApi } from '../../api/client'
import { useAuth } from '../../context/auth'
import { useTableFilter } from '../../hooks/useTableFilter'
import { useResource } from '../../hooks/useResource'
import PageHeader from '../../components/PageHeader'
import DataTable from '../../components/DataTable'
import TableSearchBar from '../../components/TableSearchBar'

export default function WardenAttendance() {
  const { message } = AntApp.useApp()
  const { user } = useAuth()
  const { data: blocks } = useResource('/blocks')

  const [date, setDate] = useState(dayjs())
  const [blockId, setBlockId] = useState(undefined)
  const [saving, setSaving] = useState(false)
  const [records, setRecords] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [localEdits, setLocalEdits] = useState({})
  const [refreshConfirmOpen, setRefreshConfirmOpen] = useState(false)

  const requestCounter = useRef(0)
  const abortControllerRef = useRef(null)

  const dateStr = date.format('YYYY-MM-DD')

  const hostelBlocks = useMemo(
    () => blocks.filter((b) => String(b.hostelId) === String(user?.hostelId)),
    [blocks, user]
  )

  const attendancePath = `/warden/attendance/register?date=${dateStr}${blockId ? `&blockId=${blockId}` : ''}`

  const fetchAttendance = useCallback(async () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
    }
    const controller = new AbortController()
    abortControllerRef.current = controller

    const currentRequestId = ++requestCounter.current
    setLoading(true)
    setError(null)

    try {
      const result = await resourceApi.get(attendancePath, { signal: controller.signal })
      if (controller.signal.aborted) return
      if (currentRequestId !== requestCounter.current) return

      setRecords(result.records || [])
    } catch (err) {
      if (controller.signal.aborted) return
      if (currentRequestId !== requestCounter.current) return
      if (err.name === 'AbortError') return
      setError(err)
    } finally {
      if (currentRequestId === requestCounter.current && !controller.signal.aborted) {
        setLoading(false)
      }
    }
  }, [attendancePath])

  useEffect(() => {
    let active = true
    let intervalId = null

    const refreshIfVisible = () => {
      if (document.visibilityState === 'visible' && active) {
        void fetchAttendance()
      }
    }

    void fetchAttendance()
    intervalId = window.setInterval(refreshIfVisible, 5000)
    window.addEventListener('focus', refreshIfVisible)
    document.addEventListener('visibilitychange', refreshIfVisible)

    return () => {
      active = false
      if (intervalId) window.clearInterval(intervalId)
      window.removeEventListener('focus', refreshIfVisible)
      document.removeEventListener('visibilitychange', refreshIfVisible)
      if (abortControllerRef.current) {
        abortControllerRef.current.abort()
      }
    }
  }, [fetchAttendance])

  const handleDateChange = useCallback((d) => {
    if (d) {
      if (Object.keys(localEdits).length > 0) {
        setLocalEdits({})
      }
      setDate(d)
    }
  }, [localEdits])

  const handleBlockChange = useCallback((bId) => {
    if (Object.keys(localEdits).length > 0) {
      setLocalEdits({})
    }
    setBlockId(bId)
  }, [localEdits])

  const reload = useCallback(() => {
    if (Object.keys(localEdits).length > 0) {
      setRefreshConfirmOpen(true)
    } else {
      void fetchAttendance()
    }
  }, [fetchAttendance, localEdits])

  const confirmRefresh = useCallback(() => {
    setRefreshConfirmOpen(false)
    setLocalEdits({})
    void fetchAttendance()
  }, [fetchAttendance])

  const cancelRefresh = useCallback(() => {
    setRefreshConfirmOpen(false)
  }, [])

  const mergedRecords = useMemo(
    () => records.map((r) => ({
      ...r,
      status: localEdits[r.studentId] ?? r.status,
    })),
    [records, localEdits]
  )

  const { query, setQuery, filtered } = useTableFilter(mergedRecords, ['regNo', 'name'])

  const setStatus = useCallback((studentId, status) => {
    setLocalEdits((prev) => ({ ...prev, [studentId]: status }))
  }, [])

  const save = async () => {
    const snapshotDate = dateStr
    const snapshotRecords = mergedRecords

    setSaving(true)
    try {
      const payloadRecords = snapshotRecords.map((r) => ({
        studentId: r.studentId,
        status: r.status,
      }))
      await apiFetch('/warden/attendance/register', {
        method: 'PUT',
        body: JSON.stringify({ date: snapshotDate, records: payloadRecords }),
      })
      message.success('Attendance saved')
      setLocalEdits({})
      void fetchAttendance()
    } catch (err) {
      message.error(err.message)
    } finally {
      setSaving(false)
    }
  }

  const counts = useMemo(
    () => ({
      present: mergedRecords.filter((r) => r.status === 'present').length,
      absent: mergedRecords.filter((r) => r.status === 'absent').length,
      leave: mergedRecords.filter((r) => r.status === 'leave').length,
    }),
    [mergedRecords]
  )

  const columns = [
    { title: 'Reg No', dataIndex: 'regNo' },
    { title: 'Name', dataIndex: 'name' },
    { title: 'Room', dataIndex: 'roomno' },
    {
      title: 'Status',
      dataIndex: 'status',
      render: (status, record) => (
        <Radio.Group value={status} onChange={(e) => setStatus(record.studentId, e.target.value)}>
          <Radio.Button value="present">Present</Radio.Button>
          <Radio.Button value="absent">Absent</Radio.Button>
          <Radio.Button value="leave">Leave</Radio.Button>
        </Radio.Group>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        title="Attendance"
        subtitle="Mark daily attendance for students in your hostel."
        extra={
          <Space>
            <Button
              type="primary"
              icon={<SaveOutlined />}
              loading={saving}
              disabled={loading || !!error}
              onClick={save}
            >
              Save Attendance
            </Button>
            <Button
              icon={<SyncOutlined />}
              loading={loading}
              onClick={reload}
              disabled={loading}
              aria-label="Refresh attendance"
            />
          </Space>
        }
      />

      {error && (
        <Alert
          type="error"
          showIcon
          message="Unable to load attendance"
          description={error.message || 'The latest attendance data could not be loaded.'}
          action={
            <Button size="small" onClick={reload}>
              Retry
            </Button>
          }
          style={{ marginBottom: 16 }}
        />
      )}

      <Card style={{ marginBottom: 16 }}>
        <Space wrap>
          <DatePicker value={date} onChange={handleDateChange} allowClear={false} />
          <Select
            placeholder="All blocks"
            allowClear
            style={{ width: 200 }}
            value={blockId}
            onChange={handleBlockChange}
            options={hostelBlocks.map((b) => ({ label: b.name, value: b.id }))}
          />
          <Typography.Text type="secondary">
            Present: <Tag color="green">{counts.present}</Tag>
            Absent: <Tag color="red">{counts.absent}</Tag>
            Leave: <Tag color="blue">{counts.leave}</Tag>
          </Typography.Text>
        </Space>
      </Card>

      <Card>
        <TableSearchBar query={query} onQuery={setQuery} placeholder="Search..." />
        <DataTable
          rowKey="studentId"
          loading={loading}
          dataSource={filtered}
          columns={columns}
          pagination={false}
        />
      </Card>

      <Modal
        open={refreshConfirmOpen}
        onOk={confirmRefresh}
        onCancel={cancelRefresh}
        title="Discard unsaved changes?"
        content="You have unsaved attendance edits. Refreshing will discard them. Are you sure?"
        okText="Discard and refresh"
        cancelText="Keep editing"
        okDanger
      />
    </>
  )
}
