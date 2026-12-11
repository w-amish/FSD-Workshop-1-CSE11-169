import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import mongoose from "mongoose";
import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

dotenv.config();
const scrypt = promisify(scryptCallback);

const app = express();
app.use(cors({ origin: process.env.CLIENT_URL ? process.env.CLIENT_URL.split(",") : true, credentials: true }));
app.use(express.json({ limit: "1mb" }));

const PORT = Number(process.env.PORT || 5001);
const SESSION_TTL = 12 * 60 * 60 * 1000;
const sessions = new Map();
const roles = ["admin", "hr", "manager", "employee"];

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, select: false },
  role: { type: String, enum: roles, default: "employee" },
  active: { type: Boolean, default: true }
}, { timestamps: true });

const departmentSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, unique: true },
  description: { type: String, trim: true, default: "" },
  manager: { type: String, trim: true, default: "" }
}, { timestamps: true });

const employeeSchema = new mongoose.Schema({
  employeeId: { type: String, required: true, unique: true, trim: true },
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, lowercase: true, trim: true },
  phone: { type: String, trim: true, default: "" },
  department: { type: mongoose.Schema.Types.ObjectId, ref: "Department", default: null },
  designation: { type: String, required: true, trim: true },
  joiningDate: { type: Date, default: Date.now },
  salary: { type: Number, default: 0, min: 0 },
  status: { type: String, enum: ["Active", "On leave", "Inactive"], default: "Active" }
}, { timestamps: true });

const attendanceSchema = new mongoose.Schema({
  employee: { type: mongoose.Schema.Types.ObjectId, ref: "Employee", required: true },
  date: { type: String, required: true },
  checkIn: { type: Date, default: null },
  checkOut: { type: Date, default: null },
  hours: { type: Number, default: 0 },
  status: { type: String, enum: ["Present", "Absent", "Late"], default: "Present" }
}, { timestamps: true });
attendanceSchema.index({ employee: 1, date: 1 }, { unique: true });

const leaveSchema = new mongoose.Schema({
  employee: { type: mongoose.Schema.Types.ObjectId, ref: "Employee", required: true },
  type: { type: String, enum: ["Casual", "Sick", "Earned"], required: true },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  days: { type: Number, required: true, min: 1 },
  reason: { type: String, required: true, trim: true },
  status: { type: String, enum: ["Pending", "Approved", "Rejected"], default: "Pending" },
  reviewedBy: { type: String, default: "" }
}, { timestamps: true });

const payrollSchema = new mongoose.Schema({
  employee: { type: mongoose.Schema.Types.ObjectId, ref: "Employee", required: true },
  period: { type: String, required: true },
  baseSalary: { type: Number, required: true, min: 0 },
  allowances: { type: Number, default: 0, min: 0 },
  deductions: { type: Number, default: 0, min: 0 },
  netPay: { type: Number, required: true, min: 0 },
  status: { type: String, enum: ["Draft", "Processed"], default: "Processed" }
}, { timestamps: true });
payrollSchema.index({ employee: 1, period: 1 }, { unique: true });

const User = mongoose.models.User || mongoose.model("User", userSchema);
const Department = mongoose.models.Department || mongoose.model("Department", departmentSchema);
const Employee = mongoose.models.Employee || mongoose.model("Employee", employeeSchema);
const Attendance = mongoose.models.Attendance || mongoose.model("Attendance", attendanceSchema);
const Leave = mongoose.models.Leave || mongoose.model("Leave", leaveSchema);
const Payroll = mongoose.models.Payroll || mongoose.model("Payroll", payrollSchema);

let databaseConnected = false;
app.get("/api/health", (_req, res) => res.json({ status: "ok", database: databaseConnected ? "connected" : "disconnected" }));

function requireDatabase(_req, res, next) {
  if (!databaseConnected) return res.status(503).json({ message: "Database is not connected. Check Backend/.env and MongoDB network access." });
  next();
}
function readCookie(req, name) {
  const pair = (req.headers.cookie || "").split(";").map((part) => part.trim()).find((part) => part.startsWith(name + "="));
  if (!pair) return "";
  try { return decodeURIComponent(pair.slice(name.length + 1)); }
  catch { return ""; }
}
function setSession(res, user) {
  const sessionId = randomBytes(32).toString("hex");
  sessions.set(sessionId, {
    user: { id: String(user._id), name: user.name, email: user.email, role: user.role },
    expiresAt: Date.now() + SESSION_TTL
  });
  res.cookie("hrms.sid", sessionId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: SESSION_TTL,
    path: "/"
  });
}
function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  return scrypt(password, salt, 64).then((digest) => "scrypt$" + salt + "$" + digest.toString("hex"));
}
async function verifyPassword(password, stored) {
  const [scheme, salt, hash] = String(stored || "").split("$");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "hex");
  const actual = await scrypt(password, salt, expected.length);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
function authenticate(req, res, next) {
  const sessionId = readCookie(req, "hrms.sid");
  const session = sessions.get(sessionId);
  if (!session || session.expiresAt <= Date.now()) {
    if (sessionId) sessions.delete(sessionId);
    return res.status(401).json({ message: "Please sign in to continue." });
  }
  req.user = session.user;
  next();
}
const allow = (...permitted) => (req, res, next) => permitted.includes(req.user.role) ? next() : res.status(403).json({ message: "You do not have permission to perform this action." });
const safeUser = (user) => ({ id: user._id, name: user.name, email: user.email, role: user.role, active: user.active });
const currentEmployee = async (user) => Employee.findOne({ email: user.email });
async function employeeIdsFor(user) {
  if (user.role === "employee") {
    const own = await Employee.findOne({ email: user.email }).select("_id");
    return own ? [own._id] : [];
  }
  if (user.role === "manager") {
    const departmentIds = await Department.find({ manager: user.name }).distinct("_id");
    return Employee.find({ department: { $in: departmentIds } }).distinct("_id");
  }
  return null;
}
const populateEmployee = (query) => query.populate("employee", "employeeId name email department designation");

app.use("/api", requireDatabase);

app.post("/api/auth/register", async (req, res) => {
  const name = String(req.body.name || "").trim();
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  if (!name || !/^\S+@\S+\.\S+$/.test(email) || password.length < 8) {
    return res.status(400).json({ message: "Enter a name, valid email, and password with at least 8 characters." });
  }
  if (await User.exists({ email })) return res.status(409).json({ message: "An account with this email already exists." });
  const user = await User.create({ name, email, password: await hashPassword(password), role: "employee" });
  setSession(res, user);
  res.status(201).json({ user: safeUser(user) });
});

app.post("/api/auth/login", async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const user = await User.findOne({ email }).select("+password");
  if (!user || !user.active || !await verifyPassword(String(req.body.password || ""), user.password)) {
    return res.status(401).json({ message: "Email or password is incorrect." });
  }
  setSession(res, user);
  res.json({ user: safeUser(user) });
});

app.post("/api/auth/logout", (req, res) => {
  const sessionId = readCookie(req, "hrms.sid");
  if (sessionId) sessions.delete(sessionId);
  res.clearCookie("hrms.sid", { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" });
  res.json({ message: "Signed out." });
});

app.get("/api/auth/me", authenticate, async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user || !user.active) return res.status(401).json({ message: "Account is unavailable." });
  res.json({ user: safeUser(user) });
});

app.get("/api/dashboard", authenticate, async (req, res) => {
  const scopedIds = await employeeIdsFor(req.user);
  const employeeFilter = scopedIds ? { employee: { $in: scopedIds } } : {};
  const personFilter = scopedIds ? { _id: { $in: scopedIds } } : {};
  const today = new Date().toISOString().slice(0, 10);
  const month = today.slice(0, 7);
  const [employees, departments, presentToday, pendingLeaves, payroll, attendance, departmentRows] = await Promise.all([
    Employee.countDocuments(personFilter),
    req.user.role === "manager" ? Department.countDocuments({ manager: req.user.name }) : req.user.role === "employee" ? Department.countDocuments({ _id: { $in: await Employee.find({ _id: { $in: scopedIds || [] } }).distinct("department") } }) : Department.countDocuments(),
    Attendance.countDocuments({ date: today, status: "Present", ...employeeFilter }),
    Leave.countDocuments({ status: "Pending", ...employeeFilter }),
    Payroll.find({ period: month, ...employeeFilter }).select("netPay period"),
    Attendance.find({ date: { $gte: month + "-01" }, ...employeeFilter }).select("date status"),
    Employee.aggregate([{ $match: { status: "Active", ...personFilter } }, { $group: { _id: "$department", count: { $sum: 1 } } }])
  ]);
  const names = await Department.find({ _id: { $in: departmentRows.map((d) => d._id).filter(Boolean) } }).select("name");
  const nameMap = new Map(names.map((d) => [String(d._id), d.name]));
  res.json({
    stats: { employees, departments, presentToday, pendingLeaves, monthlyPayroll: payroll.reduce((sum, p) => sum + p.netPay, 0) },
    attendanceTrend: Array.from({ length: 7 }, (_, i) => {
      const date = new Date(); date.setDate(date.getDate() - (6 - i));
      const key = date.toISOString().slice(0, 10);
      return { day: date.toLocaleDateString("en-US", { weekday: "short" }), present: attendance.filter((a) => a.date === key && a.status === "Present").length };
    }),
    departments: departmentRows.map((d) => ({ name: nameMap.get(String(d._id)) || "Unassigned", employees: d.count }))
  });
});

app.get("/api/employees", authenticate, async (req, res) => {
  const { search = "", department = "", status = "" } = req.query;
  const filter = {};
  if (search) filter.$or = [{ name: { $regex: String(search), $options: "i" } }, { email: { $regex: String(search), $options: "i" } }, { employeeId: { $regex: String(search), $options: "i" } }, { designation: { $regex: String(search), $options: "i" } }];
  if (department) filter.department = department;
  if (status) filter.status = status;
  if (req.user.role === "employee") filter.email = req.user.email;
  if (req.user.role === "manager") filter._id = { $in: await employeeIdsFor(req.user) };
  const employees = await Employee.find(filter).populate("department", "name").sort({ createdAt: -1 }).limit(250);
  res.json({ employees });
});
app.post("/api/employees", authenticate, allow("admin", "hr"), async (req, res) => {
  const { employeeId, name, email, phone, department, designation, joiningDate, salary, status } = req.body;
  if (!employeeId || !name || !email || !designation) return res.status(400).json({ message: "Employee ID, name, email, and designation are required." });
  const employee = await Employee.create({ employeeId, name, email: String(email).toLowerCase(), phone, department: department || null, designation, joiningDate, salary: Number(salary || 0), status });
  res.status(201).json({ employee: await employee.populate("department", "name") });
});
app.put("/api/employees/:id", authenticate, allow("admin", "hr"), async (req, res) => {
  const employee = await Employee.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true }).populate("department", "name");
  if (!employee) return res.status(404).json({ message: "Employee not found." });
  res.json({ employee });
});
app.delete("/api/employees/:id", authenticate, allow("admin", "hr"), async (req, res) => {
  const employee = await Employee.findByIdAndDelete(req.params.id);
  if (!employee) return res.status(404).json({ message: "Employee not found." });
  await Promise.all([Attendance.deleteMany({ employee: employee._id }), Leave.deleteMany({ employee: employee._id }), Payroll.deleteMany({ employee: employee._id })]);
  res.json({ message: "Employee and related records removed." });
});

app.get("/api/departments", authenticate, async (_req, res) => res.json({ departments: await Department.find().sort({ name: 1 }) }));
app.post("/api/departments", authenticate, allow("admin", "hr"), async (req, res) => {
  const name = String(req.body.name || "").trim();
  if (!name) return res.status(400).json({ message: "Department name is required." });
  res.status(201).json({ department: await Department.create({ name, description: req.body.description || "", manager: req.body.manager || "" }) });
});
app.put("/api/departments/:id", authenticate, allow("admin", "hr"), async (req, res) => {
  const department = await Department.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!department) return res.status(404).json({ message: "Department not found." });
  res.json({ department });
});
app.delete("/api/departments/:id", authenticate, allow("admin", "hr"), async (req, res) => {
  if (await Employee.exists({ department: req.params.id })) return res.status(409).json({ message: "Move department employees before deleting it." });
  const department = await Department.findByIdAndDelete(req.params.id);
  if (!department) return res.status(404).json({ message: "Department not found." });
  res.json({ message: "Department removed." });
});

app.get("/api/attendance", authenticate, async (req, res) => {
  const filter = {};
  if (["employee", "manager"].includes(req.user.role)) filter.employee = { $in: await employeeIdsFor(req.user) };
  if (req.query.month) filter.date = { $regex: "^" + String(req.query.month) };
  const attendance = await populateEmployee(Attendance.find(filter)).sort({ date: -1 }).limit(300);
  res.json({ attendance });
});
app.post("/api/attendance/checkin", authenticate, async (req, res) => {
  const employee = await currentEmployee(req.user);
  if (!employee) return res.status(404).json({ message: "Link your account to an employee record before checking in." });
  const date = new Date().toISOString().slice(0, 10);
  const existing = await Attendance.findOne({ employee: employee._id, date });
  if (existing?.checkIn) return res.status(409).json({ message: "You are already checked in today." });
  const record = existing || new Attendance({ employee: employee._id, date, status: new Date().getHours() >= 10 ? "Late" : "Present" });
  record.checkIn = new Date();
  await record.save();
  res.status(201).json({ attendance: record });
});
app.post("/api/attendance/checkout", authenticate, async (req, res) => {
  const employee = await currentEmployee(req.user);
  if (!employee) return res.status(404).json({ message: "Employee record not found." });
  const date = new Date().toISOString().slice(0, 10);
  const record = await Attendance.findOne({ employee: employee._id, date });
  if (!record?.checkIn) return res.status(409).json({ message: "Check in before checking out." });
  if (record.checkOut) return res.status(409).json({ message: "You have already checked out today." });
  record.checkOut = new Date();
  record.hours = Math.max(0, Math.round(((record.checkOut - record.checkIn) / 3600000) * 100) / 100);
  await record.save();
  res.json({ attendance: record });
});

app.get("/api/leaves", authenticate, async (req, res) => {
  const filter = ["employee", "manager"].includes(req.user.role) ? { employee: { $in: await employeeIdsFor(req.user) } } : {};
  const leaves = await populateEmployee(Leave.find(filter)).sort({ createdAt: -1 }).limit(300);
  res.json({ leaves });
});
app.post("/api/leaves", authenticate, async (req, res) => {
  const employee = await currentEmployee(req.user);
  if (!employee) return res.status(404).json({ message: "Link your account to an employee record before applying for leave." });
  const startDate = new Date(req.body.startDate);
  const endDate = new Date(req.body.endDate);
  if (!req.body.type || !req.body.reason || Number.isNaN(+startDate) || Number.isNaN(+endDate) || endDate < startDate) return res.status(400).json({ message: "Enter a leave type, reason, and valid date range." });
  const days = Math.floor((endDate - startDate) / 86400000) + 1;
  res.status(201).json({ leave: await Leave.create({ employee: employee._id, type: req.body.type, startDate, endDate, days, reason: String(req.body.reason).trim() }) });
});
app.put("/api/leaves/:id/status", authenticate, allow("admin", "hr", "manager"), async (req, res) => {
  if (!["Approved", "Rejected"].includes(req.body.status)) return res.status(400).json({ message: "Choose Approved or Rejected." });
  const current = await Leave.findById(req.params.id).populate("employee", "department");
  if (!current) return res.status(404).json({ message: "Leave request not found." });
  if (req.user.role === "manager") {
    const departmentIds = await Department.find({ manager: req.user.name }).distinct("_id");
    if (!departmentIds.some((id) => String(id) === String(current.employee?.department))) return res.status(403).json({ message: "You can only review requests from your department." });
  }
  const leave = await Leave.findByIdAndUpdate(req.params.id, { status: req.body.status, reviewedBy: req.user.name }, { new: true, runValidators: true });
  if (!leave) return res.status(404).json({ message: "Leave request not found." });
  res.json({ leave });
});

app.get("/api/payroll", authenticate, async (req, res) => {
  const filter = ["employee", "manager"].includes(req.user.role) ? { employee: { $in: await employeeIdsFor(req.user) } } : {};
  const payroll = await populateEmployee(Payroll.find(filter)).sort({ period: -1 }).limit(300);
  res.json({ payroll });
});
app.post("/api/payroll", authenticate, allow("admin", "hr"), async (req, res) => {
  const employee = await Employee.findById(req.body.employee);
  const period = String(req.body.period || "");
  if (!employee || !/^\d{4}-\d{2}$/.test(period)) return res.status(400).json({ message: "Choose an employee and a valid payroll month." });
  const baseSalary = Number(req.body.baseSalary ?? employee.salary);
  const allowances = Number(req.body.allowances || 0);
  const deductions = Number(req.body.deductions || 0);
  if ([baseSalary, allowances, deductions].some((n) => !Number.isFinite(n) || n < 0) || deductions > baseSalary + allowances) return res.status(400).json({ message: "Enter valid salary amounts. Deductions cannot exceed earnings." });
  const payroll = await Payroll.create({ employee: employee._id, period, baseSalary, allowances, deductions, netPay: baseSalary + allowances - deductions, status: "Processed" });
  res.status(201).json({ payroll: await payroll.populate("employee", "employeeId name email department designation") });
});

app.use((err, _req, res, _next) => {
  if (err.code === 11000) return res.status(409).json({ message: "A record with that ID, email, or period already exists." });
  if (err.name === "ValidationError" || err.name === "CastError") return res.status(400).json({ message: err.message });
  console.error(err);
  res.status(500).json({ message: "Something went wrong. Please try again." });
});

app.listen(PORT, "0.0.0.0", () => console.log("HRMS API listening on port " + PORT));

async function connectDatabase() {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    console.error("MONGO_URI is missing. Add it to Backend/.env to enable application data.");
    return;
  }
  try {
    await mongoose.connect(uri);
    databaseConnected = true;
    console.log("MongoDB connected.");
    if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
      const email = process.env.ADMIN_EMAIL.trim().toLowerCase();
      if (!await User.exists({ email })) {
        await User.create({
          name: process.env.ADMIN_NAME || "HR Administrator",
          email,
          password: await hashPassword(process.env.ADMIN_PASSWORD),
          role: "admin"
        });
        console.log("Initial administrator account created.");
      }
    }
  } catch (error) {
    console.error("MongoDB connection failed: " + error.message);
    setTimeout(connectDatabase, 15000).unref();
  }
}
connectDatabase();

