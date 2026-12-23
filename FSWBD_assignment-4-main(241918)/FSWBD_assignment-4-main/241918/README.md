# FixFlow — Assignment 4
## Campus maintenance and service dispatch

**Air University Islamabad Campus · Full Stack Web Development (CS-301)**  
**Roll number:** 241921  
**Assignment:** 4 — Full-stack ReactJS application

FixFlow extends the student's Assignment 3 NestJS + PostgreSQL backend with an original ReactJS interface. The original role model, database entities, access control, request workflow, transaction-based capacity checks, Postman collection and API tests are retained.

## Quick start

Requirements: Node.js 20 or later, npm, and PostgreSQL. The included Docker Compose file is an optional way to start PostgreSQL without installing it manually.

**1. Start PostgreSQL**

From the assignment folder (the folder containing this README), run:

```bash
docker compose up -d postgres
```

Alternatively, use an existing PostgreSQL server, create a database named `fixflow` and configure its credentials in `.env`. The ZIP includes a local demo `.env` with PostgreSQL host 127.0.0.1, port 5432, user postgres, password postgres, database fixflow. Change the password and JWT secret for any non-local deployment. No external database account or secret is required.

**2. Install backend and frontend dependencies**

```bash
npm run install:all
```

**3. Run both applications**

```bash
npm run dev
```

Open **http://127.0.0.1:5173**. The NestJS API runs at http://localhost:3000/api. The React development server proxies /api requests to the NestJS server, so there is no need for a browser CORS workaround. Startup creates the database tables and seeds demo data only if the users table is empty.

If you prefer two separate terminals:

```bash
npm run start:dev
```
```bash
npm run dev --prefix frontend
```

Both terminal processes must remain running. If port 3000 is changed, also update the API proxy target in `frontend/vite.config.js`.

## Demo accounts

All demo accounts use password **Password123!**

| Role | Name | Email |
| --- | --- | --- |
| Requester | Ayesha Khan | ayesha.requester@air.edu.pk |
| Requester | Bilal Ahmed | bilal.requester@air.edu.pk |
| Technician | Usman Tariq | usman.tech@air.edu.pk |
| Technician | Hamza Raza | hamza.tech@air.edu.pk |
| Technician | Saad Mahmood | saad.tech@air.edu.pk |
| Dispatcher | Zainab Malik | zainab.dispatcher@air.edu.pk |

The login page offers sample credentials for each role. The public registration form creates a requester; it does not allow role escalation. To demonstrate new records, create and track a service request through the different accounts.

## Assignment 4 functionality

- **Requester:** register and log in; see own dashboard, filter and search their requests, submit, edit or cancel open requests, confirm a resolved repair or reopen it, and submit feedback on a closed request.
- **Dispatcher:** system-wide dashboard with category counts, technician workloads and feedback; view tickets and assign eligible technicians; create, edit, activate or deactivate service categories.
- **Technician:** dashboard with own assigned work; see job details, start work and submit a resolution note.
- **Shared components:** navigational sidebar, responsive layouts, request tables, status/priority pills, form validation, loading/error/empty states, chronological status history, role-restricted routes and session-expiration handling.
- **State management:** React Context manages authenticated user state; hooks manage form, loading, filter, server response and mutation states. Session storage retains the current tab's JWT. React Router controls navigation and role-restricted routes.
- **Connectivity:** UI uses fetch with bearer authorization, talks to real NestJS API endpoints, unwraps the API response, and refreshes server data after mutations. TypeORM persists data to PostgreSQL; authorization and business rules are enforced in the backend.

### Repair lifecycle demonstration

1. As a requester, submit an Electrical request, then edit it while OPEN.
2. Sign in as dispatcher, open the request and assign an available eligible Electrical technician (Usman Tariq).
3. Sign in as Usman, start the job, and mark it resolved with a resolution note of at least 20 characters.
4. Return to the requester, confirm the fix and submit feedback.
5. The status history and dashboard show data from the API at each step.

Cancellation and reopening are alternative paths available at the appropriate states. The assignment uses the original three application roles (Requester, Technician, Dispatcher), not newly invented roles.

## Build & preview

```bash
npm run build:all
```

Start the compiled API using `npm run start:prod` and the built frontend with `npm run start:web` in separate terminals. Preview the website at http://127.0.0.1:4173. PostgreSQL must remain running.

## Tests

Use an isolated PostgreSQL database called `fixflow_test`:
```bash
docker compose exec postgres createdb -U postgres fixflow_test
npm run test:e2e
```

If using a local PostgreSQL installation, create `fixflow_test` in it instead. The suite resets only the test database by default; `FIXFLOW_TEST_DB` may explicitly select a different expendable database. Never point it at a database with valuable data.

The backend acceptance suite covers auth, authorization, role scoping, validation, all workflow transitions, feedback, capacity, concurrent writes, filters, pagination, category deactivation, storage provider replacement and the new dispatcher dropdown APIs.

**Reset demo data (destructive):** `npm run seed` clears the configured application database and restores the original seed data. No reset is required for a normal startup.

## Project layout

```
frontend/
  src/
    api.js             HTTP client
    state.jsx          Authentication context and data hooks
    main.jsx           Application routes
    components/        Reusable UI and layout
    pages/             Role-aware pages and forms
    styles.css         Responsive interface styles
  package.json
  vite.config.js
src/                   Original NestJS backend with small UI-oriented additions
test/                  PostgreSQL E2E tests
scripts/               Development and test launchers
docs/                  Architecture and integration notes
postman/               Original API collection
docker-compose.yml     Optional PostgreSQL server
.env                   Local development settings
```

## API reference

All successful responses are wrapped as `{ success: true, data, requestId }`. Protected endpoints require `Authorization: Bearer <accessToken>` (the frontend sends this automatically).

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | /api/auth/register | Register requester |
| POST | /api/auth/login | Sign in |
| GET | /api/dashboard | Role-specific dashboard |
| GET | /api/categories | Active service categories |
| GET | /api/categories/all | Dispatcher: all categories |
| POST | /api/categories | Dispatcher: create category |
| PATCH | /api/categories/:id | Dispatcher: edit category |
| GET | /api/requests | Scoped list / filters / pagination |
| POST | /api/requests | Requester: submit request |
| GET | /api/requests/:id | Request, assignment, history, feedback |
| PATCH | /api/requests/:id | Requester: edit open request |
| GET | /api/requests/:id/eligible-technicians | Dispatcher: skill and capacity matches |
| POST | /api/requests/:id/assign | Dispatcher assignment |
| POST | /api/requests/:id/start | Technician starts work |
| POST | /api/requests/:id/resolve | Technician resolves job |
| POST | /api/requests/:id/close | Requester confirms repair |
| POST | /api/requests/:id/reopen | Requester reopens issue |
| POST | /api/requests/:id/cancel | Requester cancels open issue |
| POST | /api/requests/:id/feedback | Requester submits rating/comment |

The original Postman collection and Assignment 3 architecture documentation are retained for continuity. New routes are documented above.

**AI assistance:** AI coding assistance was used to build and verify the Assignment 4 React interface and integration on the supplied Assignment 3 backend. Review and understand the source and your institution's originality and AI-assistance requirements before submission.
