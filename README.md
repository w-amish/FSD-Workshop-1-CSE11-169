# FSD Workshop — CSE 11, 169

Full Stack Development workshop labs and retained projects.

## Labs

Run commands from the lab directory. Install dependencies only where the lab has a package dependency list.

| Lab | Topic | Location | Run |
| --- | --- | --- | --- |
| 1 | Node events and DOM-style event dispatch | `backend/Lab1` | `npm start`; `npm run dom` |
| 2 | Async file handling and promises | `backend/Lab2` | `npm start`; `npm run files` |
| 3 | Core HTTP server and CRUD routes | `backend/Lab3` | `npm start` (port 3000); Postman collection in `backend/Lab3/postman` |
| 4 | React app | `Frontend/reactapp` | `npm install`, then `npm run dev` |
| 5–6 | Combined Express, CRUD, file, and MongoDB exercises | `backend/Lab5-6` | `npm install`; copy `.env.example` to `.env`; `npm start` (port 3000) |
| 7 | HR Management System API | `backend/Lab7` | Set `MONGO_URI`, then `npm install` and `npm start` (port 5000 by default) |

### Lab notes

- Labs 1–3 use Node.js built-ins and need no third-party packages.
- Lab 2's `npm run files` writes to `userData.txt`; the script demonstrates create, read, and append operations.
- Labs 3 and 5–6 both use port 3000. Run one server at a time.
- Lab 5–6's `npm run assignment` starts the file-backed assignment on port 3001 by default. `client.js` reads its MongoDB URL from `MONGO_URL` in `.env`.
- Lab 7 uses `MONGO_URI`. No `.env.example` is tracked for Lab 7; create a private `.env` with that setting if needed. The existing Lab 7 source and history are retained.
- `Frontend/reactapp` is the retained Lab 4 app and includes the API tester and dashboard UI. The source repository's separate React dashboard was not copied because it overlaps this app; the combined Lab 5–6 static UI is included under `backend/Lab5-6/public`.

## Other retained projects

- **Student Management System** — `student_management_react_project1/`. Install and run the backend with `npm install` and `node server.js` in `backend/`; install and run the frontend with `npm install` and `npm run dev` in `frontend/frontend/`.
- **PeopleOS HRMS** — `FSDProject2/`. Follow its project README; from its root, run `npm install` and `npm run dev`. Configure its private backend environment file from `Backend/.env.example`.
- **Earlier React starter copy** — `FSD-Workshop-1-CSE11-169/reactapp/`. This is retained as committed.

## Dependencies

Each runnable app has its own `package.json` and lockfile. Install from that app's directory. The root `package.json` only provides convenience scripts; it has no shared runtime dependencies.

## Imported source

The selected backend lab history comes from [Ajit Pandey's FSD-Sem3-Aj repository](https://github.com/Ajit-Pandeyy/FSD-Sem3-Aj). Imported commit authorship and original dates are retained. The source's Lab 7, HRMS project, unrelated `Project-1`, generated files, and OS-specific files are excluded.
