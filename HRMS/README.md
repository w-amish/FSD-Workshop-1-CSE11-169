# PeopleDesk HRMS

A beginner project with a React frontend and a Node.js / Express backend. Both run at the same address. Start in the **HRMS** folder, where this file lives.

## Run on Windows

Use Node.js 22.12+ or 24. Open PowerShell in this folder and run

```powershell
npm.cmd install
npm.cmd start
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). Use Ctrl+C in the terminal to stop. Run `npm.cmd start` again after changing code. It builds React with Vite and starts Express. You only need to install dependencies again if they change.

## Try the app

1. Create the first admin with your name, email and a password of at least 8 characters. Use fictional data for practice.
2. Open **Employees → Add employee**. Create a Manager and remember the email and password.
3. Open **Departments → Add department**. Create Sales and select that manager.
4. Add an Employee in Sales. Set monthly basic pay to 20000. To update a profile, click **View → Edit**.
5. Sign out and sign in as the employee. Check in, check out, and request leave. Select a month under Attendance for the report.
6. Sign in as the manager. Open Leave and approve the employee's request. The manager sees employees in departments they manage. Membership alone does not grant manager access.
7. Sign in as admin. Generate a salary slip with 1500 allowances and 300 deductions. The employee can now open Payroll and print or save the ₹21,200 slip as a PDF.

Only admins register additional accounts. Active employees can sign in. Use inactive status to preserve past records. Employees with no history or manager assignments can be deleted.

## Choose storage

The default is a local practice file at `backend/hrms.local.json`. It persists across restarts. For the MERN version, start MongoDB locally, stop the app, then run the following in PowerShell.

```powershell
$env:MONGODB_URI = "mongodb://127.0.0.1:27017/peopledesk"
npm.cmd start
```

The app uses Mongoose when this variable is set. The two stores are independent. A new database starts with admin setup. To return to file mode, stop the app and run `Remove-Item Env:MONGODB_URI` in that terminal before starting again.

## How the code fits together

- `frontend/index.html` provides the page. `main.jsx` mounts React, manages login and uses React Router for navigation. Axios sends requests to Express.
- `frontend/pages.jsx` contains each screen. `components.jsx` supplies shared tables, fields and forms. Bootstrap and `style.css` handle layout.
- `backend/server.js` selects storage and serves the built frontend. `app.js` checks permissions, validates requests and handles routes.
- `backend/auth.js` uses random salts and Node's scrypt to hash passwords. Express stores the signed-in user ID in a server session. The browser receives an HTTP-only session cookie.
- `backend/database.js` defines the Mongoose schemas and local file operations. The employee record doubles as the login account.

Follow a check-in from the Attendance button to the Axios save function, then to the check-in route and finally the database save function.

## Data relationships

| Collection | References | Purpose |
| --- | --- | --- |
| employees | department → departments | Account, role, contact details, status and basic pay |
| departments | manager → employees | Name, description and assigned manager |
| attendance | employee → employees | One check-in and check-out per day |
| leaves | employee → employees | Date range, reason, type and decision |
| payroll | employee → employees | One salary slip per month with amounts saved at issue time |

## API guide

All paths start with `/api`. Send JSON and keep the login cookie. GET requests return only records the current account may see.

| Method and path | What it does |
| --- | --- |
| GET /auth/me | Check first-time setup, account ID and date |
| POST /auth/register | Create first admin or add an account as admin |
| POST /auth/login | Sign in with email and password |
| POST /auth/logout | End session |
| GET /employees | View self, team or directory |
| POST /employees, PUT /employees/:id, DELETE /employees/:id | Admin creates, updates or deletes a profile |
| GET /departments | List accessible departments |
| POST /departments, PUT /departments/:id | Admin saves name, description and manager ID |
| GET /attendance | Retrieve daily records |
| POST /attendance/checkin, POST /attendance/checkout | Record current time for self |
| GET /leaves, POST /leaves | List requests or apply with type, start, end and reason |
| PUT /leaves/:id/status | Manager or admin sets Approved or Rejected for someone else |
| GET /payroll | View own slips or all slips as admin |
| POST /payroll | Admin sends employee ID, month, allowances and deductions |

See `backend/test.js` for example requests. Run `npm.cmd test` to exercise the API using temporary records in memory.

## Practice rules and limits

- Dates use India Standard Time. A check-in counts as present. Absent counts all other active employees, including people on leave. Hours use elapsed time rounded to two decimals.
- Everyone gets 24 calendar days per year across all leave types. Pending and approved requests reserve days. Split requests across years. A second admin is needed to decide the first admin's leave if they have no manager.
- Amounts are whole rupees. Net pay equals monthly basic pay plus allowances minus deductions.
- This is a local, single-server learning app. Sessions expire after eight hours or on restart. The local data file contains personal information and password hashes. Keep it private. Use sample records only.
