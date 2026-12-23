# Assignment 4: React integration

The NestJS application from Assignment 3 remains at the project root, with its TypeORM database module, six relational entities, JWT auth, validation DTOs and transactional store. The added frontend resides in frontend/.

## Request flow

1. React Router resolves the requested page.
2. The authentication context checks the current user and protected route role.
3. A page component uses the API client to issue an HTTP request through the Vite proxy.
4. NestJS guards authenticate the JWT and enforce role permissions. DTOs validate incoming data.
5. The service applies status rules and ownership checks, then uses the PostgreSQL-backed storage service.
6. The API wraps the response in {success, data, requestId}; the client extracts data and renders it.
7. After a successful write, the page reloads the relevant resource to show current server state.

## Backend changes

- GET /api/categories/all allows dispatchers to see and reactivate inactive categories.
- GET /api/requests/:id/eligible-technicians supplies only available technicians with supported categories (up to three active assignments).
- Assignment itself continues to enforce matching category and capacity inside its database transaction, even if the UI's displayed list becomes stale.
- The new tests assert that requester tokens cannot access the dispatcher-only endpoints.
- Existing schema, entities, storage, seeded accounts and service routes remain unchanged.
- Docker Compose and a development-only .env provide reproducible PostgreSQL setup.

The UI intentionally does not hard-code tickets, dashboard counts, or category catalogs. Demo login buttons fill the credentials from the original seed list, then authenticate over the real API.

## Verification performed

- Node.js v24.24.0: NestJS TypeScript compilation passed.
- Vite: React production build passed (HTML, JS and CSS bundles generated).
- Real PostgreSQL 19 test instance: all 10 backend E2E tests passed.
- HTTP through the frontend Vite proxy: authenticated login, list, create, read, cancel and read-back all passed.
- Headless Chromium: requester, dispatcher and technician logins; requester create and edit; assignment, start, resolve, close and feedback; dispatcher category create, deactivate, reactivate and edit; requester registration all passed.
- The browser run reported no uncaught JavaScript errors or HTTP errors.
- The submitted archive intentionally excludes node_modules, generated build directories, test database data and temporary logs.
