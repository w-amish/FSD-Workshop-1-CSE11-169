import { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Activity, ArrowUpRight, Bell, Building2, CalendarCheck2, CalendarDays, Check, ChevronDown, CircleDollarSign, Clock3, Command, FileText, LayoutDashboard, LogOut, Menu, Moon, MoreHorizontal, Plus, Search, Settings2, ShieldCheck, Sparkles, Sun, Users, Wallet, X } from "lucide-react";
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import api from "./api";

const NAV = [
  ["Overview", LayoutDashboard], ["Employees", Users], ["Departments", Building2],
  ["Attendance", CalendarCheck2], ["Leave", CalendarDays], ["Payroll", Wallet]
];
const COLORS = ["#7776e5", "#42b9a1", "#f1a35b", "#ed7192", "#9279ed"];
const money = (n) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n || 0);
const day = (v) => v ? new Date(v).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—";
const initials = (s = "") => s.split(" ").filter(Boolean).slice(0, 2).map((v) => v[0]).join("").toUpperCase() || "U";
const errorText = (e) => e.response?.data?.message || (e.code === "ERR_NETWORK" ? "Can't reach the HRMS API. Start the project with npm run dev." : e.message);

export default function App() {
  const [user, setUser] = useState(() => { try { return JSON.parse(localStorage.getItem("hrms_user") || "null"); } catch { return null; } });
  const [active, setActiveState] = useState("Overview");
  const navigate = useNavigate();
  const location = useLocation();
  const setActive = (name) => { setActiveState(name); navigate(name === "Overview" ? "/" : "/" + name.toLowerCase()); };
  const [data, setData] = useState({ stats: {}, attendanceTrend: [], departments: [], employees: [], departmentList: [], attendance: [], leaves: [], payroll: [] });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [modal, setModal] = useState(null);
  const [mobileNav, setMobileNav] = useState(false);
  const [dark, setDark] = useState(false);
  const canManage = ["admin", "hr"].includes(user?.role);
  const canReview = ["admin", "hr", "manager"].includes(user?.role);

  const refresh = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const urls = ["/dashboard", "/employees", "/departments", "/attendance", "/leaves", "/payroll"];
      const [d, e, dept, a, l, p] = await Promise.all(urls.map((url) => api.get(url)));
      setData({ ...d.data, employees: e.data.employees, departmentList: dept.data.departments, attendance: a.data.attendance, leaves: l.data.leaves, payroll: p.data.payroll });
      setError("");
    } catch (err) { setError(errorText(err)); }
    finally { setLoading(false); }
  }, [user]);
  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => {
    const segment = location.pathname.split("/").filter(Boolean)[0] || "";
    const match = NAV.find(([name]) => name.toLowerCase() === segment);
    setActiveState(match ? match[0] : "Overview");
  }, [location.pathname]);
  useEffect(() => { const logout = () => setUser(null); window.addEventListener("hrms:logout", logout); return () => window.removeEventListener("hrms:logout", logout); }, []);
  useEffect(() => { document.documentElement.dataset.theme = dark ? "dark" : "light"; }, [dark]);
  if (!user) return <AuthScreen onSignIn={(result) => { localStorage.setItem("hrms_user", JSON.stringify(result.user)); setUser(result.user); }} />;

  const signOut = () => {
    api.post("/auth/logout").catch(() => {}).finally(() => {
      localStorage.removeItem("hrms_user");
      setUser(null);
      navigate("/");
    });
  };
  const openModal = (kind, record = null) => setModal({ kind, record });
  const save = async (event) => {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      if (modal.kind === "employee") {
        body.salary = Number(body.salary || 0);
        await (modal.record ? api.put("/employees/" + modal.record._id, body) : api.post("/employees", body));
      } else if (modal.kind === "department") {
        await (modal.record ? api.put("/departments/" + modal.record._id, body) : api.post("/departments", body));
      } else if (modal.kind === "leave") await api.post("/leaves", body);
      else {
        body.baseSalary = Number(body.baseSalary); body.allowances = Number(body.allowances || 0); body.deductions = Number(body.deductions || 0);
        await api.post("/payroll", body);
      }
      setModal(null); await refresh();
    } catch (err) { setError(errorText(err)); }
  };
  const removeEmployee = async (person) => {
    if (!confirm("Remove " + person.name + " and their related records?")) return;
    try { await api.delete("/employees/" + person._id); await refresh(); } catch (e) { setError(errorText(e)); }
  };
  const removeDepartment = async (item) => {
    if (!confirm("Delete the " + item.name + " department?")) return;
    try { await api.delete("/departments/" + item._id); await refresh(); } catch (e) { setError(errorText(e)); }
  };
  const attendanceAction = async (action) => { try { await api.post("/attendance/" + action); await refresh(); } catch (e) { setError(errorText(e)); } };
  const review = async (leave, status) => { try { await api.put("/leaves/" + leave._id + "/status", { status }); await refresh(); } catch (e) { setError(errorText(e)); } };
  const people = data.employees.filter((p) => [p.name, p.email, p.employeeId, p.designation].join(" ").toLowerCase().includes(query.toLowerCase()));
  const today = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" }).format(new Date());

  return <div className="app-frame">
    <aside className={"sidebar " + (mobileNav ? "sidebar-open" : "")}>
      <div className="brand"><div className="brand-mark"><Command size={19} /></div><span>people<span className="brand-light">OS</span></span><button className="icon-button mobile-close" onClick={() => setMobileNav(false)}><X size={18} /></button></div>
      <div className="workspace-switch"><div className="workspace-avatar">N</div><div className="workspace-copy"><b>Northstar Studio</b><small>Workspace</small></div><ChevronDown size={15} /></div>
      <div className="nav-caption">WORKSPACE</div>
      <nav className="primary-nav">{NAV.map(([name, Icon]) => <button key={name} className={"nav-item " + (active === name ? "active" : "")} onClick={() => { setActive(name); setMobileNav(false); }}><Icon size={18} /><span>{name === "Employees" ? "People" : name === "Leave" ? "Time off" : name}</span>{name === "Leave" && data.stats.pendingLeaves > 0 && <em>{data.stats.pendingLeaves}</em>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="help-card"><div className="help-icon"><ShieldCheck size={17} /></div><b>People, in harmony.</b><p>A clearer view of the work that keeps your team moving.</p><button onClick={() => setError("Choose a section from the workspace menu to get started.")}>Explore workspace <ArrowUpRight size={13} /></button></div><button className="nav-item settings-link" onClick={() => setError("Workspace settings are managed by your administrator.")}><Settings2 size={18} />Settings</button><div className="side-footer"><span>© 2025 PeopleOS</span><button className="theme-toggle" onClick={() => setDark(!dark)} aria-label="Toggle theme">{dark ? <Sun size={15} /> : <Moon size={15} />}</button></div></div>
    </aside>
    {mobileNav && <button className="mobile-scrim" onClick={() => setMobileNav(false)} aria-label="Close navigation" />}
    <main className="main-area">
      <header className="topbar"><button className="icon-button mobile-menu" onClick={() => setMobileNav(true)}><Menu size={20} /></button><div className="breadcrumbs"><span>Workspace</span><span className="crumb-slash">/</span><b>{active}</b></div><div className="top-actions"><div className="top-date"><CalendarDays size={15} />{today}</div><button className="icon-button notification-button"><Bell size={18} /><i /></button><div className="top-divider" /><button className="profile-menu" onClick={signOut}><div className="avatar avatar-small">{initials(user.name)}</div><span><b>{user.name}</b><small>{user.role}</small></span><LogOut size={15} className="logout-icon" /></button></div></header>
      <div className="page-wrap">
        <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-dot" />PEOPLE OPERATIONS</div><h1>{active === "Overview" ? "Good morning, " + user.name.split(" ")[0] : active}</h1><p>{active === "Overview" ? "Here’s what’s happening across your team today." : descriptions[active]}</p></div><div className="heading-actions">{active === "Overview" && <button className="button button-quiet" onClick={refresh}><Activity size={16} /> Refresh</button>}{active === "Employees" && canManage && <button className="button button-primary" onClick={() => openModal("employee")}><Plus size={16} /> Add employee</button>}{active === "Departments" && canManage && <button className="button button-primary" onClick={() => openModal("department")}><Plus size={16} /> New department</button>}{active === "Leave" && <button className="button button-primary" onClick={() => openModal("leave")}><Plus size={16} /> Request time off</button>}{active === "Payroll" && canManage && <button className="button button-primary" onClick={() => openModal("payroll")}><Plus size={16} /> Run payroll</button>}{active === "Attendance" && <><button className="button button-quiet" onClick={() => attendanceAction("checkin")}><Clock3 size={16} /> Check in</button><button className="button button-primary" onClick={() => attendanceAction("checkout")}><Check size={16} /> Check out</button></>}</div></div>
        {error && <div className="notice"><div><ShieldCheck size={17} /><span>{error}</span></div><button onClick={() => setError("")}><X size={16} /></button></div>}
        {loading && <div className="loading-line"><span />Syncing workspace data…</div>}
        {active === "Overview" && <Dashboard data={data} user={user} setActive={setActive} />}
        {active === "Employees" && <Employees people={people} query={query} setQuery={setQuery} canManage={canManage} onEdit={(p) => openModal("employee", p)} onDelete={removeEmployee} />}
        {active === "Departments" && <Departments departments={data.departmentList} people={data.employees} canManage={canManage} onEdit={(d) => openModal("department", d)} onDelete={removeDepartment} />}
        {active === "Attendance" && <Attendance records={data.attendance} />}
        {active === "Leave" && <Leaves leaves={data.leaves} canReview={canReview} onReview={review} />}
        {active === "Payroll" && <Payroll records={data.payroll} canManage={canManage} />}
        <footer className="page-footer"><span>PeopleOS HR workspace</span><span>Secure people operations <i className="online-dot" /></span></footer>
      </div>
    </main>
    {modal && <Modal modal={modal} departments={data.departmentList} employees={data.employees} onClose={() => setModal(null)} onSubmit={save} />}
  </div>;
}

const descriptions = {
  Employees: "Manage your people, roles, and employee records.",
  Departments: "Organize teams and keep reporting lines clear.",
  Attendance: "Track check-ins, working hours, and daily presence.",
  Leave: "Keep time-off requests and approvals moving.",
  Payroll: "Review compensation and monthly payroll history."
};

function AuthScreen({ onSignIn }) {
  const [mode, setMode] = useState("login"); const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  const submit = async (event) => {
    event.preventDefault(); setBusy(true); setError("");
    const fields = Object.fromEntries(new FormData(event.currentTarget).entries());
    try { const r = await api.post(mode === "login" ? "/auth/login" : "/auth/register", fields); onSignIn(r.data); }
    catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  };
  return <div className="auth-screen"><div className="auth-decoration deco-one" /><div className="auth-decoration deco-two" /><section className="auth-card"><div className="auth-brand"><div className="brand-mark"><Command size={19} /></div><span>people<span className="brand-light">OS</span></span></div><div className="auth-kicker"><Sparkles size={14} /> THE PEOPLE PLATFORM</div><h1>Your team, <span>in sync.</span></h1><p className="auth-subtitle">A calmer workspace for the people behind your business.</p><div className="auth-tabs"><button className={mode === "login" ? "selected" : ""} onClick={() => { setMode("login"); setError(""); }}>Sign in</button><button className={mode === "register" ? "selected" : ""} onClick={() => { setMode("register"); setError(""); }}>Create account</button></div><form onSubmit={submit} className="auth-form">{mode === "register" && <label>Full name<input name="name" placeholder="Jordan Lee" required /></label>}<label>Work email<input type="email" name="email" placeholder="you@company.com" required /></label><label>Password<input type="password" name="password" placeholder={mode === "register" ? "At least 8 characters" : "Enter your password"} required minLength={mode === "register" ? 8 : 1} /></label>{error && <div className="auth-error">{error}</div>}<button className="button button-primary auth-submit" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Sign in to workspace" : "Create employee account"}<ArrowUpRight size={16} /></button></form><div className="auth-security"><ShieldCheck size={15} /><span>Secure, role-based access to your HR workspace</span></div></section><div className="auth-foot">© 2025 PeopleOS <span>Built for teams that care.</span></div></div>;
}

function Dashboard({ data, user, setActive }) {
  const s = data.stats || {};
  const cards = [["Total employees", s.employees ?? "—", "Across your organization", Users, "violet"], ["Departments", s.departments ?? "—", "Teams working together", Building2, "teal"], ["Present today", s.presentToday ?? "—", "Team members checked in", CalendarCheck2, "amber"], ["Pending requests", s.pendingLeaves ?? "—", "Waiting for review", Clock3, "rose"]];
  const trend = data.attendanceTrend?.length ? data.attendanceTrend : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => ({ day, present: 0 }));
  const depts = data.departments || [];
  const pending = (data.leaves || []).filter((l) => l.status === "Pending").slice(0, 4);
  return <div className="dashboard-content">
    <div className="stats-grid">{cards.map(([label, value, note, Icon, tone]) => <article className="stat-card" key={label}><div className="stat-top"><span>{label}</span><span className={"stat-icon " + tone}><Icon size={17} /></span></div><div className="stat-value">{value}</div><div className="stat-bottom"><span>{note}</span><span className="stat-delta">{tone === "violet" ? <ArrowUpRight size={13} /> : null}{tone === "rose" ? "Needs review" : "Updated"}</span></div></article>)}</div>
    <div className="analytics-grid"><section className="panel attendance-panel"><div className="panel-header"><div><h2>Attendance overview</h2><p>Daily check-ins across the last 7 days</p></div><button className="select-chip" onClick={() => setActive("Attendance")}>This week <ChevronDown size={14} /></button></div><div className="chart-legend"><span><i className="legend-dot purple" />Present</span><span className="chart-unit">TEAM MEMBERS</span></div><div className="area-chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={trend} margin={{ top: 8, right: 4, left: -24, bottom: 0 }}><defs><linearGradient id="attendanceFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#7474e8" stopOpacity={0.2} /><stop offset="95%" stopColor="#7474e8" stopOpacity={0} /></linearGradient></defs><CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="4 5" /><XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: "var(--muted)", fontSize: 11 }} dy={9} /><YAxis axisLine={false} tickLine={false} tick={{ fill: "var(--muted)", fontSize: 11 }} allowDecimals={false} /><Tooltip contentStyle={{ border: "1px solid var(--line)", borderRadius: 12, background: "var(--surface)", color: "var(--text)" }} /><Area type="monotone" dataKey="present" stroke="#7373e6" strokeWidth={2.5} fill="url(#attendanceFill)" activeDot={{ r: 5 }} /></AreaChart></ResponsiveContainer></div></section>
      <section className="panel distribution-panel"><div className="panel-header"><div><h2>Team distribution</h2><p>People by department</p></div><button className="icon-button" onClick={() => setActive("Departments")}><MoreHorizontal size={19} /></button></div><div className="donut-wrap">{depts.length ? <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={depts} dataKey="employees" nameKey="name" cx="50%" cy="50%" innerRadius={57} outerRadius={78} paddingAngle={4} stroke="none">{depts.map((d, i) => <Cell key={d.name} fill={COLORS[i % COLORS.length]} />)}</Pie><Tooltip /></PieChart></ResponsiveContainer> : <div className="empty-donut"><Users size={28} /></div>}<div className="donut-center"><b>{s.employees ?? 0}</b><span>people</span></div></div><div className="department-legend">{depts.slice(0, 4).map((d, i) => <div key={d.name}><span><i style={{ background: COLORS[i % COLORS.length] }} />{d.name}</span><b>{d.employees}</b></div>)}{!depts.length && <span className="muted-small">Add departments to see team distribution.</span>}</div></section></div>
    <div className="lower-grid"><section className="panel requests-panel"><div className="panel-header"><div><h2>Time-off requests</h2><p>Requests that need your attention</p></div><button className="text-link" onClick={() => setActive("Leave")}>View all <ArrowUpRight size={14} /></button></div>{pending.length ? <div className="request-list">{pending.map((l) => <div className="request-row" key={l._id}><div className="avatar avatar-soft">{initials(l.employee?.name)}</div><div className="request-person"><b>{l.employee?.name || "Team member"}</b><small>{l.type} leave · {day(l.startDate)} – {day(l.endDate)}</small></div><span className="pill pending">Pending</span></div>)}</div> : <div className="empty-state"><div className="empty-icon">✓</div><b>All caught up</b><span>No pending time-off requests right now.</span></div>}</section>
      <section className="panel quick-panel"><div className="panel-header"><div><h2>Quick actions</h2><p>Common things, one click away</p></div></div><div className="quick-actions"><button onClick={() => setActive("Employees")}><span className="quick-icon quick-violet"><Users size={17} /></span><span><b>People directory</b><small>Browse your team</small></span><ArrowUpRight size={14} /></button><button onClick={() => setActive("Attendance")}><span className="quick-icon quick-teal"><Clock3 size={17} /></span><span><b>Attendance log</b><small>See who’s in today</small></span><ArrowUpRight size={14} /></button><button onClick={() => setActive("Payroll")}><span className="quick-icon quick-amber"><CircleDollarSign size={17} /></span><span><b>Payroll summary</b><small>{money(s.monthlyPayroll)} this month</small></span><ArrowUpRight size={14} /></button></div></section></div>
    <div className="welcome-strip"><div className="welcome-art"><Sparkles size={22} /></div><div><b>People make the work.</b><span>Keep your team connected, supported, and set up to do their best work.</span></div><button onClick={() => setActive(user.role === "employee" ? "Attendance" : "Employees")}>Explore workspace <ArrowUpRight size={15} /></button></div>
  </div>;
}

function Employees({ people, query, setQuery, canManage, onEdit, onDelete }) {
  return <section className="panel table-panel"><div className="table-toolbar"><div className="filter-tabs"><button className="filter-active">All people <span>{people.length}</span></button><button onClick={() => setQuery("")}>Recently added</button></div><label className="search-box"><Search size={16} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search people…" /></label></div><div className="table-scroll"><table><thead><tr><th>EMPLOYEE</th><th>DEPARTMENT</th><th>ROLE</th><th>STATUS</th><th>JOINED</th>{canManage && <th />}</tr></thead><tbody>{people.map((p, i) => <tr key={p._id}><td><div className="person-cell"><div className={"avatar person-color-" + (i % 5)}>{initials(p.name)}</div><span><b>{p.name}</b><small>{p.email}</small></span></div></td><td>{p.department?.name || "Unassigned"}</td><td>{p.designation}</td><td><span className={"pill " + (p.status === "Active" ? "active-pill" : "pending")}><i />{p.status}</span></td><td>{day(p.joiningDate)}</td>{canManage && <td><div className="row-actions"><button onClick={() => onEdit(p)}>Edit</button><button className="danger-action" onClick={() => onDelete(p)}>Remove</button></div></td>}</tr>)}</tbody></table>{!people.length && <Empty title="No people found" detail="Try another search or add an employee to the directory." />}</div><div className="table-footer"><span>Showing <b>{people.length}</b> people</span><span>Employee directory <ChevronDown size={13} /></span></div></section>;
}

function Departments({ departments, people, canManage, onEdit, onDelete }) {
  return <div className="department-grid">{departments.map((d, i) => {
    const members = people.filter((p) => p.department?._id === d._id || p.department === d._id);
    return <article className="department-card" key={d._id}><div className={"department-card-icon tone-" + (i % 5)}><Building2 size={20} /></div>{canManage && <button className="dept-edit" onClick={() => onEdit(d)}><MoreHorizontal size={18} /></button>}<h3>{d.name}</h3><p>{d.description || "A team at Northstar Studio."}</p><div className="department-stats"><div className="member-stack">{members.slice(0, 4).map((p, j) => <div className={"avatar avatar-xs person-color-" + (j % 5)} key={p._id}>{initials(p.name)}</div>)}{!members.length && <span className="no-members">No members</span>}</div><b>{members.length} {members.length === 1 ? "member" : "members"}</b></div><div className="department-manager"><span>TEAM LEAD</span><b>{d.manager || "Not assigned"}</b></div>{canManage && <button className="dept-delete" onClick={() => onDelete(d)}>Delete department</button>}</article>;
  })}{!departments.length && <Empty title="Your teams start here" detail="Create departments to organize your people and see team distribution." />}</div>;
}

function Attendance({ records }) {
  const present = records.filter((r) => r.status === "Present").length;
  return <><div className="mini-stats"><Mini label="Records this month" value={records.length} note="Attendance entries" /><Mini label="Present" value={present} note="Recorded as present" /><Mini label="Hours logged" value={records.reduce((s, r) => s + (r.hours || 0), 0).toFixed(1)} note="Total tracked hours" /></div><section className="panel table-panel"><div className="panel-header table-title"><div><h2>Attendance history</h2><p>Check-ins and hours recorded by your team</p></div><span className="pill active-pill"><i />Live records</span></div><div className="table-scroll"><table><thead><tr><th>EMPLOYEE</th><th>DATE</th><th>CHECK IN</th><th>CHECK OUT</th><th>HOURS</th><th>STATUS</th></tr></thead><tbody>{records.map((r) => <tr key={r._id}><td><div className="person-cell"><div className="avatar avatar-soft">{initials(r.employee?.name)}</div><span><b>{r.employee?.name || "Employee"}</b><small>{r.employee?.employeeId || "—"}</small></span></div></td><td>{day(r.date)}</td><td>{r.checkIn ? new Date(r.checkIn).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—"}</td><td>{r.checkOut ? new Date(r.checkOut).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—"}</td><td>{r.hours ? r.hours + "h" : "—"}</td><td><span className="pill active-pill"><i />{r.status}</span></td></tr>)}</tbody></table>{!records.length && <Empty title="No attendance yet" detail="Check in to create today’s record. Team history will appear here." />}</div></section></>;
}
function Mini({ label, value, note }) { return <div className="mini-stat"><span>{label}</span><b>{value}</b><small>{note}</small></div>; }

function Leaves({ leaves, canReview, onReview }) {
  const [filter, setFilter] = useState("All requests");
  const list = filter === "All requests" ? leaves : leaves.filter((l) => l.status === filter);
  return <section className="panel table-panel"><div className="table-toolbar"><div className="filter-tabs">{["All requests", "Pending", "Approved", "Rejected"].map((x) => <button key={x} className={filter === x ? "filter-active" : ""} onClick={() => setFilter(x)}>{x}{x === "All requests" ? <span>{leaves.length}</span> : null}</button>)}</div><span className="table-toolbar-note"><CalendarDays size={15} /> Leave history</span></div><div className="table-scroll"><table><thead><tr><th>EMPLOYEE</th><th>TYPE</th><th>DATES</th><th>DAYS</th><th>STATUS</th>{canReview && <th>ACTION</th>}</tr></thead><tbody>{list.map((l) => <tr key={l._id}><td><div className="person-cell"><div className="avatar avatar-soft">{initials(l.employee?.name)}</div><span><b>{l.employee?.name || "Employee"}</b><small>{l.reason}</small></span></div></td><td>{l.type}</td><td>{day(l.startDate)} – {day(l.endDate)}</td><td>{l.days}</td><td><span className={"pill " + l.status.toLowerCase()}><i />{l.status}</span></td>{canReview && <td>{l.status === "Pending" ? <div className="review-actions"><button className="approve-btn" onClick={() => onReview(l, "Approved")}><Check size={15} /></button><button className="reject-btn" onClick={() => onReview(l, "Rejected")}><X size={15} /></button></div> : <span className="muted-small">{l.reviewedBy || "Reviewed"}</span>}</td>}</tr>)}</tbody></table>{!list.length && <Empty title="No requests here" detail="New time-off requests will show up in this list." />}</div><div className="table-footer"><span>{list.length} requests</span><span>Leave balance tracked by HR</span></div></section>;
}

function Payroll({ records }) {
  const total = records.reduce((s, r) => s + (r.netPay || 0), 0);
  return <><div className="payroll-summary"><Mini label="Records shown" value={records.length} note="Payroll entries" /><Mini label="Total net pay" value={money(total)} note="Periods in this list" /><Mini label="Latest pay period" value={records[0]?.period || "—"} note="Most recent run" /><div className="payroll-summary-mark"><CircleDollarSign size={27} /></div></div><section className="panel table-panel"><div className="panel-header table-title"><div><h2>Payroll history</h2><p>Salary, allowances, deductions, and net pay</p></div><span className="pill processed">Processed</span></div><div className="table-scroll"><table><thead><tr><th>EMPLOYEE</th><th>PAY PERIOD</th><th>BASE SALARY</th><th>ALLOWANCES</th><th>DEDUCTIONS</th><th>NET PAY</th></tr></thead><tbody>{records.map((r) => <tr key={r._id}><td><div className="person-cell"><div className="avatar avatar-soft">{initials(r.employee?.name)}</div><span><b>{r.employee?.name || "Employee"}</b><small>{r.employee?.employeeId || "—"}</small></span></div></td><td>{r.period}</td><td>{money(r.baseSalary)}</td><td className="positive-money">+{money(r.allowances)}</td><td className="negative-money">−{money(r.deductions)}</td><td><b>{money(r.netPay)}</b></td></tr>)}</tbody></table>{!records.length && <Empty title="No payroll records yet" detail="Add an employee, then run payroll for a pay period." />}</div><div className="table-footer"><span>Payroll visible to authorized roles only</span><span><ShieldCheck size={14} /> Secure records</span></div></section></>;
}

function Empty({ title, detail }) { return <div className="empty-table"><div className="empty-icon"><FileText size={19} /></div><b>{title}</b><span>{detail}</span></div>; }

function Modal({ modal, departments, employees, onClose, onSubmit }) {
  const r = modal.record || {};
  const title = { employee: r._id ? "Edit employee" : "Add employee", department: r._id ? "Edit department" : "New department", leave: "Request time off", payroll: "Run payroll" }[modal.kind];
  return <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}><form className="modal-card" onSubmit={onSubmit}><div className="modal-header"><div><span className="modal-kicker">PEOPLE OPERATIONS</span><h2>{title}</h2></div><button type="button" className="icon-button" onClick={onClose}><X size={18} /></button></div>
    {modal.kind === "employee" && <div className="form-grid"><label>Employee ID<input name="employeeId" defaultValue={r.employeeId} placeholder="EMP-1042" required /></label><label>Full name<input name="name" defaultValue={r.name} placeholder="Taylor Morgan" required /></label><label>Work email<input type="email" name="email" defaultValue={r.email} placeholder="taylor@company.com" required /></label><label>Phone<input name="phone" defaultValue={r.phone} placeholder="+1 (555) 010-0000" /></label><label>Department<select name="department" defaultValue={r.department?._id || r.department || ""}><option value="">Unassigned</option>{departments.map((d) => <option value={d._id} key={d._id}>{d.name}</option>)}</select></label><label>Designation<input name="designation" defaultValue={r.designation} placeholder="Product designer" required /></label><label>Joining date<input type="date" name="joiningDate" defaultValue={r.joiningDate ? new Date(r.joiningDate).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10)} /></label><label>Annual salary<input type="number" min="0" name="salary" defaultValue={r.salary || ""} placeholder="85000" /></label><label>Status<select name="status" defaultValue={r.status || "Active"}><option>Active</option><option>On leave</option><option>Inactive</option></select></label></div>}
    {modal.kind === "department" && <div className="form-grid"><label>Department name<input name="name" defaultValue={r.name} placeholder="Design" required /></label><label>Team lead<input name="manager" defaultValue={r.manager} placeholder="Team lead name" /></label><label className="full-span">Description<textarea name="description" defaultValue={r.description} placeholder="What this team is responsible for…" rows="3" /></label></div>}
    {modal.kind === "leave" && <div className="form-grid"><label>Leave type<select name="type"><option>Casual</option><option>Sick</option><option>Earned</option></select></label><label>Start date<input type="date" name="startDate" min={new Date().toISOString().slice(0, 10)} required /></label><label>End date<input type="date" name="endDate" min={new Date().toISOString().slice(0, 10)} required /></label><label className="full-span">Reason<textarea name="reason" placeholder="Add a note for your manager…" rows="3" required /></label></div>}
    {modal.kind === "payroll" && <div className="form-grid"><label className="full-span">Employee<select name="employee" required defaultValue=""><option value="" disabled>Select employee</option>{employees.map((p) => <option value={p._id} key={p._id}>{p.name} · {p.employeeId}</option>)}</select></label><label>Pay period<input type="month" name="period" defaultValue={new Date().toISOString().slice(0, 7)} required /></label><label>Base salary<input type="number" min="0" name="baseSalary" placeholder="5000" required /></label><label>Allowances<input type="number" min="0" name="allowances" defaultValue="0" /></label><label>Deductions<input type="number" min="0" name="deductions" defaultValue="0" /></label></div>}
    <div className="modal-footer"><button type="button" className="button button-quiet" onClick={onClose}>Cancel</button><button className="button button-primary">{modal.kind === "leave" ? "Send request" : modal.kind === "payroll" ? "Process payroll" : r._id ? "Save changes" : "Create record"}<ArrowUpRight size={15} /></button></div>
  </form></div>;
}
