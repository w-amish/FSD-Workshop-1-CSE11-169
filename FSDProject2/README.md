# PeopleOS HRMS

A MERN-stack human resources workspace.

## Run locally

From the project root in VS Code:

    npm run dev

The React website runs at http://localhost:5000. The Express API runs on port 5001. Vite forwards /api requests to the API.

## MongoDB Compass

The app uses the local MongoDB server at mongodb://127.0.0.1:27017/hrms. Open that URI in MongoDB Compass to browse the users, employees, departments, attendances, leaves, and payrolls collections. MongoDB data is stored in Backend/data and excluded from Git.

## First administrator

The initial admin credentials are in Backend/.env. After MongoDB connects, the server creates the admin account if it does not already exist. Keep Backend/.env private; Git ignores it. New registrations receive the Employee role. Admin and HR can manage employee records and departments, and Admin, HR, and Managers can review leave requests.

Sessions use an HTTP-only cookie and are stored in memory until the API restarts. Passwords are hashed with Node.js scrypt.

## Included modules

- Role-aware login and employee registration
- Employee directory with search, profile fields, department, status, salary, edit, and delete
- Department creation, update, headcount, and guarded deletion
- Check-in and check-out with timestamps, work-hour calculation, and attendance history
- Casual, sick, and earned leave requests with approval or rejection
- Payroll entries with base pay, allowances, deductions, and net pay
- Dashboard cards, department distribution, attendance trend, and pending leave requests

## API overview

- POST /api/auth/register, POST /api/auth/login, POST /api/auth/logout, GET /api/auth/me
- GET /api/dashboard
- GET|POST /api/employees, PUT|DELETE /api/employees/:id
- GET|POST /api/departments, PUT|DELETE /api/departments/:id
- GET /api/attendance, POST /api/attendance/checkin, POST /api/attendance/checkout
- GET|POST /api/leaves, PUT /api/leaves/:id/status
- GET|POST /api/payroll
- GET /api/health
