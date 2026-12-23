# FixFlow Architecture, Concurrency & Request Lifecycle Evidence

**Roll Number:** 241921

## 1. Modular Architecture & Custom Injection Token (`FIXFLOW_STORE`)

The application is organized into six cohesive NestJS modules:
- `StorageModule`: Defines the `FIXFLOW_STORE` symbol token (`src/storage/storage.tokens.ts`), typed `FixFlowStore` contract (`src/storage/storage.interface.ts`), and binds `TypeOrmFixFlowStore` (`src/database/typeorm-fixflow.store.ts`) backed by PostgreSQL + TypeORM entities (`src/database/entities/*`). (`InMemoryFixFlowStore` remains available in `src/storage/in-memory-fixflow.store.ts`.)
- `UsersModule` & `AuthModule`: Handle password hashing (`bcryptjs`), normalized email uniqueness, JWT issuance (`@nestjs/jwt`), `JwtAuthGuard`, `@Roles()` decorator, and `RolesGuard`.
- `CategoriesModule`, `RequestsModule`, `ReportsModule`: Controllers handle HTTP routing, status codes, and `PositiveIntPipe` parameter validation; services enforce ownership, capacity limits, and state transitions using constructor-injected `@Inject(FIXFLOW_STORE)`.

### Storage Provider Replacement Demo (`npm run demo:fake-store`)
`src/demo-fake-store.ts` overrides `FIXFLOW_STORE` with `FakeLoggingStore` via NestJS's `.overrideProvider(FIXFLOW_STORE).useValue(...)` without modifying `CategoriesService` or any other business service:
```text
[FakeLoggingStore] listCategories(onlyActive=true)
Categories returned by CategoriesService with FakeLoggingStore:
[
  {
    "id": 99,
    "name": "Fake HVAC",
    "description": "Injected via FakeLoggingStore custom provider override",
    "active": true
  }
]
```

---

## 2. Concurrency Strategy

All mutating operations (registration, category creation/update, request creation, editing, assignment, status transitions, reopening, and feedback) execute inside `store.withLock(async () => { ... })`. `TypeOrmFixFlowStore.withLock` executes inside a real PostgreSQL transaction (`DataSource.transaction`) using `AsyncLocalStorage<EntityManager>` and `pg_advisory_xact_lock(742910)`, so read-check-write sequences (such as verifying the 5-request requester limit or 3-job technician limit) are atomic and automatically roll back on failure. Competing concurrent `Promise.all` requests in `test/app.e2e-spec.ts` confirm that capacity limits hold in PostgreSQL and rejected requests leave state and audit history untouched.

---

## 3. Request Lifecycle Evidence (`POST /api/requests`)

Global `ValidationPipe` (`transform: true`, `whitelist: true`, `forbidNonWhitelisted: true`), `RequestContextMiddleware` (`*`), `APP_INTERCEPTOR` (`ResponseWrapperInterceptor`), and controller-level `@UseGuards(JwtAuthGuard, RolesGuard)` were instrumented with `LIFECYCLE_TRACE=true`:

### A. Successful Request (`201 Created`)
```text
[HTTP] [Lifecycle:Middleware:Enter] [5f1bc102-71be-42e3-8353-7a7046cd5899] POST /api/requests
[JwtAuthGuard] [Lifecycle:Guard:JwtAuthGuard] [5f1bc102-71be-42e3-8353-7a7046cd5899] Validating token for POST /api/requests
[RolesGuard] [Lifecycle:Guard:RolesGuard] [5f1bc102-71be-42e3-8353-7a7046cd5899] Checking roles (REQUESTER)
[ResponseWrapperInterceptor] [Lifecycle:Interceptor:Enter] [5f1bc102-71be-42e3-8353-7a7046cd5899] POST /api/requests
[RequestsController] [Lifecycle:Controller:RequestsController.create] [5f1bc102-71be-42e3-8353-7a7046cd5899] Executing handler for user #1
[ResponseWrapperInterceptor] [Lifecycle:Interceptor:Exit] [5f1bc102-71be-42e3-8353-7a7046cd5899] Wrapping response
[HTTP] [5f1bc102-71be-42e3-8353-7a7046cd5899] POST /api/requests -> 201 (6.44ms)
```
All stages execute in order: Middleware -> Guards -> Interceptor (enter) -> ValidationPipe -> Controller/Service -> Interceptor (exit) -> Middleware `res.on('finish')`.

### B. Authentication Failure (`401 Unauthorized`)
```text
[HTTP] [Lifecycle:Middleware:Enter] [8c250125-f632-4442-8600-5221b57d7f47] POST /api/requests
[JwtAuthGuard] [Lifecycle:Guard:JwtAuthGuard] [8c250125-f632-4442-8600-5221b57d7f47] Validating token for POST /api/requests
[HTTP] [8c250125-f632-4442-8600-5221b57d7f47] POST /api/requests -> 401 (1.62ms)
```
**Skipped stages:** `RolesGuard`, `ResponseWrapperInterceptor` (enter & exit), `ValidationPipe`, `RequestsController`, and `RequestsService`. The middleware `finish` hook still logs the `401` response and attaches `X-Request-Id`.

### C. Validation Failure (`400 Bad Request`)
```text
[HTTP] [Lifecycle:Middleware:Enter] [50f29ecb-01f4-40cb-84ef-ae577f96b012] POST /api/requests
[JwtAuthGuard] [Lifecycle:Guard:JwtAuthGuard] [50f29ecb-01f4-40cb-84ef-ae577f96b012] Validating token for POST /api/requests
[RolesGuard] [Lifecycle:Guard:RolesGuard] [50f29ecb-01f4-40cb-84ef-ae577f96b012] Checking roles (REQUESTER)
[ResponseWrapperInterceptor] [Lifecycle:Interceptor:Enter] [50f29ecb-01f4-40cb-84ef-ae577f96b012] POST /api/requests
[ResponseWrapperInterceptor] [Lifecycle:Interceptor:Error] [50f29ecb-01f4-40cb-84ef-ae577f96b012] Error propagated: Bad Request Exception
[HTTP] [50f29ecb-01f4-40cb-84ef-ae577f96b012] POST /api/requests -> 400 (3.37ms)
```
**Skipped stages:** `RequestsController`, `RequestsService`, and `ResponseWrapperInterceptor` normal exit wrapping (the error stream propagates standard NestJS 400 JSON without wrapping).

---

## 4. E2E Acceptance Suite Output (`npm run test:e2e`)

```text
PASS test/app.e2e-spec.ts (28.839 s)
  FixFlow API (e2e) - Full Acceptance Suite
    1. Registration, Login, and Access Control
      √ registers a requester, normalizes email, rejects duplicate/weak password/role escalation
      √ rejects missing, invalid, and expired tokens with 401, and cross-role/cross-owner access with 403
    2. Full Workflow, Feedback, and Dashboards
      √ completes OPEN -> ASSIGNED -> IN_PROGRESS -> RESOLVED -> CLOSED, submits feedback, and updates dashboards
    3. Validation, Pipes, and Prohibited Fields
      √ rejects short descriptions, unknown fields, malformed IDs, invalid enums, and invalid pagination
    4. Limits, State Rules, Reopen, and Feedback Attribution
      √ enforces 5 active requests per requester, 3 active jobs per technician, and unsupported category rejection
      √ rejects early completion, unassigned tech actions, post-assignment edits, and handles reopen + re-attribution
    5. Search, Filters, Pagination, Category Deactivation, and Concurrency
      √ supports combined filters, user scoping, and category deactivation without removing history
      √ prevents competing concurrent creation requests from exceeding the 5-request limit
    6. Storage Provider Replacement
      √ replaces FIXFLOW_STORE with a fake implementation without editing business services

Test Suites: 1 passed, 1 total
Tests:       9 passed, 9 total
```
