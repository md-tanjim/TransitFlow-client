# TransitFlow Frontend Implementation Roadmap

**Created:** 2026-12-10  
**Scope:** Frontend coverage for backend functionality implemented through Phase 6.4. Phase 7 (payments, ticket generation and cancellation) is explicitly out of scope.

**Execution status:** FE-0 through FE-12 implemented; cross-role API integration, security and regression QA passed. Real email verification delivery remains blocked on provider configuration, and authenticated browser walkthroughs across the roles remain a manual follow-up. Phase 7 is not started and requires explicit user approval.

## 1. Current frontend baseline

The following passenger-facing routes are already implemented and must remain functional:

| Route | Purpose | Existing API integration |
|---|---|---|
| / | Homepage, location search and passenger trip search | GET /api/locations, GET /api/trips/search |
| /trips/[tripId] | Trip details and segment seat availability | GET /api/trips/:tripId/seats |
| /booking/passenger-details | Traveller details and create online booking hold | POST /api/bookings |
| /bookings | Passenger booking history | GET /api/bookings/me |
| /bookings/[bookingId] | Passenger booking details | GET /api/bookings/:bookingId |
| /sign-in | Sign in | Better Auth /api/auth/* |
| /sign-up | Passenger registration | Better Auth /api/auth/* |

The global navbar, GlobalFooter, central CSS design tokens, and persistent light/dark theme are also implemented. New workspace pages must reuse these foundations. All new colors must use semantic tokens from app/globals.css.

## 2. Roles and access model

Do not conflate global account roles with company membership roles.

### Global account roles

- PASSENGER: passenger experience, operator application, and eligible invitation acceptance.
- PLATFORM_ADMIN: platform administration.

New self-registrations are assigned PASSENGER by the backend. An approved operator applicant remains a global PASSENGER; their owner status exists only in an operator membership.

### Operator membership roles

A user can belong to more than one operator, so operator context is selected by operatorId and checked against the authenticated user's active membership.

| Capability | OPERATOR_OWNER | OPERATOR_MANAGER | COUNTER_AGENT |
|---|---:|---:|---:|
| Read buses, routes, schedules, trips | Yes | Yes | Yes |
| Create/update/deactivate buses | Yes | Yes | No |
| Create/update/deactivate routes | Yes | Yes | No |
| Create/update/pause/generate schedules | Yes | Yes | No |
| Create/update/complete/cancel trips | Yes | Yes | No |
| Read operator bookings | Yes | Yes | Yes |
| Create counter bookings | Yes | Yes | Yes |
| Manage staff | Yes | No | No |
| Manage invitations | Yes | No | No |

The backend permission matrix grants Owner and Manager the operational permissions. Counter Agent receives only bus:read, route:read, schedule:read, trip:read, booking:read, and booking:create. Staff and invitation routers independently require an active Owner membership.

Client-side guards and hidden navigation are UX only. The backend remains authoritative for access control.

## 3. Pages and API contracts

The routes below are proposed frontend routes. They do not imply that the corresponding page has already been implemented.

### A. Platform Admin Portal

| Proposed route | Page / UI | Backend contract | Access |
|---|---|---|---|
| /admin/dashboard | Admin overview, navigation and available-work summary | Existing admin application list; location summary requires admin catalogue API below | PLATFORM_ADMIN |
| /admin/locations | Search/filter/paginated location catalogue; Active and Inactive states | Public GET /api/locations only returns ACTIVE records today; admin list API is a prerequisite | PLATFORM_ADMIN |
| /admin/locations/new | Create a location | POST /api/admin/locations | PLATFORM_ADMIN |
| /admin/locations/[locationId] | Location details, edit and reactivate/deactivate controls | PATCH /api/admin/locations/:locationId; POST /api/admin/locations/:locationId/deactivate; admin detail lookup is a prerequisite | PLATFORM_ADMIN |
| /admin/operator-applications | Application queue with status filters and pagination | GET /api/admin/operators?status=&page=&limit= | PLATFORM_ADMIN |
| /admin/operator-applications/[applicationId] | Review application, approve or reject with reason | GET /api/admin/operators/:id; POST /api/admin/operators/:id/approve; POST /api/admin/operators/:id/reject with rejectionReason | PLATFORM_ADMIN |

**Location form fields:** slug, English name, optional Bangla name, aliases, type (BUS_TERMINAL / BUS_STOP), city, district, division, optional address and coordinates. An active location referenced by an active route cannot be deactivated. Inactive locations can be reactivated through update (status: ACTIVE) once an admin can find the record.

**Operator application statuses:** PENDING, APPROVED, REJECTED, SUSPENDED. Approval creates an active OPERATOR_OWNER membership; it does not change the global account role.

### B. Operator onboarding and invitation acceptance

| Proposed route | Page / UI | Backend contract | Access |
|---|---|---|---|
| /operator/apply | Passenger submits company/operator application | POST /api/operators/apply; GET /api/operators/my-application | Authenticated PASSENGER |
| /operator/application | View own latest application, status, review or rejection reason | GET /api/operators/my-application | Authenticated PASSENGER |
| /invitations/[token] | View invitation metadata, sign in/sign up if needed, accept invitation | Public GET /api/invitations/:token; authenticated POST /api/invitations/accept with token only | Public preview; authenticated acceptance |

**Application form fields:** company name, registration number, contact email, contact phone, city, area and optional street address. The applicant identity is derived from the session.

**Invitation behavior:** an Owner creates an invitation for OPERATOR_MANAGER or COUNTER_AGENT. The create response contains the raw invitation token once; the raw token is not stored and is not returned by list/detail APIs. The UI should construct a shareable invitation URL and provide a copy action. There is currently no invitation email delivery.

Invitation acceptance is transactionally scoped to the target operator and requires: an authenticated user, a verified email, matching invitation/user email, a pending/unexpired invitation, an approved operator, and a global PASSENGER account. Acceptance leaves the global role unchanged and creates/reactivates only the target operator membership.

### C. Operator Workspace

| Proposed route | Page / UI | Backend contract | Access |
|---|---|---|---|
| /operator | Session-scoped workspace selector; redirects directly when there is one active membership and lists company cards when there are multiple | GET /api/operators/me/memberships (implemented) | Authenticated PASSENGER; empty state links to application status and onboarding |
| /operator/[operatorId]/dashboard | Company overview, operational module counts and shortcuts | Can initially derive counts from paginated module list responses; no aggregate dashboard endpoint exists | Active membership; module data respects permissions |

The workspace selector must support multiple companies. It must not rely on a global user.operatorId or on a client-supplied role.

### D. Operator Fleet — Buses

| Proposed route | Page / UI | Backend contract | Access |
|---|---|---|---|
| /operator/[operatorId]/buses | Bus list, search, filters and pagination | GET /api/operators/:operatorId/buses | Owner, Manager, Counter Agent (read) |
| /operator/[operatorId]/buses/new | Create bus and define seat layout | POST /api/operators/:operatorId/buses | Owner, Manager |
| /operator/[operatorId]/buses/[busId] | View/edit bus, status and seat layout; deactivate action | GET and PATCH /api/operators/:operatorId/buses/:busId; POST .../:busId/deactivate | Owner, Manager (write); Counter Agent (read) |

The bus form must cover registration number, optional display name, vehicle type (COACH, MINIBUS, DOUBLE_DECKER), service type (AC, NON_AC, MIXED), amenities, notes and seat layout. The seat layout is a 1000×1000 logical canvas with 1–120 stable seat IDs, unique labels, categories (STANDARD, PREMIUM, SLEEPER) and positions. Build a visual seat-layout editor with a structured form fallback; never send client-computed capacity as an authoritative value.

**FE-6 implementation:** `/operator/[operatorId]/buses` provides scoped search, status/vehicle/service filters and pagination; `/new` creates a bus; `/[busId]` shows details, edits records and changes status. Owner/Manager can create/update/deactivate/reactivate; Counter Agent can read only. Deactivation is a soft status change, and inactive records retain their unique registration number. The current PATCH contract cannot clear existing optional `displayName` or `notes` values.

### E. Operator Routes

| Proposed route | Page / UI | Backend contract | Access |
|---|---|---|---|
| /operator/[operatorId]/routes | Route list, filters and pagination | GET /api/operators/:operatorId/routes | Owner, Manager, Counter Agent (read) |
| /operator/[operatorId]/routes/new | Ordered stop builder and fare matrix | POST /api/operators/:operatorId/routes | Owner, Manager |
| /operator/[operatorId]/routes/[routeId] | Route details/edit and deactivate | GET, PATCH, POST .../:routeId/deactivate under /api/operators/:operatorId/routes | Owner, Manager (write); Counter Agent (read) |

The route editor must support unique ordered locations, contiguous 1-based stop sequence, arrival/departure offsets, boarding/dropping flags, enabled directional fares in integer paisa, seat-category adjustments, distance and estimated duration. When stops change, the API requires a complete valid fare matrix. Route creation must use ACTIVE locations from the shared catalogue.

### F. Operator Schedules

| Proposed route | Page / UI | Backend contract | Access |
|---|---|---|---|
| /operator/[operatorId]/schedules | Schedule template list, filters and pagination | GET /api/operators/:operatorId/schedule-templates | Owner, Manager, Counter Agent (read) |
| /operator/[operatorId]/schedules/new | Create recurring schedule | POST /api/operators/:operatorId/schedule-templates | Owner, Manager |
| /operator/[operatorId]/schedules/[templateId] | View/edit, pause/resume/archive and generate dated trips | GET, PATCH, POST .../:templateId/pause, POST .../:templateId/generate under /api/operators/:operatorId/schedule-templates | Owner, Manager (write); Counter Agent (read) |

Schedule form fields: name, route, bus, ISO weekdays (Monday=1 through Sunday=7), 24-hour departure time, effective-from and optional effective-until. Timezone is fixed to Asia/Dhaka. Generation accepts a start/end date window up to 90 calendar days. A schedule template is a recurrence rule, not a bookable trip.

### G. Operator Trips

| Proposed route | Page / UI | Backend contract | Access |
|---|---|---|---|
| /operator/[operatorId]/trips | Dated trip list, date/status/route/bus filters | GET /api/operators/:operatorId/trips | Owner, Manager, Counter Agent (read) |
| /operator/[operatorId]/trips/new | Create a dated trip manually | POST /api/operators/:operatorId/trips | Owner, Manager |
| /operator/[operatorId]/trips/[tripId] | Trip detail, mark completed, cancel with reason | GET, PATCH and POST .../:tripId/cancel under /api/operators/:operatorId/trips | Owner, Manager (write); Counter Agent (read) |

The create form selects route, bus, service date and ISO timestamp with explicit timezone offset. Route, bus, departure/arrival and snapshot data become immutable when a Trip is created. The update API currently only permits marking the Trip COMPLETED; cancellation is a separate action requiring a reason. The UI must not present route/bus/time editing for an existing Trip.

### H. Operator Bookings and Counter Sales

| Proposed route | Page / UI | Backend contract | Access |
|---|---|---|---|
| /operator/[operatorId]/bookings | Operator booking list; filter by status and sales channel | GET /api/operators/:operatorId/bookings | Owner, Manager, Counter Agent |
| /operator/[operatorId]/bookings/new | Counter booking: choose Trip, origin/destination, seats and traveller details | POST /api/operators/:operatorId/bookings | Owner, Manager, Counter Agent |
| /operator/[operatorId]/bookings/[bookingId] | Counter/online booking detail within this operator | GET /api/operators/:operatorId/bookings/:bookingId | Owner, Manager, Counter Agent |

Counter booking currently creates a PENDING_PAYMENT booking and a time-limited seat hold, just like the underlying Phase 6 hold workflow. It is **not yet a completed cash sale**: there is no payment/settlement/confirmation endpoint before Phase 7. Until Phase 7, the UI must label this accurately as a pending booking/hold and must not show a cash-settled status, payment receipt or confirmed ticket.

### I. Operator Team and Invitations

| Proposed route | Page / UI | Backend contract | Access |
|---|---|---|---|
| /operator/[operatorId]/team | Active Manager/Counter Agent list and remove staff action | GET /api/operators/:operatorId/staff; DELETE /api/operators/:operatorId/staff/:userId | Owner only |
| /operator/[operatorId]/invitations | Create invitation, list/filter status, copy invite link, view and revoke pending invitations | POST, GET, GET /:id, POST /:id/revoke under /api/operators/:operatorId/invitations | Owner only |

The staff list returns name, email, membership role and creation date for active Manager/Counter Agent memberships; it does not list the Owner. Removing staff removes only that company membership, not the global Better Auth account or other company memberships. The invitation manager may invite only OPERATOR_MANAGER and COUNTER_AGENT.

## 4. Shared frontend architecture

Build shared infrastructure before implementing individual workspace modules:

- lib/api-client.ts: one credentialed fetch wrapper (credentials: include), typed response/error handling, query serialization and abort support.
- Domain clients: admin-api.ts, operator-api.ts, onboarding-api.ts; keep existing passenger-api.ts.
- Auth/route guards: global role guard and an operator-context loader; the URL operatorId is checked through the backend on each request.
- AdminShell: admin sidebar, topbar, breadcrumbs and page container.
- OperatorShell: verifies the requested operatorId against session-scoped active memberships, provides the shared topbar/footer and role-aware navigation. The /operator selector handles company discovery and switching.
- Shared components: PageHeader, DataTable, FilterBar, Pagination, StatusBadge, FormSection, ConfirmDialog, EmptyState, ErrorState, LoadingSkeleton, PermissionDenied, and NoOperatorMembership.
- Forms should mirror backend Zod validation for early feedback, but server validation remains authoritative.
- Use semantic CSS tokens only; all new pages must support both light and dark themes.
- Keep URLs deep-linkable. Forms need loading, validation, API error, success and unsaved-change behavior.

Do not build one dashboard per operator role. Build one shared Operator Workspace and derive visible navigation/actions from the current membership role and permission matrix.

## 5. Backend prerequisites and known gaps

These are real gaps observed in the current backend and should be addressed before dependent pages are implemented.

### Required before Operator Workspace — resolved

**GET /api/operators/me/memberships is implemented.**
The endpoint lists only the authenticated PASSENGER user's ACTIVE memberships, including membership role and safe operator summary fields (company name, registration number, operator status, city and area). User identity is read from the Better Auth session; the endpoint does not accept a user ID from query/body. The selector and OperatorShell now consume this contract.

### Required before complete Admin Location Management

**Add an admin-only location list/detail API.**  
Current GET /api/locations hard-filters status: ACTIVE and is intended for the public catalogue. The admin router currently supports create, patch and deactivate, but has no admin list or get-by-ID endpoint. Admins therefore cannot discover inactive records in order to reactivate them or review the full catalogue. Add GET /api/admin/locations with pagination/search/type/status filters and GET /api/admin/locations/:locationId. Keep public GET /api/locations active-only.

### Required before working invitation acceptance

**Configure email verification delivery.**  
acceptOperatorInvitation explicitly fails unless the stored Better Auth user has emailVerified === true. The current Better Auth config enables email/password and auto-sign-in but does not configure an email-verification workflow or delivery provider. Add the verification flow and a real email provider (or a deliberate verified-account process) before promising self-service invitation acceptance. Invitation creation currently returns a raw token once; no email is automatically sent.

### Optional, not blocking

- Operator dashboard: no dedicated aggregate dashboard endpoint exists. Initially derive visible counts from module list endpoints and their pagination totals; add a summary endpoint only if request volume/performance justifies it.
- Admin dashboard: no platform metrics endpoint or general user-management API exists. Do not create fake user-management screens, system statistics or operator-wide analytics. Start with real application/location workload summaries once the admin location list API exists.
- Operator company details: no dedicated operator profile/settings endpoint currently exists; do not add unsupported editable company settings to the first workspace release.

## 6. Implementation sequence

| Stage | Deliverable | Why this order |
|---|---|---|
| FE-0 | API clients, role/membership guard primitives, AdminShell and OperatorShell | Establish shared architecture before page duplication |
| FE-1 | Backend prerequisites: membership listing, admin location list/detail, email verification delivery | Remove the three integration blockers |
| FE-2 | Admin Location Management | Populate the shared catalogue; resolves the current empty-location problem |
| FE-3 | Admin Operator Application Review + Admin overview | Admins can review and approve operator applicants |
| FE-4 | Passenger Operator Application + Invitation Acceptance | Complete owner onboarding and invited staff joining |
| FE-5 | Operator workspace selector and dashboard | Resolve active operator contexts and provide a common shell |
| FE-6 | Bus/Fleet management | Required before route/schedule/Trip operations |
| FE-7 | Route and fare management | Routes depend on buses and active shared locations |
| FE-8 | Schedule templates and Trip generation | Convert recurring rules into dated departures |
| FE-9 | Trip operations | Manage manually created and generated dated Trips |
| FE-10 | Booking operations and counter booking | Operator staff can inspect bookings and create counter holds |
| FE-11 | Team and invitation management | Owner-only staff management and invitation lifecycle |
| FE-12 | Cross-role integration, responsive, security and regression QA | Verify the entire existing and new application before Phase 7 |

## 7. Acceptance criteria

- Every page is connected to its real endpoint and displays server-backed data; no fabricated dashboard numbers or sample production records.
- Global roles and operator membership roles remain separate.
- Workspace selection supports multiple active operator memberships.
- UI navigation/actions respect permissions, and the backend still rejects unauthorized calls.
- Every list supports loading, empty, error, retry, filters and pagination where the API supports them.
- Every mutation has pending, success, validation and conflict handling; deactivation/removal/rejection/cancellation require confirmation and explain consequences.
- Seat layouts, ordered route stops, directional fare matrices, schedule weekdays and Trip snapshot immutability match backend contracts.
- Counter bookings are clearly pending holds until Phase 7 implements settlement.
- Invitation acceptance clearly handles expired/revoked/mismatched-email/unverified-email cases.
- All new screens use the shared shells, GlobalNavbar/GlobalFooter where appropriate, semantic CSS tokens and light/dark themes.
- Regression checks keep all existing passenger routes, trip search, booking creation, booking history, authentication and sign-out working.

## 8. Explicitly out of scope

Phase 7 payment gateway integration, cash settlement, booking confirmation, digital ticket/QR generation, ticket validation, cancellation/refund workflows and payment history additions are not part of this roadmap. They begin only after the existing backend interfaces have working frontend coverage and the user approves Phase 7.

## 9. Execution status (updated 2026-12-10)

### FE-0 — Shared foundation

**Foundation implemented; additional pages/components remain.**
- Added lib/api-client.ts with credentialed fetch, JSON envelopes, typed ApiError, query serialization and abort support.
- Added typed domain clients: lib/admin-api.ts, lib/operator-api.ts and lib/onboarding-api.ts. Existing passenger API retained.
- Added RequireGlobalRole guard for PASSENGER / PLATFORM_ADMIN.
- Added AdminShell and OperatorShell, route layouts at /admin/* and /operator/[operatorId]/*, and shared WorkspaceTopbar.
- Operator shell fetches memberships for the current session, checks the requested operator ID against that list, and derives menu visibility from membership role/permission.
- FE-3 provides the Admin overview and operator application queue/detail pages. FE-5 adds the /operator selector and /operator/[operatorId]/dashboard entry. The operator management modules remain staged for FE-6 onward.
- A common DataTable/Form/Filter/ConfirmDialog component kit is still outstanding and will be built as needed while creating FE-2 onward.

### FE-1 — Backend prerequisites

| Prerequisite | Status | Verification |
|---|---|---|
| GET /api/operators/me/memberships | Implemented | Isolated integration suite: 3/3 passed |
| Admin GET /api/admin/locations and GET /api/admin/locations/:locationId | Implemented | Existing location/route integration suite with new assertions: passed |
| Better Auth email verification delivery | Blocked on provider configuration | No email provider or SMTP/API credentials are configured in the current environment |

Membership endpoint returns only ACTIVE memberships for the authenticated PASSENGER session, plus a safe operator summary (company name, registration number, operator status, city and area). It does not accept user identity from query/body.

Admin location list supports search, city, district, division, type, status (ACTIVE/INACTIVE), pagination and includes inactive records by default. Detail lookup can retrieve inactive records for reactivation. Public GET /api/locations remains active-only. Both endpoints are protected by the existing PLATFORM_ADMIN middleware.

### Validation after FE-0 / API prerequisites

- Backend TypeScript build: passed.
- Backend default test suite: 291 total, 158 passed, 0 failed, 133 database-gated tests skipped.
- New membership API isolated integration suite: 3/3 passed.
- Location/route isolated integration suite (including admin list/detail access and inactive record assertions): 8/8 passed.
- Combined isolated suites: 11/11 passed.
- Frontend typecheck: passed.
- Frontend ESLint: passed with no warnings after cleanup.
- Frontend Next.js production build: passed.
- git diff --check: passed.
- Existing frontend dev server remains on port 3000 and backend on port 5000. Temporary test databases were dropped; test fixtures checked production database collection counts unchanged.

### FE-2 — Admin Location Management

**Implemented.**
- Added `/admin/locations` with API-backed catalogue rows, search, city/district/division filters, type/status filters, pagination, loading/empty/error states and retry.
- Added `/admin/locations/new` with the validated location form: slug, English/Bangla names, aliases, type, city, district, division, optional address and optional longitude/latitude.
- Added `/admin/locations/[locationId]` with detail loading, edit, status display, deactivate confirmation and reactivation of inactive records.
- Deactivation conflicts returned by the backend are shown to the admin. Active-route references are not bypassed.
- All pages run inside the existing PLATFORM_ADMIN-only AdminShell and use the shared semantic theme tokens for light/dark support.
- No sample location data was inserted and no backend changes were needed for this stage.

**API limitation surfaced by the existing update contract:** the current PATCH schema supports optional values when supplied, but does not support clearing an existing `nameBangla`, `address` or `coordinates` value with `null`. The form prevents a blank edit from appearing to succeed when it cannot clear those stored values. Alias arrays can be cleared.

### FE-2 validation

- Frontend TypeScript typecheck: passed.
- Frontend ESLint: passed with no warnings.
- Next.js production build: passed; build output includes `/admin/locations`, `/admin/locations/new` and `/admin/locations/[locationId]`.
- Frontend location route HTTP check: 200.
- Backend health check: 200.
- Anonymous request to the protected admin location list: 401, as expected.
- Frontend and backend `git diff --check`: passed.
- No commits made. Existing unrelated backend changes and FE-0/FE-1 work were preserved.

### FE-3 — Admin Overview and Operator Application Review

**Implemented.**
- Added `/admin` redirecting to `/admin/dashboard`.
- Added `/admin/dashboard` with live counts from operator-application status filters (PENDING, APPROVED, REJECTED, SUSPENDED) and active/inactive location counts. It also shows the newest pending applications and links to the relevant admin modules.
- The dashboard deliberately does not invent passenger totals, revenue, trip counts, payments, or analytics because no corresponding admin summary endpoints exist.
- Added `/admin/operator-applications` with status tabs, newest-first server ordering, pagination, loading/empty/error/retry states and links to application details. Initial status is read from the URL.
- Added `/admin/operator-applications/[applicationId]` with the full application and business address details, approve action, rejection-reason form, review record and mutation/conflict handling.
- Approval messaging explains the backend transaction: an active OPERATOR_OWNER membership is created while the applicant remains a global PASSENGER. Rejection requires a trimmed 1–500 character reason.
- The existing backend only allows approve/reject while status is PENDING; the UI hides decision actions for other statuses and displays server-side conflicts if the record changes during review.
- Updated the location catalogue route to consume its status query parameter so the dashboard's active/inactive location cards open the corresponding filter.

### FE-3 validation

- Frontend TypeScript typecheck: passed.
- Frontend ESLint: passed with no warnings.
- Next.js production build: passed; route table includes `/admin`, `/admin/dashboard`, `/admin/operator-applications` and `/admin/operator-applications/[applicationId]`.
- HTTP route checks for the admin overview, applications queue, status-filtered queue, application detail route and status-filtered location list: 200.
- Backend health: 200. Unauthenticated GET /api/admin/operators and /api/admin/locations: 401 as expected.
- Existing admin operator API integration suite: 9/9 passed, including authorization, list/pagination/status filtering, detail lookup, approval + owner membership creation, rejection reason persistence, transaction rollback, concurrency and regression checks. The test uses the dedicated `transitflow_admin_test` database, drops it afterward, and verifies production DB counts unchanged.
- Frontend and backend `git diff --check`: passed.
- No backend code was changed for FE-3 and no commit was made as part of this stage.

### FE-4 — Passenger Operator Onboarding and Invitation Acceptance UI

**Frontend UI implemented; real email verification delivery remains an external prerequisite.**
- Added `/operator/apply`: authenticated PASSENGER form for company name, registration number, business contact email/phone, city, area and optional street address. It preloads the latest application state, prevents a second submission while an application is PENDING/APPROVED/SUSPENDED, and permits a new submission after REJECTED (the backend preserves the rejected record).
- Added `/operator/application`: status view for the latest application, including submitted details, PENDING/APPROVED/REJECTED/SUSPENDED messaging, review timestamp and rejection reason, with a reapply path after rejection.
- Added `/invitations/[token]`: public token preview with company, invited email, membership role, current status and expiry. Handles invalid/expired/revoked/already accepted invitations.
- Unauthenticated invitees can sign in or create an account, preserving the invitation URL as the safe callback. The global navbar now links signed-in PASSENGER accounts to their operator application status.
- Acceptance is available only when the signed-in account is global PASSENGER, its email matches the invitation and the Better Auth session says `emailVerified === true`. The only payload sent to the acceptance endpoint is the invitation token; user ID, role, email and operator ID continue to be derived by the backend.
- Unverified users get an explicit blocked state. No fake verification action or client-side bypass was added.

**Remaining blocker:** the current backend Better Auth configuration has no email verification delivery callback/provider, and the current environment has no email provider credentials. Consequently, a newly signed-up unverified user cannot receive a verification link in this environment. The verified-account invitation acceptance path is implemented and covered by backend tests, but the complete real email verification journey cannot be exercised until a provider is configured.

### FE-4 validation

- Frontend TypeScript typecheck: passed.
- Frontend ESLint: passed with no warnings after cleanup.
- Next.js production build: passed; route table includes `/operator/apply`, `/operator/application` and `/invitations/[token]`.
- HTTP checks for application submit/status routes, invitation preview route, sign-in and sign-up: 200. Backend health: 200.
- Backend operator-registration uniqueness integration suite: 7/7 passed using dedicated `transitflow_hardening_test`.
- Backend invitation acceptance integration suite: 22/22 passed using dedicated `transitflow_invitation_test`, including token preview/lookup, verified acceptance, unverified rejection without writes, email mismatch, role restrictions, expiry/revocation, multi-operator membership, concurrency and regression. The suite drops the isolated DB and checks production user/operator/invitation counts remain unchanged.
- Frontend and backend `git diff --check`: passed.
- No backend code changes or commits were made for FE-4. Existing unrelated backend worktree changes were preserved.

### FE-5 — Operator Workspace Selector and Dashboard

**Implemented.**
- Added /operator: authenticated PASSENGER-only workspace discovery using GET /api/operators/me/memberships. A single active membership redirects directly to its dashboard; multiple memberships render company cards with registration number, location, operator status and membership role. No active memberships show links to application status and operator onboarding.
- Added /operator/[operatorId]/dashboard: company overview with verified membership role, business status, registration number and area/city. Membership context is shared from OperatorShell to the dashboard.
- Dashboard totals are derived from the pagination.total values of the existing buses, routes, schedule-template, trips and operator-bookings list APIs. Each metric loads independently; partial API failures are reported without fabricating values. The totals represent all returned records, not only active/upcoming/confirmed records.
- Added a workspace entry to the signed-in passenger navbar and a workspace switch link to the operator topbar.
- FE-6 adds the Buses navigation item. The operator sidebar exposes only implemented Overview and Buses routes; later modules will be added as their screens are implemented.
- Global account role remains PASSENGER. Workspace authorization still comes from the backend membership endpoint and company-scoped route middleware; no global operatorId or client-supplied role is introduced.
- No backend source changes or new dependencies.

### FE-5 validation
- Frontend TypeScript typecheck: passed.
- Frontend ESLint: passed with no warnings.
- Next.js production build: passed; route table includes /operator and /operator/[operatorId]/dashboard.
- HTTP route checks for the selector and dashboard route: 200. Backend health: 200. Unauthenticated GET /api/operators/me/memberships: 401.
- Isolated backend membership integration: 3/3 passed, including PASSENGER-only access, active membership listing/safe summaries and resistance to a client-supplied userId. The suite used transitflow_my_memberships_test, drops it afterward, and verifies production user/operator/membership counts remain unchanged.
- No backend files or database records were changed for FE-5. No commits were made.

### FE-6 — Operator Fleet / Buses

**Implemented.**
- Added `/operator/[operatorId]/buses`: operator-scoped list with registration/display-name search, status (ACTIVE / MAINTENANCE / INACTIVE), vehicle type and service type filters, server-side pagination, loading/empty/error/retry states.
- Added `/operator/[operatorId]/buses/new`: bus registration, optional display name, vehicle/service type, amenities, notes and seat layout creation.
- Added `/operator/[operatorId]/buses/[busId]`: operator-scoped detail, seat layout preview, record metadata, edit, deactivate and reactivate actions.
- Added a visual 1000×1000 seat layout editor with structured controls for stable ID, label, category, coordinates, dimensions, rotation and optional deck level. Supports up to 120 seats and validates uniqueness, allowed characters, dimensions and canvas bounds before submission. Seat count is not sent as an authoritative capacity; the backend derives it from the seat definitions.
- Permissions are membership-scoped: Owner/Manager can create and update; Owner/Manager can deactivate via `bus:deactivate`; Counter Agent can list/read but cannot write. The shared operator sidebar shows Buses for all roles; create and mutation controls are hidden for Counter Agent.
- Inactive buses remain visible and keep their registration number reserved. They must be reactivated through PATCH `{ status: "ACTIVE" }` before editing. Deactivation is soft, not deletion. Maintenance status is managed through the update form.
- The existing update API cannot clear optional `displayName` or `notes` once saved. The form preserves this limitation and blocks blanking those existing fields rather than implying they were cleared.
- No backend source changes or new dependencies.

### FE-6 validation
- Frontend TypeScript typecheck: passed.
- Frontend ESLint: passed with no warnings.
- Next.js production build: passed; route table includes `/operator/[operatorId]/buses`, `/operator/[operatorId]/buses/new` and `/operator/[operatorId]/buses/[busId]`.
- Existing isolated backend operator bus integration suite: 9/9 passed, including authorization/role matrix, company scoping, search/filter/pagination, duplicate registration, seat layout versioning and deactivation/reactivation. Dedicated `transitflow_bus_test` was dropped and production user/operator/bus counts were verified unchanged.
- No backend source or database changes for FE-6. No commits were made.

### FE-7 — Operator Routes and Fare Management

**Implemented.**
- Added `/operator/[operatorId]/routes`: operator-scoped list with name search, ACTIVE / INACTIVE status, origin/destination filters, pagination, loading/empty/error/retry states and stop/fare summaries.
- Added `/operator/[operatorId]/routes/new`: route creation with an ordered stop builder. Stops use the active shared location catalogue, reject duplicate locations, support reordering/add/remove, enforce contiguous 1-based sequence, arrival/departure offsets, boarding/drop-off flags and a destination duration bound.
- Added `/operator/[operatorId]/routes/[routeId]`: scoped route detail with stop timeline, timing offsets, boarding/drop-off flags, complete directional fare matrix, seat-category adjustments, metadata and status. Owner/Manager can edit, deactivate with confirmation and reactivate; Counter Agent is read-only.
- Expanded the frontend route response type to match the backend serialization: nested origin/destination and stop locations, route fares with sequence and enabled state, seat-category adjustments, optional distance, lifecycle and audit fields.
- Fare editing derives every valid forward pair from the current stop sequence and boarding/drop-off permissions. Every pair must have a positive BDT amount; the client converts BDT decimals into integer paisa before sending. Disabled fares remain represented with their amount, as required by backend validation. Seat-category adjustments are non-negative BDT inputs converted to paisa.
- The editor loads all pages of the active public location catalogue rather than limiting route selection to the first 100 locations. Root origin/destination IDs remain server-derived from the first/last ordered stops.
- Navigation and controls use the existing membership permission model: all active roles can read routes; only Owner/Manager can create/update/deactivate. Reactivation uses PATCH `{ status: "ACTIVE" }`; inactive routes must be reactivated before editing and all referenced locations must be active.
- The current route update API cannot clear an existing optional `distanceKm`; the form preserves and explains that limitation rather than implying it can be removed.
- No backend source changes or new dependencies.

### FE-7 validation
- Frontend TypeScript typecheck: passed.
- Frontend ESLint: passed with no warnings.
- Next.js production build: passed; route table includes `/operator/[operatorId]/routes`, `/routes/new` and `/routes/[routeId]`.
- Backend TypeScript build passed.
- Backend route-validation suite: 8/8 passed. Operator permission suite: 3/3 passed (combined 11/11), covering ordered stops/timing, origin/destination rules, duplicate locations, complete unique directional fare pairs, update matrix replacement, strict query/parameter validation, and Owner/Manager/Counter Agent permission boundaries.
- HTTP smoke checks for the route list, create and detail pages returned 200. No dedicated route database integration suite exists in the current backend test directory. No authenticated browser walkthrough was performed; page HTTP responses do not validate live client interactions.
- No backend source or database changes for FE-7. No commits were made; unrelated backend worktree changes were preserved.

### FE-8 — Schedule Templates and Trip Generation

**Implemented.**
- Added `/operator/[operatorId]/schedules`: operator-scoped template list with name search, ACTIVE / PAUSED / ARCHIVED status, route and bus filters, pagination, loading/empty/error/retry states, and route/bus labels.
- Added `/operator/[operatorId]/schedules/new`: create form for a schedule name, active company route and bus, ISO weekdays (Monday = 1 through Sunday = 7), 24-hour departure time, and inclusive effective date range.
- Added `/operator/[operatorId]/schedules/[templateId]`: template detail with route/bus metadata, weekly recurrence, Asia/Dhaka timezone, effective period, and lifecycle actions.
- Owner/Manager can create and update templates, pause ACTIVE templates, resume PAUSED templates, archive ACTIVE/PAUSED templates, and generate dated Trips. Counter Agent can view/list schedule templates only. Archived templates are terminal and cannot be edited or resumed.
- Schedule departure times are fixed to `Asia/Dhaka`; the client does not send a timezone or client-managed status on create. The date and time fields use the backend’s date-only and `HH:mm` constraints. The route and bus must belong to the selected operator and be ACTIVE when first assigned. When either assignment changes, both references must be active; unchanged existing inactive references can remain linked while other fields are updated.
- Added explicit generation range selection and client-side validation for future Bangladesh dates, inclusive ranges up to 90 calendar days. The backend remains authoritative. The result view reports created Trips and skipped dates with the server’s exact reasons: `WEEKDAY_NOT_SCHEDULED`, `OUTSIDE_EFFECTIVE_PERIOD`, `ALREADY_EXISTS` and `BUS_CONFLICT`.
- Generation makes dated Trips, not merely more template records. The detail UI explains that Trips snapshot their route, bus, seat layout and fare data when created. No Phase 7 payment, cash settlement, ticket or confirmation actions were introduced.
- Added Schedule navigation for all active operator membership roles and dashboard links. API response typing now includes creator metadata and the complete generation-result shape.
- No backend source changes or new dependencies.

### FE-8 validation
- Frontend TypeScript typecheck: passed.
- Frontend ESLint: passed with no warnings.
- Next.js production build: passed; route table includes `/operator/[operatorId]/schedules`, `/schedules/new` and `/schedules/[templateId]`.
- Backend TypeScript build: passed.
- Backend schedule validation suite: 7/7 passed, including ISO weekday, date/time format, update lifecycle and 90-day generation-range validation.
- Existing isolated backend `test/schedule-trips.integration.test.ts`: 17/17 passed. Coverage includes role/company authorization, active company-scoped route/bus references, create/list/detail, update/pause/resume/archive, date-to-Dhaka-time generation, idempotency, per-date bus-conflict skips, snapshot immutability, and trip scheduling conflict boundaries. The test uses dedicated `transitflow_schedules_trips_test`, drops it after execution and verifies production database collection counts remain unchanged.
- HTTP smoke checks for schedule list, create and detail routes returned 200. No authenticated browser walkthrough was performed; these route responses do not validate every live client interaction.
- Frontend and backend `git diff --check`: passed. No backend source changes or commits were made; existing unrelated backend work was preserved.

### FE-9 — Trip Operations

**Implemented.**
- Added `/operator/[operatorId]/trips`: operator-scoped paginated trip list with Bangladesh service-date range, status, route and bus filters. Each row uses the persisted route/bus name snapshots and identifies the source as Generated when `scheduleTemplateId` exists, otherwise Manual. The current list API does not expose free-text search, so the page does not invent a search query.
- Added `/operator/[operatorId]/trips/new`: manual dated-trip creation using active route and bus records from the selected operator, service date and departure time. The client sends an explicit ISO 8601 `+06:00` offset and the backend verifies that the service date matches the Bangladesh-local departure date.
- Added `/operator/[operatorId]/trips/[tripId]`: immutable trip detail showing snapshotted route/bus identity, departure/arrival, ordered stop times and boarding/drop-off flags, directional fare matrix, seat-layout snapshot and audit metadata.
- Added the supported lifecycle actions only: Owner/Manager can mark a SCHEDULED trip COMPLETED or cancel it with a trimmed 3–500 character reason. Both transitions are terminal. Counter Agent can read trip data but cannot create, complete or cancel.
- No route, bus, timestamp, stop, seat-layout or fare editing is offered after creation. Manual and generated Trips both use the same snapshot representation and bus overlap/turnaround constraints.
- Added Trips navigation and dashboard shortcut. Expanded `OperatorTrip` typings to match the serialized backend response, including schedule source, stop snapshots, seat layout and fare snapshot.
- No backend source changes, new dependencies or persistent data changes. Existing unrelated backend worktree modifications were preserved.

### FE-9 validation
- Frontend TypeScript typecheck: passed.
- Frontend ESLint: passed with no warnings.
- Next.js production build: passed; route table includes `/operator/[operatorId]/trips`, `/trips/new` and `/trips/[tripId]`.
- Backend TypeScript build: passed; operator-trip validation suite: 6/6 passed.
- Existing isolated `test/schedule-trips.integration.test.ts`: 17/17 passed, including manual creation, company scoping, role restrictions, snapshot immutability, one-way completion/cancellation, overlap/turnaround conflicts and concurrent same-bus assignment. The suite used `transitflow_schedules_trips_test`, dropped it, and verified production collection counts were unchanged.
- HTTP smoke checks for trip list, create and detail routes returned 200. No authenticated browser walkthrough was performed; these checks do not validate live client interactions.
- Frontend and backend `git diff --check`: passed. No backend source changes or commits were made.

### FE-10 — Operator Booking Operations and Counter Booking Holds

**Implemented.**
- Added `/operator/[operatorId]/bookings`: operator-scoped paginated list with booking status and sales-channel filters. Rows display journey snapshots when available, booking reference, seats, channel, total and creation time. The backend list contract does not expose free-text or date filters, so the UI does not send unsupported query parameters.
- Added `/operator/[operatorId]/bookings/[bookingId]`: booking detail, traveller/seat lines, per-seat fares, total, booking metadata and hold expiry. The detail endpoint returns the booking without an embedded Trip snapshot, so the page separately fetches the associated Trip through the company-scoped Trip API to show route and stop details.
- Added `/operator/[operatorId]/bookings/new`: counter booking creation. It loads upcoming SCHEDULED Trips belonging to the selected operator, offers enabled directional fare pairs with future boarding times, retrieves seat availability for the selected Trip and journey, displays seat availability, and collects traveller name and phone per selected seat.
- Added typed booking seat/fare details, optional Trip snapshot enrichment and `CreateCounterBookingInput` to the frontend operator API client.
- Added Bookings navigation to OperatorShell and links from the operator dashboard.
- Owner, Manager and Counter Agent can access booking read/create according to the existing backend `booking:read` and `booking:create` permission matrix. Backend membership middleware and permissions remain authoritative.
- Counter booking creation produces a temporary `PENDING_PAYMENT` hold. The UI displays its expiry and clearly states that the hold does not record cash collection or confirm payment. Payment settlement, confirmation, cancellation, refunds and ticket issuance remain out of scope.
- Seat contention is handled using the backend `SEAT_UNAVAILABLE` response code; availability is refreshed so the agent can review and select again.
- No backend source changes, database mutations, new dependencies or commits. Existing backend worktree modifications were preserved.

### FE-10 validation
- Frontend TypeScript typecheck: passed.
- Frontend ESLint: passed with no warnings.
- Next.js production build: passed; route table includes `/operator/[operatorId]/bookings`, `/bookings/new` and `/bookings/[bookingId]` under the operator route segment.
- HTTP smoke checks: all three frontend routes returned 200; backend health returned 200; unauthenticated operator bookings API returned 401.
- No authenticated browser walkthrough or live counter-hold creation was performed. The existing Phase 6.4 booking/inventory integration tests remain the backend verification; they were not rerun because FE-10 made no backend source changes.
- No commits. Existing unrelated backend modifications were preserved.

### FE-11 — Operator Team and Invitation Management

**Implemented.**
- Added `/operator/[operatorId]/team`: paginated active staff list displaying name, email, membership role and joined date, with a confirmation-protected remove action. The backend returns active OPERATOR_MANAGER and COUNTER_AGENT memberships only; the Owner is not included.
- Added `/operator/[operatorId]/invitations`: create invitation form for OPERATOR_MANAGER or COUNTER_AGENT, invitation history with PENDING / ACCEPTED / REVOKED / EXPIRED filters, pagination and invitation-detail links.
- The create response returns the raw invitation token once. The UI constructs a shareable `/invitations/:token` URL, displays it immediately and provides a clipboard action plus manual-copy fallback. The raw token is not exposed by list/detail APIs and is not retained after leaving the create result. There is no automatic email delivery.
- Added `/operator/[operatorId]/invitations/[invitationId]`: company-scoped invitation detail including role/status/timestamps and a revoke action available only while PENDING.
- Added Owner-only Team and Invitations sidebar navigation and dashboard shortcuts. Manager and Counter Agent do not see these links; page-level UX guards also show an Owner-only state. Backend Owner membership middleware remains authoritative.
- Expanded frontend staff/invitation API types to match the serialized backend response, including acceptance/revocation metadata.
- Updated the public invitation acceptance success view to link to the existing `/operator` workspace selector; its previous “workspace navigation is being built” message was obsolete.
- Backend behavior remains unchanged: only an active Owner can manage staff/invitations; invitations target only Manager/Counter Agent; removing staff changes only the current operator membership; acceptance still requires a verified PASSENGER account whose email matches the invitation.
- No backend source changes, database changes, new dependencies or commits. Existing unrelated backend modifications were preserved.

### FE-11 validation
- Frontend TypeScript typecheck: passed.
- Frontend ESLint: passed with no warnings.
- Next.js production build: passed; route table includes Team, Invitation Manager and Invitation Detail.
- HTTP smoke checks: all three FE-11 frontend routes returned 200; backend health returned 200; unauthenticated staff and invitation endpoints returned 401.
- No authenticated browser walkthrough, live invitation creation/revocation or email-delivery test was performed. Existing backend staff/invitation integration suites were not rerun because FE-11 made no backend source changes.
- No commits. Existing backend worktree changes were preserved.

### Remaining frontend work
1. Configure a real Better Auth email verification sender/provider and test sign-up → email verification → invitation acceptance end to end. This requires provider credentials/configuration; do not weaken `emailVerified` enforcement.
2. Complete an authenticated browser walkthrough for Owner, Manager, Counter Agent, PASSENGER and PLATFORM_ADMIN when appropriate test accounts and the email-verification prerequisite are available. The FE-12 API integration coverage passed, but a full signed-in UI walkthrough was not performed.


### FE-12 — Cross-role Integration, Security, Responsive and Regression QA

**Completed 2026-12-10.** The existing frontend permission model and backend membership/role enforcement were reviewed and validated. No application source-code changes were required during this QA pass.

#### Authorization matrix reviewed
- OPERATOR_OWNER and OPERATOR_MANAGER can manage buses, routes/fares, schedules and trips, and read/create operator bookings.
- COUNTER_AGENT can read buses, routes, schedules and trips and read/create counter bookings, but cannot mutate those operational resources.
- OPERATOR_OWNER alone can manage company staff and invitations. Staff removal is scoped to one operator membership.
- PASSENGER can use passenger journeys, operator application/membership discovery and eligible invitation acceptance. PLATFORM_ADMIN can use platform-admin routes but does not receive operator access without an active company membership.
- Invitation acceptance remains restricted to an authenticated, email-verified PASSENGER whose account email matches the invitation.

#### Validation results
- Frontend typecheck, ESLint and Next.js production build: passed. All implemented operator, booking, team, invitation, passenger and admin routes are present in the build output.
- Backend TypeScript build: passed.
- Default backend test run: 158 passed, 0 failed, 133 DB-gated tests skipped by default. All 14 DB integration files were then run sequentially with `TRANSITFLOW_DB_TESTS=1`: 133 passed, 0 failed, 0 skipped. **Combined: 291 passed, 0 failed.**
- Database-backed coverage included admin application review; company memberships; bus, route/location, schedule and trip operations; booking and segment-seat inventory; staff management; invitation creation/revocation/acceptance and security; passenger search; and index/uniqueness/concurrency checks. Invitation acceptance/management suites sharing a DB were run sequentially. Dedicated test database and production-count safety checks completed successfully.
- Frontend HTTP smoke: /operator, representative operator dashboard/bookings/team/invitations routes and /admin returned 200. Backend /api/health returned 200. Unauthenticated membership, bus, staff, invitation and admin-operator APIs returned 401.
- Responsive check: Chrome mobile emulation at 390×844 measured sign-in and sign-up document/body widths at 390px with no horizontal overflow; each auth card stayed within the viewport. Responsive Tailwind breakpoints and overflow handling were reviewed across operator components.
- `git diff --check` passed in both repositories. No commits were made; existing backend worktree changes were preserved.

#### Known follow-ups (not FE-12 test failures)
- No full authenticated browser walkthrough was performed for separate Owner, Manager, Counter Agent, PASSENGER and PLATFORM_ADMIN sessions. HTTP route checks do not prove signed-in UI behavior.
- Better Auth email verification sender/provider configuration remains outstanding. End-to-end sign-up → verification → invitation acceptance cannot be completed until real provider credentials are supplied. Keep the backend `emailVerified === true` acceptance rule intact.
- FE-12 did not change application source code or add dependencies. The only frontend worktree modification is this roadmap documentation update; pre-existing backend modifications remain untouched.
- Phase 7 remains out of scope and must not begin until the user explicitly approves it.


### Compact Bus + Trip seat schema refactor — completed 2026-12-10

The approved database refactor is implemented alongside the current operator and passenger frontend contracts.

- MongoDB Bus `seatLayout` and Trip `seatLayoutSnapshot` store only compact seat definitions: `id`, `label`, `category`, optional root-level `level: 2`. Level 1 is the default.
- Backend generates the current 2+aisle+2 geometry and canvas dimensions when serializing Bus/Trip responses and passenger seat availability. Existing UI still receives `position` and canvas dimensions, but they are not persisted.
- Passenger seat-selection API type uses root-level `level?: 2`; rotation/position-level removed.
- Passenger trip search returns derived `seatCapacity`, not a full layout snapshot.
- Bus amenities are now a fixed enum with checkbox controls instead of arbitrary free text.
- Migration utility: `npm run migrate:compact-seat-layout` (dry-run by default; `npm run migrate:compact-seat-layout -- --apply` to write). It is restricted to the `transitflow` development database and idempotent.
- Migration applied to 1 Bus and 13 Trips; all 40 seats retained. Wi-Fi normalized to `WIFI`, unknown/duplicate amenities dropped. Follow-up dry-run showed no further updates. No backup was created per user instruction.
- Backend build and frontend typecheck, lint and production build passed; backend default tests 159/159 passed; database integration coverage 133/133 passed across all 14 suites.
