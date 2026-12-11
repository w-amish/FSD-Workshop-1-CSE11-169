import React from 'react'

export const money = (n) => '₹' + n.toLocaleString('en-IN')
export const person = (people, id) => people.find((p) => p._id === id)?.name || 'Unassigned'
export const total = (rows, key) => rows.reduce((sum, row) => sum + row[key], 0)
export const options = (rows) =>
  rows.map((row) => (
    <option key={row._id} value={row._id}>
      {row.name}
    </option>
  ))

export function Table({ head, rows }) {
  return (
    <div className="panel table-responsive">
      <table className="table align-middle mb-0">
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((cells, i) => (
            <tr key={i}>
              {cells.map((cell, j) => (
                <td key={j}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <p className="text-center my-5">No records to display.</p>}
    </div>
  )
}

export function Form({ title, onSave, close, children }) {
  async function submit(event) {
    event.preventDefault()
    const form = event.currentTarget
    const values = Object.fromEntries(new FormData(form))
    for (const field of form.querySelectorAll('input[type=number]')) {
      values[field.name] = field.valueAsNumber
    }
    if (await onSave(values)) close()
  }
  return (
    <form className="panel mb-4" onSubmit={submit}>
      <h4>{title}</h4>
      <div className="fields">{children}</div>
      <div className="d-flex gap-2 mt-4">
        <button className="primary">Save</button>
        <button type="button" onClick={close}>
          Cancel
        </button>
      </div>
    </form>
  )
}

export function Field({ label, name, value, type = 'text', children, optional = false }) {
  return (
    <label>
      {label}
      {children ? (
        <select name={name} defaultValue={value} required={!optional}>
          {children}
        </select>
      ) : (
        <input
          name={name}
          type={type}
          defaultValue={value}
          required={!optional}
          min={type === 'number' ? 0 : undefined}
          minLength={type === 'password' ? 8 : undefined}
          autoComplete={type === 'password' ? 'new-password' : 'off'}
        />
      )}
    </label>
  )
}
