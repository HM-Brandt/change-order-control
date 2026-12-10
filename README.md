# Change Order Cost Control

React frontend where the managers' supervisor reviews Change Orders by job and captures their costs.

## Requirements

- Node 22
- pnpm 11 (the version is pinned in `package.json` → `packageManager`). The simplest way to get it
  is through corepack, which ships with Node:

  ```sh
  corepack enable
  ```

## Setup

1. Install the dependencies:

   ```sh
   pnpm install
   ```

2. Copy `.env.example` to `.env.local` and set `DEV_PROXY_GATEWAY_TARGET` to the gateway origin
   (for example `https://api-gateway-px44.onrender.com`). `.env.local` is not versioned; never put
   credentials in it.
3. Have job-management running on `http://localhost:8083` (or set `DEV_PROXY_JOB_MANAGEMENT_TARGET`).
   In dev, Vite proxies `/api/v2/job-management` to job-management and every other `/api` route to
   the gateway, so the app calls its own origin.

## Scripts

| Script          | What it does                                          |
| --------------- | ----------------------------------------------------- |
| `pnpm dev`      | Dev server on `http://localhost:5173` with the proxy  |
| `pnpm build`    | Type-checks (`tsc -b`) and builds into `dist/`        |
| `pnpm lint`     | ESLint, including the Atomic Design import boundaries |
| `pnpm test`     | Unit and integration tests (Vitest)                   |
| `pnpm test:e2e` | End-to-end tests (Playwright); see [E2E tests](#e2e-tests) |

**Windows**: run the scripts from a path whose drive letter is upper case (`C:\...`, not `c:\...`).
Vitest fails when the working directory starts with a lower-case drive letter.

## E2E tests

`pnpm test:e2e` starts Vite in the `e2e` mode on `http://localhost:5174` (its own port, so a regular
`pnpm dev` on 5173 is never reused) and runs Playwright against it. That mode reads `.env.e2e`
(versioned, no secrets), where `VITE_MOCK_API=true` makes MSW answer every endpoint (login, jobs,
employees, change orders, costs and the PDF reports) with the fixtures in `src/mocks/fixtures`. It
does not need the gateway or job-management.

- Dev sign-in credentials in that mode: `boss@example.com` / `e2e-password`.
- The header shows a "Mock API" chip.
- To open it by hand:

  ```sh
  pnpm exec vite --mode e2e --port 5174
  ```

- Saved costs live in memory and are lost when the page reloads.

## Production build check

Builds the app under a base path and serves it as production would (no dev sign-in, no catalog, no
mocks). From PowerShell:

```powershell
$env:VITE_BASE_PATH='/change-orders/'; $env:VITE_LOGIN_URL='https://example.com/login'
pnpm build
pnpm exec vite preview --port 4173   # static server with SPA fallback; same base path and proxy
```

1. Open `http://localhost:4173/change-orders/` without a token: it redirects to
   `https://example.com/login`.
2. Store a valid `auth_token` (and `refresh_token`) in the `localStorage` of `localhost:4173` and
   reload: the job list loads.
3. Reload `http://localhost:4173/change-orders/change-orders/20`: the detail page shows (SPA
   fallback).
4. `http://localhost:4173/change-orders/_catalog` does not show the component catalog, and there is
   no sign-in form.
5. `dist/` contains none of "Component catalog", the dev sign-in hint, "Mock costs" or "Mock API":

   ```powershell
   Select-String -Path dist\assets\*.js -Pattern 'Component catalog','Development sign-in','Mock costs','Mock API' -SimpleMatch
   ```

   `public/mockServiceWorker.js` is copied to `dist/`, but the production build never registers it.

## Shared session

The app does not have its own login: it reuses the session that the shared login app leaves in
`localStorage`.

- `auth_token`: the access token (a JWT). It is sent as `Authorization: Bearer <auth_token>` and
  lasts **15 minutes**.
- `refresh_token`: an opaque token used with `POST /api/auth/refresh` (body `{ "refreshToken" }`).
  It **rotates and is single-use**: every refresh returns a new pair, and reusing an old refresh
  token is rejected with `401 Refresh token revoked`.
- `localStorage` is shared per origin, so the app **must be served on the same origin** as the login
  app (it can live under its own base path, `VITE_BASE_PATH`).
- When a request gets a 401, the app refreshes once (shared by every request in the tab and, where
  the browser supports `navigator.locks`, by every tab of this app), stores both new tokens and
  retries the request. If another tab or app already stored a new token, that one is used instead.
- If the refresh is rejected or there is no `refresh_token`, the session ends: both tokens are
  removed and the app redirects to `VITE_LOGIN_URL` (production) or shows the dev sign-in page.
  A network error during the refresh does not end the session; the request just fails.
- **Signing out in another tab or app** (removing `auth_token`) ends the session in every open tab
  of this app as well.

## Dev sign-in

In dev, without `auth_token` the app shows a sign-in form (email and password). It calls
`/api/auth/login` through the Vite proxy (`pnpm dev` must be running, with the gateway reachable at
`DEV_PROXY_GATEWAY_TARGET`) and stores `auth_token` and `refresh_token` in `localStorage`. Use a
test user of your own; this repository does not include credentials. Wrong credentials show
"Invalid email or password." and store nothing. The production build does not include this form:
without a token it redirects to `VITE_LOGIN_URL`.

As an alternative, set the tokens by hand:

1. Sign in through the dev proxy:

   ```sh
   curl -X POST http://localhost:5173/api/auth/login -H "Content-Type: application/json" -d '{"email":"<your-email>","password":"<your-password>"}'
   ```

   The response is `{ "token": "...", "refreshToken": "...", "userId": "..." }`. Wrong credentials
   return `401 Login error: Bad credentials`.

2. In the browser console at `http://localhost:5173`, store both tokens and reload:

   ```js
   localStorage.setItem('auth_token', '<token>');
   localStorage.setItem('refresh_token', '<refreshToken>');
   ```

## Environment variables

| Variable                          | Description                                                                                  |
| --------------------------------- | -------------------------------------------------------------------------------------------- |
| `VITE_GATEWAY_URL`                | Gateway origin, without path. Empty = same origin (in dev, through the Vite proxy).          |
| `VITE_JOB_MANAGEMENT_URL`         | job-management origin, without path. Empty = same origin (in dev, through the Vite proxy).   |
| `VITE_LOGIN_URL`                  | Shared login app; production redirects here when there is no token.                         |
| `VITE_BASE_PATH`                  | Base path where the app is served (starts and ends with `/`).                                |
| `VITE_MOCK_COSTS`                 | `true` mocks the `/costs` endpoint with MSW in dev.                                          |
| `VITE_MOCK_API`                   | Dev only: `true` mocks every API with MSW and the fixtures (used by the e2e tests).          |
| `VITE_MOCK_PDF_BATCH`             | Dev only: `true` mocks the batch PDF `POST` with MSW; the single PDF `GET` stays real.        |
| `DEV_PROXY_GATEWAY_TARGET`        | Dev only: Vite proxy target for `/api` (the gateway). Not exposed to the browser.            |
| `DEV_PROXY_JOB_MANAGEMENT_TARGET` | Dev only: Vite proxy target for `/api/v2/job-management`. Defaults to `http://localhost:8083`. |

## Costs API (contract and mock)

The backend does not publish the costs endpoint yet. This is the contract the frontend uses (the
`saveCosts` / `getCosts` repositories in `src/data/`); until the backend implements it, MSW mocks it
in dev.

### Contract

`GET /api/v2/job-management/change-order/{id}/costs` returns the cost lines of every task of the
order and its percentage adjustment. Example for Change Order 20, without an adjustment:

```json
{
  "changeOrderId": 20,
  "subtotal": 2782.00,
  "adjustmentPercent": 0,
  "adjustmentLabel": null,
  "adjustmentAmount": 0,
  "amount": 2782.00,
  "tasks": [
    {
      "taskId": 19,
      "subtotal": 2022.00,
      "lines": [
        { "id": 5, "category": "FOREMAN", "description": null, "quantity": 1, "hours": 6, "rate": 117.00, "total": 702.00 },
        { "id": 6, "category": "LABOR", "description": null, "quantity": 2, "hours": 6, "rate": 85.00, "total": 1020.00 },
        { "id": 7, "category": "EQUIPMENT", "description": "Backhoe", "quantity": 1, "hours": null, "rate": 300.00, "total": 300.00 }
      ]
    },
    {
      "taskId": 21,
      "subtotal": 760.00,
      "lines": [
        { "id": 8, "category": "FOREMAN", "description": null, "quantity": 1, "hours": 4, "rate": 117.00, "total": 468.00 },
        { "id": 9, "category": "EQUIPMENT", "description": "Generator", "quantity": 1, "hours": null, "rate": 292.00, "total": 292.00 }
      ]
    }
  ]
}
```

`PUT /api/v2/job-management/change-order/{id}/costs` saves every line of the order and its
adjustment in one request. This body keeps the existing lines, adds a new `DUMPSTER` line to task 19
and keeps the order without an adjustment:

```json
{
  "adjustmentPercent": 0,
  "adjustmentLabel": null,
  "tasks": [
    {
      "taskId": 19,
      "lines": [
        { "id": 5, "category": "FOREMAN", "description": null, "quantity": 1, "hours": 6, "rate": 117.00 },
        { "id": 6, "category": "LABOR", "description": null, "quantity": 2, "hours": 6, "rate": 85.00 },
        { "id": 7, "category": "EQUIPMENT", "description": "Backhoe", "quantity": 1, "hours": null, "rate": 300.00 },
        { "id": null, "category": "DUMPSTER", "description": "1/2 load", "quantity": 1, "hours": null, "rate": 300.00 }
      ]
    },
    {
      "taskId": 21,
      "lines": [
        { "id": 8, "category": "FOREMAN", "description": null, "quantity": 1, "hours": 4, "rate": 117.00 },
        { "id": 9, "category": "EQUIPMENT", "description": "Generator", "quantity": 1, "hours": null, "rate": 292.00 }
      ]
    }
  ]
}
```

The `200` response of the `PUT` has the same shape as the `GET`, with the totals calculated by the
server (in this example, the new line gets an `id`, task 19 adds up to `2322.00` and `amount` to
`3082.00`).

With an adjustment: if the lines of the `GET` example are saved with `"adjustmentPercent": 5` and
`"adjustmentLabel": "Taxes"`, the response has `"subtotal": 2782.00`, `"adjustmentAmount": 139.10`
and `"amount": 2921.10`.

Rules:

- `category` is one of `FOREMAN`, `LABOR`, `EQUIPMENT`, `TOOL`, `DUMPSTER`, `MATERIAL`, `OTHER`.
- The `PUT` **replaces** every line of the order: lines that are not sent are deleted, and
  `id: null` is a new line. It all happens in one transaction.
- The client never sends totals. The server calculates
  `total = round(quantity × (hours ?? 1) × rate, 2)` rounding half-up, then each task's `subtotal`,
  the order's `subtotal` (the sum of the task subtotals),
  `adjustmentAmount = round(subtotal × adjustmentPercent / 100, 2)` rounding half-up and
  `amount = subtotal + adjustmentAmount`, and ignores any total the client sends.
- The adjustment travels in the same `PUT` and the same transaction as the lines:
  `adjustmentPercent` is optional (missing = `0`) and `adjustmentLabel` is `null` when the percent
  is `0`.
- Validation: `quantity > 0`; `hours` is `null` or `> 0`; `rate >= 0` with at most 2 decimals;
  `OTHER` needs a `description`; every `taskId` belongs to the order; `adjustmentPercent` is a
  number from `0` to `100` with at most 2 decimals; `adjustmentLabel` is `null` or text of at most
  50 characters, and it is required (not blank) when `adjustmentPercent` is greater than `0`.
- Errors use the job-management error body (`{ "message", "status", "timestamp" }`):
  - `404` if the order does not exist.
  - `409` if the order is not `FINALIZED` (`Costs can only be saved on finalized change orders`).
  - `400` if the validation fails (`Validation failed`), with an `errors` list of
    `{ "path", "message" }`.

### Mock (MSW)

- `VITE_MOCK_COSTS=true` in `.env.local` turns the mock on in dev. Restart `pnpm dev` after changing
  it. The mock never runs in a production build.
- The mock reads the real order from job-management (its status and tasks), so the `409` and the
  task list match the real data. job-management must be running.
- The saved costs live in memory and are lost when the page reloads.
- The mock also overlays the saved `amount`, `adjustmentPercent` and `adjustmentLabel` on
  `/change-order/all`, `/change-order/job/{jobId}` and `/change-order/{id}`, so the list's
  pending-costs count and the totals (with the adjustment) reflect what was saved.
- Before anything is saved, the mock's `GET .../costs` answers the order's own `adjustmentPercent`
  and `adjustmentLabel` with every amount at `0`.
- When the backend publishes `/costs`, set `VITE_MOCK_COSTS=false`; no code changes are needed.

## PDF reports API (endpoints and mock)

The PDF is generated by job-management. job-management does not store the job or employee data, so
the frontend sends them (the `getChangeOrderPdf` / `getChangeOrdersPdf` repositories in
`src/data/`). Both requests go through the `jobManagement` client as a `Blob`, so they carry the
`Authorization` header and the session refresh; a plain `<a href>` would have no token.

### One change order

`GET /api/v2/job-management/reports/change-orders/{changeOrderId}/pdf?jobNumber=&jobName=&employeeName=`

- Every query param is optional: `jobNumber` (at most 50 characters), `jobName` (at most 150) and
  `employeeName` (at most 150). The frontend sends the job's number and name only when the job is
  in the catalog, and the manager's name only when the employee is known (never `Unknown job` or
  `Employee #57`). Values are trimmed, cut to those limits and left out when empty.
- `200` `application/pdf` with `Content-Disposition: attachment; filename="change-order-123-02.pdf"`.
- `404` `{ "message": "Change order not found with id: 1", "timestamp": "…", "status": 404 }`,
  plus `400` and `500` with the same body.

### Several change orders

```
POST /api/v2/job-management/reports/change-orders/pdf
Content-Type: application/json
```

```json
[
  { "changeOrderId": 6, "jobNumber": "2408", "jobName": "Main St", "employeeName": "Jane Doe" },
  { "changeOrderId": 5, "jobNumber": "2408", "jobName": "Main St" }
]
```

- The body is a bare array (not an object with `items`) of 1 to 50 elements. `changeOrderId` is
  required; the other fields are optional, with the same limits as the `GET`. A repeated
  `changeOrderId` is not an error: that report is printed twice. The app never sends repeated ids,
  because the selection is a set.
- `200` `application/pdf` with the reports in the order of the array, each one with its own header
  and page numbering, and `Content-Disposition: attachment; filename="change-orders-<jobNumber>.pdf"`.
  The file name does not matter to the app, which opens the PDF from a `blob:` URL.
- Errors:
  - `400` if the array is empty, has more than 50 elements or exceeds the length limits:
    `{ "message": "Validation failed", "errors": [{ "path": "…", "message": "…" }], "timestamp": "…", "status": 400 }`.
    A body that is not an array answers `400` `"Malformed JSON request"`.
  - `404` `"Change order not found with id: N"` if an id does not exist; nothing is generated.
  - `500` if the generation fails.
- CORS: in production, `Access-Control-Allow-Headers` must include `Content-Type` for the `POST`.

The app uses the `GET` when a single report is selected and the `POST` for two or more, so printing
one report also works where the batch endpoint is not deployed yet.

### Mock (MSW)

- `VITE_MOCK_PDF_BATCH=true` in `.env.local` mocks only the batch `POST` in dev, over the real API:
  it answers a fake PDF with one page per element (`MOCK PDF`, the order id, the job and the
  manager). The single `GET` keeps going to job-management. Restart `pnpm dev` after changing it.
  The mock never runs in a production build.
- The local job-management backend already has the `POST`, so against it set
  `VITE_MOCK_PDF_BATCH=false`. The mock is only for environments where the batch endpoint is not
  deployed yet; turning it off needs no code changes.
- With `VITE_MOCK_API=true` (e2e mode) both the `GET` and the `POST` are mocked, and an id that is not
  in the fixtures answers `404`. The mock follows the contract above: bare array, repeated ids
  allowed, `Validation failed` with `errors` for the `400`s.
