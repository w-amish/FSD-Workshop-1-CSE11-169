import React, { useState, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, NavLink, Routes, Route, Navigate } from 'react-router-dom'
import axios from 'axios'
import {
  Layers,
  LayoutDashboard,
  Users,
  Building2,
  Clock3,
  CalendarDays,
  Wallet,
  LogOut,
  UserRound,
  ArrowRight,
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
} from 'lucide-react'
import { Dashboard, People, Departments, Attendance, Leave, Payroll } from './pages'
import 'bootstrap/dist/css/bootstrap.min.css'
import '@fontsource-variable/manrope'
import './style.css'

const api = axios.create({ baseURL: '/api' })
function Logo() {
  return (
    <div className="logo">
      <span>
        <Layers size={24} />
      </span>
      PeopleDesk
    </div>
  )
}

function Login({ setup, submit }) {
  const [show, setShow] = useState(false)
  return (
    <main className="login">
      <section className="art">
        <Logo />
        <div>
          <h1>
            People first.
            <br />
            Every day.
          </h1>
          <p>One place for your team, time and pay.</p>
        </div>
      </section>
      <section className="entry">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            submit(Object.fromEntries(new FormData(e.target)))
          }}
        >
          <Logo />
          <h2>{setup ? 'Create your account' : 'Welcome back'}</h2>
          <p>
            {setup
              ? 'Set up the first administrator for your workspace.'
              : 'Sign in to your PeopleDesk workspace.'}
          </p>
          {setup && (
            <label>
              Full name
              <div>
                <UserRound />
                <input name="name" placeholder="Your full name" required autoComplete="name" />
              </div>
            </label>
          )}
          <label>
            Email address
            <div>
              <Mail />
              <input
                name="email"
                type="email"
                required
                placeholder="you@company.com"
                autoComplete="username"
              />
            </div>
          </label>
          <label>
            Password
            <div>
              <LockKeyhole />
              <input
                name="password"
                required
                minLength="8"
                maxLength="128"
                type={show ? 'text' : 'password'}
                placeholder={setup ? 'At least 8 characters' : 'Enter your password'}
                autoComplete={setup ? 'new-password' : 'current-password'}
              />
              <button
                type="button"
                aria-label="Toggle password visibility"
                onClick={() => setShow(!show)}
              >
                {show ? <EyeOff /> : <Eye />}
              </button>
            </div>
          </label>
          <button className="primary">
            {setup ? 'Create admin account' : 'Sign in'} <ArrowRight size={19} />
          </button>
        </form>
      </section>
    </main>
  )
}

function App() {
  const [data, setData] = useState()
  const [error, setError] = useState('')
  async function load() {
    const { data: session } = await api.get('/auth/me')
    if (!session.userId) return setData(session)
    const names = ['employees', 'departments', 'attendance', 'leaves', 'payroll']
    await Promise.all(
      names.map(async (name) => {
        session[name] = (await api.get('/' + name)).data
      }),
    )
    session.me = session.employees.find((p) => p._id === session.userId)
    session.admin = session.me.role === 'Admin'
    setData(session)
  }
  function report(err) {
    if (err.response?.status === 401 && data?.userId) setData({ setup: false })
    setError(err.response?.data?.message || 'Could not reach the server. Refresh to retry.')
  }
  useEffect(() => {
    load().catch(report)
  }, [])
  async function save(path, body, method = 'post') {
    setError('')
    try {
      await api.request({ url: path, method, data: body })
      await load()
      return true
    } catch (err) {
      report(err)
      return false
    }
  }
  async function login(body) {
    try {
      setError('')
      if (data.setup) await api.post('/auth/register', body)
      await save('/auth/login', body)
    } catch (err) {
      report(err)
    }
  }
  const alert = error && (
    <button className="notice" role="alert" onClick={() => setError('')}>
      {error} ×
    </button>
  )
  if (!data) return alert || <p className="p-5">Opening workspace…</p>
  if (!data.userId)
    return (
      <>
        {alert}
        <Login setup={data.setup} submit={login} />
      </>
    )
  const { me, admin } = data
  const pages = [
    ['Dashboard', LayoutDashboard, Dashboard],
    [admin ? 'Employees' : me.role === 'Manager' ? 'My team' : 'My profile', Users, People],
    ...(admin ? [['Departments', Building2, Departments]] : []),
    ['Attendance', Clock3, Attendance],
    ['Leave', CalendarDays, Leave],
    ['Payroll', Wallet, Payroll],
  ]
  return (
    <div className="workspace">
      {alert}
      <aside>
        <Logo />
        <nav>
          {pages.map(([name, Icon]) => (
            <NavLink key={name} to={'/' + name.replace(' ', '-')}>
              <Icon size={19} />
              {name}
            </NavLink>
          ))}
        </nav>
        <footer>
          <b>{me.name}</b>
          <small>{me.role}</small>
          <button onClick={() => save('/auth/logout')}>
            <LogOut size={17} /> Sign out
          </button>
        </footer>
      </aside>
      <main>
        <Routes>
          {pages.map(([name, Icon, Page]) => (
            <Route
              key={name}
              path={'/' + name.replace(' ', '-')}
              element={
                <>
                  <header>
                    <h2>{name}</h2>
                    <span>{data.today}</span>
                  </header>
                  <Page {...data} save={save} />
                </>
              }
            />
          ))}
          <Route path="*" element={<Navigate to="/Dashboard" replace />} />
        </Routes>
      </main>
    </div>
  )
}
createRoot(document.getElementById('root')).render(
  <HashRouter>
    <App />
  </HashRouter>,
)
