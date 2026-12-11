import test from 'node:test'
import assert from 'node:assert/strict'
import { createApp } from './app.js'
import { openDatabase } from './database.js'

test('HR workflows and role permissions with temporary data', async (t) => {
  const server = createApp(await openDatabase()).listen(0, '127.0.0.1')
  t.after(() => server.close())
  await new Promise((resolve) => server.once('listening', resolve))
  const url = 'http://127.0.0.1:' + server.address().port + '/api/'
  function client() {
    let cookie = ''
    return async (path, body, expected = 200, method = body ? 'POST' : 'GET') => {
      const response = await fetch(url + path, {
        method,
        headers: { cookie, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (response.headers.has('set-cookie'))
        cookie = response.headers.get('set-cookie').split(';')[0]
      const text = await response.text()
      assert.equal(response.status, expected, path + ' ' + text)
      if (text.startsWith('{') || text.startsWith('[')) return JSON.parse(text)
    }
  }
  const admin = client(),
    manager = client(),
    employee = client()
  const credentials = (name) => ({ name, email: name + '@example.org', password: 'test-only-123' })
  await employee('employees', undefined, 401)
  await admin('auth/register', credentials('HR'))
  await employee('auth/register', credentials('Other'), 403)
  await admin('auth/login', credentials('HR'), 204)
  const lead = await admin('employees', { ...credentials('Lead'), role: 'Manager' })
  const dept = await admin('departments', { name: 'Sales', manager: lead.id })
  const worker = await admin('employees', {
    ...credentials('Worker'),
    department: dept.id,
    salary: 20000,
  })
  await manager('auth/login', credentials('Lead'), 204)
  await employee('auth/login', credentials('Worker'), 204)
  const team = await manager('employees')
  assert.equal(team.length, 2)
  assert.equal(team.find((p) => p._id === worker.id).salary, undefined)
  assert.equal((await employee('employees')).length, 1)
  assert.ok(!JSON.stringify(team).includes('passwordHash'))
  await employee('employees', credentials('Other'), 403)
  await employee('attendance/checkout', {}, 400)
  await employee('attendance/checkin', {}, 201)
  await employee('attendance/checkin', {}, 400)
  await employee('attendance/checkout', {}, 204)
  assert.ok((await admin('attendance'))[0].checkOut)
  const leave = { type: 'Sick', start: '2026-12-10', end: '2026-12-12', reason: 'Rest' }
  await employee('leaves', leave, 201)
  await employee('leaves', leave, 400)
  const request = (await manager('leaves'))[0]
  assert.equal(request.days, 3)
  const path = 'leaves/' + request._id + '/status'
  await employee(path, { status: 'Approved' }, 403, 'PUT')
  await manager(path, { status: 'Approved' }, 204, 'PUT')
  assert.equal((await employee('leaves'))[0].status, 'Approved')
  const pay = { month: '2026-12', employee: worker.id, allowances: 1500, deductions: 300 }
  await manager('payroll', pay, 403)
  await admin('payroll', pay, 201)
  await admin('payroll', pay, 409)
  assert.equal((await employee('payroll'))[0].net, 21200)
  assert.equal((await manager('payroll')).length, 0)
  await admin('employees/' + worker.id, undefined, 400, 'DELETE')
  await admin('employees/' + worker.id, { active: false }, 200, 'PUT')
  await employee('employees', undefined, 401)
  const extra = await admin('employees', credentials('Other'))
  await admin('employees/' + extra.id, undefined, 204, 'DELETE')
  await admin('auth/logout', {}, 204)
  await admin('employees', undefined, 401)
})
