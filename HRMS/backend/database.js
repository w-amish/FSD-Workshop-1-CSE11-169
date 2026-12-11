import mongoose from 'mongoose'
import { readFileSync, writeFileSync, renameSync, existsSync } from 'node:fs'
import { randomUUID } from 'node:crypto'

// Each property describes one collection. References store the related record's ID.
const fields = {
  employees: {
    name: String,
    email: { type: String, unique: true },
    passwordHash: String,
    phone: String,
    designation: String,
    joiningDate: String,
    salary: Number,
    department: { type: String, ref: 'departments' },
    role: String,
    active: Boolean,
  },
  departments: { name: String, description: String, manager: { type: String, ref: 'employees' } },
  attendance: { date: String, checkIn: String, checkOut: String, hours: Number },
  leaves: {
    type: String,
    start: String,
    end: String,
    days: Number,
    reason: String,
    status: String,
  },
  payroll: { month: String, basic: Number, allowances: Number, deductions: Number, net: Number },
}

export async function openDatabase(uri, file) {
  if (uri) {
    await mongoose.connect(uri)
    const models = {}
    for (const [name, properties] of Object.entries(fields)) {
      const schema = new mongoose.Schema({ _id: String, ...properties }, { versionKey: false })
      if (['attendance', 'leaves', 'payroll'].includes(name)) {
        schema.add({ employee: { type: String, ref: 'employees' } })
      }
      if (name === 'attendance') schema.index({ employee: 1, date: 1 }, { unique: true })
      if (name === 'payroll') schema.index({ employee: 1, month: 1 }, { unique: true })
      models[name] = mongoose.model(name, schema, name)
    }
    return {
      all: (name) => models[name].find().lean(),
      async save(name, record) {
        const id = record._id || randomUUID()
        await models[name].replaceOne({ _id: id }, { ...record, _id: id }, { upsert: true })
        return id
      },
      remove: (name, id) => models[name].deleteOne({ _id: id }),
    }
  }

  // Local practice mode. Tests omit the file so they never touch real records.
  const data = file && existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}
  for (const name of Object.keys(fields)) data[name] ??= []
  function commit(name, rows) {
    if (file) {
      writeFileSync(file + '.tmp', JSON.stringify({ ...data, [name]: rows }, null, 2))
      renameSync(file + '.tmp', file)
    }
    data[name] = rows
  }
  return {
    all: (name) => structuredClone(data[name]),
    save(name, record) {
      const id = record._id || randomUUID()
      const rows = data[name].filter((row) => row._id !== id)
      commit(name, [...rows, { ...record, _id: id }])
      return id
    },
    remove(name, id) {
      commit(
        name,
        data[name].filter((row) => row._id !== id),
      )
    },
  }
}
