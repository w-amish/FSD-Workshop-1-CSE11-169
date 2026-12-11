import React, { useState } from 'react'
import { Users, Clock3, CalendarDays, Wallet } from 'lucide-react'
import { Form, Field, Table, money, person, total, options } from './components'

function Bars({ title, values }) {
  const max = Math.max(1, ...values.map((v) => v[1]))
  return (
    <section className="panel">
      <h4>{title}</h4>
      {values.map(([label, count]) => (
        <div className="bar" key={label}>
          <span>{label}</span>
          <div>
            <div style={{ width: (count / max) * 100 + '%' }} />
          </div>
          <b>{count}</b>
        </div>
      ))}
    </section>
  )
}

export function Dashboard({
  employees,
  departments,
  attendance,
  leaves,
  payroll,
  today,
  me,
  admin,
}) {
  const active = employees.filter((p) => p.active)
  const present = active.filter((p) =>
    attendance.some((r) => r.employee === p._id && r.date === today),
  )
  const payrollMonth = payroll.filter((r) => r.month === today.slice(0, 7))
  const stats = [
    ['Active employees', active.length, Users],
    ['Present today', present.length, Clock3],
    ['Pending leave', leaves.filter((l) => l.status === 'Pending').length, CalendarDays],
    [admin ? 'Monthly payroll' : 'My monthly pay', money(total(payrollMonth, 'net')), Wallet],
  ]
  return (
    <>
      <div className="welcome">
        <h3>Hello, {me.name.split(' ')[0]}</h3>
        <span>
          {admin ? 'Company overview' : me.role === 'Manager' ? 'Team overview' : 'Your overview'} ·{' '}
          {today.slice(0, 7)}
        </span>
      </div>
      <div className="stats">
        {stats.map(([title, n, Icon]) => (
          <section className="panel" key={title}>
            <Icon />
            <small>{title}</small>
            <strong>{n}</strong>
          </section>
        ))}
      </div>
      <div className="charts">
        <Bars
          title="Today's attendance"
          values={[
            ['Present', present.length],
            ['Absent', active.length - present.length],
          ]}
        />
        <Bars
          title="Active employees by department"
          values={[...departments, { _id: '', name: 'Unassigned' }].map((d) => [
            d.name,
            active.filter((p) => p.department === d._id).length,
          ])}
        />
      </div>
    </>
  )
}

export function People({ employees, departments, admin, me, today, save }) {
  const [edit, setEdit] = useState(null)
  const [search, setSearch] = useState('')
  const [department, setDepartment] = useState('all')
  const rows = employees.filter(
    (p) =>
      (department === 'all' || department === p.department) &&
      [p.name, p.email, p.designation].join(' ').toLowerCase().includes(search.toLowerCase()),
  )
  function submit(values) {
    values.active = values.active === 'Active'
    return edit._id ? save('/employees/' + edit._id, values, 'put') : save('/employees', values)
  }
  return (
    <>
      <div className="toolbar">
        <input
          placeholder="Search employees"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select aria-label="Department" onChange={(e) => setDepartment(e.target.value)}>
          <option value="all">All departments</option>
          <option value="">Unassigned</option>
          {options(departments)}
        </select>
        {admin && (
          <button className="primary" onClick={() => setEdit({})}>
            + Add employee
          </button>
        )}
      </div>
      {edit && (
        <Form
          key={edit._id || 'new'}
          title={edit._id ? 'Edit employee' : 'New employee'}
          onSave={submit}
          close={() => setEdit(null)}
        >
          <Field label="Full name" name="name" value={edit.name} />
          <Field label="Email" name="email" type="email" value={edit.email} />
          <Field
            label={edit._id ? 'New password (optional)' : 'Password (8+ characters)'}
            name="password"
            type="password"
            optional={!!edit._id}
          />
          <Field label="Phone" name="phone" optional value={edit.phone} />
          <Field label="Role" name="role" value={edit.role}>
            <option>Employee</option>
            <option>Manager</option>
            <option>Admin</option>
          </Field>
          <Field label="Department" name="department" optional value={edit.department}>
            <option value="">Unassigned</option>
            {options(departments)}
          </Field>
          <Field label="Designation" name="designation" value={edit.designation} />
          <Field
            label="Joining date"
            name="joiningDate"
            type="date"
            value={edit.joiningDate || today}
          />
          <Field
            label="Monthly basic pay (₹)"
            name="salary"
            type="number"
            value={edit.salary ?? 0}
          />
          <Field label="Status" name="active" value={edit.active === false ? 'Inactive' : 'Active'}>
            <option>Active</option>
            <option>Inactive</option>
          </Field>
        </Form>
      )}
      <Table
        head={['Employee', 'Department', 'Designation', 'Status', 'Profile']}
        rows={rows.map((p) => [
          <>
            <b>{p.name}</b>
            <small>{p.email}</small>
          </>,
          person(departments, p.department),
          p.designation,
          <span className={p.active ? 'good' : ''}>{p.active ? 'Active' : 'Inactive'}</span>,
          <details>
            <summary>View</summary>
            {p.role} · {p.phone || 'No phone'}
            <br />
            Joined {p.joiningDate}
            {p.salary !== undefined && <div>Basic pay {money(p.salary)}</div>}
            {admin && (
              <>
                <button onClick={() => setEdit(p)}>Edit</button>
                {p._id !== me._id && (
                  <button
                    onClick={async () => {
                      if (
                        confirm('Delete ' + p.name + '?') &&
                        (await save('/employees/' + p._id, null, 'delete'))
                      )
                        setEdit(null)
                    }}
                  >
                    Delete
                  </button>
                )}
              </>
            )}
          </details>,
        ])}
      />
    </>
  )
}

export function Departments({ departments, employees, save }) {
  const [edit, setEdit] = useState(null)
  const managers = employees.filter((p) => p.active && p.role === 'Manager')
  return (
    <>
      <button className="primary mb-3" onClick={() => setEdit({})}>
        + Add department
      </button>
      {edit && (
        <Form
          key={edit._id || 'new'}
          title="Department details"
          close={() => setEdit(null)}
          onSave={(v) =>
            edit._id ? save('/departments/' + edit._id, v, 'put') : save('/departments', v)
          }
        >
          <Field label="Name" name="name" value={edit.name} />
          <Field label="Description" name="description" optional value={edit.description} />
          <Field label="Manager" name="manager" optional value={edit.manager}>
            <option value="">Unassigned</option>
            {options(managers)}
          </Field>
        </Form>
      )}
      <Table
        head={['Department', 'Manager', 'Members', 'Actions']}
        rows={departments.map((d) => [
          <>
            <b>{d.name}</b>
            <small>{d.description}</small>
          </>,
          person(employees, d.manager),
          employees
            .filter((p) => p.department === d._id)
            .map((p) => p.name)
            .join(', ') || '—',
          <button onClick={() => setEdit(d)}>Edit</button>,
        ])}
      />
    </>
  )
}

function time(value) {
  return value ? new Date(value).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' }) : '—'
}
export function Attendance({ attendance, employees, today, me, save }) {
  const [month, setMonth] = useState(today.slice(0, 7))
  const mine = attendance.filter((r) => r.employee === me._id)
  const open = mine.some((r) => !r.checkOut)
  const rows = attendance
    .filter((r) => r.date.startsWith(month))
    .sort((a, b) => b.date.localeCompare(a.date))
  return (
    <>
      <div className="toolbar">
        <input
          aria-label="Report month"
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
        />
        <button
          className="primary"
          disabled={!open && mine.some((r) => r.date === today)}
          onClick={() => save('/attendance/' + (open ? 'checkout' : 'checkin'))}
        >
          {open ? 'Check out' : mine.some((r) => r.date === today) ? 'Day complete' : 'Check in'}
        </button>
      </div>
      <h4>Monthly report</h4>
      <Table
        head={['Employee', 'Days present', 'Hours worked']}
        rows={employees.map((p) => {
          const records = rows.filter((r) => r.employee === p._id)
          return [p.name, records.length, total(records, 'hours').toFixed(2)]
        })}
      />
      <h4 className="mt-4">Attendance history (IST)</h4>
      <Table
        head={['Date', 'Employee', 'Check in', 'Check out', 'Hours']}
        rows={rows.map((r) => [
          r.date,
          person(employees, r.employee),
          time(r.checkIn),
          time(r.checkOut),
          r.checkOut ? r.hours : '—',
        ])}
      />
    </>
  )
}

export function Leave({ leaves, me, employees, today, save }) {
  const [adding, setAdding] = useState(false)
  const reserved = leaves.filter(
    (l) =>
      l.employee === me._id && l.start.startsWith(today.slice(0, 4)) && l.status !== 'Rejected',
  )
  return (
    <>
      <div className="toolbar">
        <b>{24 - total(reserved, 'days')} of 24 days available this year</b>
        <button className="primary" onClick={() => setAdding(true)}>
          + Request leave
        </button>
      </div>
      {adding && (
        <Form
          title="Request leave"
          onSave={(v) => save('/leaves', v)}
          close={() => setAdding(false)}
        >
          <Field label="Type" name="type">
            <option>Casual</option>
            <option>Sick</option>
            <option>Earned</option>
          </Field>
          <Field label="Start" name="start" type="date" value={today} />
          <Field label="End" name="end" type="date" value={today} />
          <Field label="Reason" name="reason" />
        </Form>
      )}
      <Table
        head={['Employee', 'Leave', 'Dates', 'Reason', 'Status']}
        rows={leaves.map((l) => [
          person(employees, l.employee),
          l.type,
          l.start + ' – ' + l.end,
          l.reason,
          l.status === 'Pending' && l.employee !== me._id
            ? ['Approved', 'Rejected'].map((status) => (
                <button
                  key={status}
                  onClick={() => save('/leaves/' + l._id + '/status', { status }, 'put')}
                >
                  {status === 'Approved' ? 'Approve' : 'Reject'}
                </button>
              ))
            : l.status,
        ])}
      />
    </>
  )
}

export function Payroll({ payroll, employees, admin, today, save }) {
  const [adding, setAdding] = useState(false)
  const [slip, setSlip] = useState(null)
  if (slip)
    return (
      <section className="panel">
        <h3>Salary slip · {slip.month}</h3>
        <p>{person(employees, slip.employee)}</p>
        <p>Basic pay {money(slip.basic)}</p>
        <p>Allowances {money(slip.allowances)}</p>
        <p>Deductions {money(slip.deductions)}</p>
        <h4>Net pay {money(slip.net)}</h4>
        <button onClick={() => window.print()}>Print / Save PDF</button>{' '}
        <button onClick={() => setSlip(null)}>Back</button>
      </section>
    )
  return (
    <>
      {admin && (
        <button className="primary mb-3" onClick={() => setAdding(true)}>
          + Generate salary slip
        </button>
      )}
      {adding && (
        <Form
          title="Monthly salary slip"
          close={() => setAdding(false)}
          onSave={(v) => save('/payroll', v)}
        >
          <Field label="Employee" name="employee">
            <option value="">Choose employee</option>
            {options(employees.filter((p) => p.active))}
          </Field>
          <Field label="Month" type="month" name="month" value={today.slice(0, 7)} />
          <Field label="Allowances (₹)" type="number" name="allowances" value={0} />
          <Field label="Deductions (₹)" type="number" name="deductions" value={0} />
        </Form>
      )}
      <Table
        head={['Month', 'Employee', 'Basic', 'Allowances', 'Deductions', 'Net pay', 'Slip']}
        rows={payroll.map((p) => [
          p.month,
          person(employees, p.employee),
          money(p.basic),
          money(p.allowances),
          money(p.deductions),
          money(p.net),
          <button onClick={() => setSlip(p)}>View slip</button>,
        ])}
      />
    </>
  )
}
