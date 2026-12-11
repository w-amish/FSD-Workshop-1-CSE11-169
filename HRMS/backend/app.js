import express from 'express'
import session from 'express-session'
import { randomBytes } from 'node:crypto'
import { hashPassword, matches } from './auth.js'

function check(condition, message, status = 400) {
  if (!condition) throw Object.assign(new Error(message), { status })
}
function required(value, label) {
  check(typeof value === 'string' && value.trim() && value.length <= 500, 'Enter a valid ' + label)
  return value.trim()
}
function amount(value) {
  check(
    Number.isInteger(value) && value >= 0 && value <= 100000000,
    'Enter a whole amount between 0 and 100000000.',
  )
  return value
}
function date(value) {
  check(
    typeof value === 'string' &&
      /^[1-9]\d{3}-\d\d-\d\d$/.test(value) &&
      Number.isFinite(Date.parse(value)) &&
      new Date(value).toISOString().startsWith(value),
    'Invalid date.',
  )
  return value
}
function today() {
  return new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Kolkata' })
}
function find(rows, id) {
  const row = rows.find((item) => item._id === id)
  check(row, 'Record not found.', 404)
  return row
}

export function createApp(db) {
  const app = express()
  const api = express.Router()
  app.use('/api', api)
  api.use(express.json())
  api.use(
    session({
      secret: randomBytes(32).toString('hex'),
      resave: false,
      saveUninitialized: false,
      cookie: { httpOnly: true, sameSite: 'strict', maxAge: 8 * 3600000 },
    }),
  )

  // Run one write at a time so simultaneous requests cannot both pass a duplicate check.
  let lastWrite = Promise.resolve()
  api.use(async (req, res, next) => {
    res.set('Cache-Control', 'no-store')
    if (req.method !== 'GET') {
      const previous = lastWrite
      lastWrite = new Promise((resolve) => res.once('close', resolve))
      await previous
    }
    req.body ??= {}
    req.people = await db.all('employees')
    req.user = req.people.find((p) => p._id === req.session.userId && p.active)
    next()
  })

  api.get('/auth/me', (req, res) =>
    res.json({
      setup: !req.people.length,
      userId: req.user?._id,
      today: today(),
    }),
  )
  api.post('/auth/login', async (req, res) => {
    const email = required(req.body.email, 'email').toLowerCase()
    const person = req.people.find((p) => p.active && p.email === email)
    check(
      person &&
        typeof req.body.password === 'string' &&
        (await matches(req.body.password, person.passwordHash)),
      'Check your email and password or contact HR.',
      401,
    )
    req.session.regenerate((error) => {
      if (error) return res.sendStatus(500)
      req.session.userId = person._id
      res.sendStatus(204)
    })
  })
  api.post('/auth/logout', (req, res) => req.session.destroy(() => res.sendStatus(204)))

  async function savePerson(req, res) {
    const first = !req.people.length
    check(first || req.user?.role === 'Admin', 'Admin access required.', 403)
    const old = req.params.id ? find(req.people, req.params.id) : {}
    const b = { ...old, ...req.body }
    const email = required(b.email, 'email').toLowerCase()
    check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), 'Invalid email.')
    check(
      !req.people.some((p) => p.email === email && p._id !== old._id),
      'Email already registered.',
      409,
    )
    const role = first ? 'Admin' : b.role || 'Employee'
    check(['Admin', 'Manager', 'Employee'].includes(role), 'Invalid role.')
    const active = b.active ?? true
    check(typeof active === 'boolean', 'Invalid status.')
    if (req.user && old._id === req.user._id)
      check(active && role === 'Admin', 'Keep your own admin access.')
    const departments = await db.all('departments')
    if (b.department) find(departments, b.department)
    if (old._id && departments.some((d) => d.manager === old._id)) {
      check(active && role === 'Manager', 'Reassign the department manager first.')
    }
    let passwordHash = old.passwordHash
    if (!passwordHash || b.password) {
      check(
        typeof b.password === 'string' && b.password.length >= 8 && b.password.length <= 128,
        'Use 8 to 128 password characters.',
      )
      passwordHash = await hashPassword(b.password)
    }
    const id = await db.save('employees', {
      _id: old._id,
      name: required(b.name, 'name'),
      email,
      passwordHash,
      role,
      active,
      department: b.department || '',
      designation: required(b.designation || role, 'designation'),
      phone: b.phone ? required(b.phone, 'phone') : '',
      salary: amount(b.salary ?? 0),
      joiningDate: date(b.joiningDate || today()),
    })
    res.json({ id })
  }
  api.post('/auth/register', savePerson)
  api.use((req, res, next) => {
    check(req.user, 'Please sign in.', 401)
    req.admin = req.user.role === 'Admin'
    next()
  })
  function admin(req, res, next) {
    check(req.admin, 'Admin access required.', 403)
    next()
  }
  async function team(req) {
    if (req.admin) return req.people
    const departments = await db.all('departments')
    const managed = departments.filter((d) => d.manager === req.user._id).map((d) => d._id)
    return req.people.filter((p) => p._id === req.user._id || managed.includes(p.department))
  }
  api.get('/employees', async (req, res) => {
    const people = await team(req)
    res.json(
      people.map(({ passwordHash, salary, ...person }) =>
        req.admin || person._id === req.user._id ? { ...person, salary } : person,
      ),
    )
  })
  api.post('/employees', admin, savePerson)
  api.put('/employees/:id', admin, savePerson)
  api.delete('/employees/:id', admin, async (req, res) => {
    const id = find(req.people, req.params.id)._id
    check(id !== req.user._id, 'You cannot delete yourself.')
    check(
      !(await db.all('departments')).some((d) => d.manager === id),
      'Reassign the manager first.',
    )
    for (const name of ['attendance', 'leaves', 'payroll']) {
      check(
        !(await db.all(name)).some((row) => row.employee === id),
        'This employee has history. Mark them inactive instead.',
      )
    }
    await db.remove('employees', id)
    res.sendStatus(204)
  })
  api.get('/departments', async (req, res) => {
    const rows = await db.all('departments')
    res.json(
      rows.filter((d) => req.admin || d.manager === req.user._id || d._id === req.user.department),
    )
  })
  async function saveDepartment(req, res) {
    const rows = await db.all('departments')
    const id = req.params.id
    if (id) find(rows, id)
    const name = required(req.body.name, 'department name')
    check(
      !rows.some((d) => d._id !== id && d.name.toLowerCase() === name.toLowerCase()),
      'Department already exists.',
    )
    const manager = req.body.manager || ''
    if (manager) {
      const person = find(req.people, manager)
      check(person.active && person.role === 'Manager', 'Choose an active manager.')
    }
    const description = req.body.description ? required(req.body.description, 'description') : ''
    res.json({ id: await db.save('departments', { _id: id, name, manager, description }) })
  }
  api.post('/departments', admin, saveDepartment)
  api.put('/departments/:id', admin, saveDepartment)

  for (const name of ['attendance', 'leaves', 'payroll']) {
    api.get('/' + name, async (req, res) => {
      const people = name === 'payroll' && !req.admin ? [req.user] : await team(req)
      const ids = people.map((p) => p._id)
      res.json((await db.all(name)).filter((row) => ids.includes(row.employee)))
    })
  }
  api.post('/attendance/checkin', async (req, res) => {
    const employee = req.user._id
    const rows = await db.all('attendance')
    check(
      !rows.some((r) => r.employee === employee && (r.date === today() || !r.checkOut)),
      'Already checked in.',
    )
    await db.save('attendance', {
      employee,
      date: today(),
      checkIn: new Date().toISOString(),
      hours: 0,
    })
    res.sendStatus(201)
  })
  api.post('/attendance/checkout', async (req, res) => {
    const row = (await db.all('attendance')).find((r) => r.employee === req.user._id && !r.checkOut)
    check(row, 'Check in first.')
    row.checkOut = new Date().toISOString()
    row.hours = Number(((Date.parse(row.checkOut) - Date.parse(row.checkIn)) / 3600000).toFixed(2))
    await db.save('attendance', row)
    res.sendStatus(204)
  })

  api.post('/leaves', async (req, res) => {
    const { type, start, end, reason } = req.body
    check(['Casual', 'Sick', 'Earned'].includes(type), 'Invalid leave type.')
    date(start)
    date(end)
    check(
      start <= end && start.slice(0, 4) === end.slice(0, 4),
      'Choose an ordered range in one year.',
    )
    const employee = req.user._id
    const rows = (await db.all('leaves')).filter(
      (l) => l.employee === employee && l.status !== 'Rejected',
    )
    check(!rows.some((l) => l.start <= end && l.end >= start), 'Overlapping leave request.')
    const days = (Date.parse(end) - Date.parse(start)) / 86400000 + 1
    const used = rows
      .filter((l) => l.start.slice(0, 4) === start.slice(0, 4))
      .reduce((sum, l) => sum + l.days, 0)
    check(used + days <= 24, 'Annual leave allowance exceeded.')
    await db.save('leaves', {
      employee,
      type,
      start,
      end,
      days,
      reason: required(reason, 'reason'),
      status: 'Pending',
    })
    res.sendStatus(201)
  })
  api.put('/leaves/:id/status', async (req, res) => {
    const row = find(await db.all('leaves'), req.params.id)
    const allowed = (await team(req)).some((p) => p._id === row.employee)
    check(
      allowed && row.employee !== req.user._id,
      'Only another admin or your manager may decide.',
      403,
    )
    check(
      row.status === 'Pending' && ['Approved', 'Rejected'].includes(req.body.status),
      'Invalid leave decision.',
    )
    row.status = req.body.status
    await db.save('leaves', row)
    res.sendStatus(204)
  })

  api.post('/payroll', admin, async (req, res) => {
    const { employee, month, allowances, deductions } = req.body
    const person = find(req.people, employee)
    date(month + '-01')
    const basic = person.salary
    const net = basic + amount(allowances) - amount(deductions)
    check(person.active && net >= 0, 'Check employee status and deductions.')
    const rows = await db.all('payroll')
    check(
      !rows.some((r) => r.employee === employee && r.month === month),
      'Slip already issued.',
      409,
    )
    await db.save('payroll', { employee, month, basic, allowances, deductions, net })
    res.sendStatus(201)
  })
  api.use((error, req, res, next) => {
    if (!error.status) console.error(error)
    res
      .status(error.status || 500)
      .json({ message: error.status ? error.message : 'Unable to complete request.' })
  })
  return app
}
