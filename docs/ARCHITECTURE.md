# Portalyx — Architecture and Implementation Plan

> Your gateway to school.

Portalyx is a web-based school registration, enrollment, and academic records system
built as a single Nuxt 4 application with a layered server architecture and PostgreSQL.

## 1. Stack decisions and rationale

| Concern     | Choice                              | Rationale                                                                                                                        |
| ----------- | ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Framework   | Nuxt 4 + Vue 3 + TypeScript (strict) | One deployable unit for SSR pages and API; first-class TypeScript; file-based routing keeps the codebase navigable.               |
| Database    | PostgreSQL 16+                      | Relational integrity (FKs, partial unique indexes, enums) matters more than flexibility for academic records.                     |
| ORM         | Drizzle ORM + drizzle-kit           | SQL-first, typed, lightweight migrations; no engine binary like Prisma.                                                          |
| Validation  | Zod 4                               | One schema language shared by API handlers and forms.                                                                            |
| Auth        | First-party session auth            | Opaque server-side sessions (hashed tokens in DB), scrypt password hashing (`node:crypto`, no native deps), httpOnly cookies. Chosen over a framework (e.g. Better Auth) because registration is tightly coupled to the application/enrollment domain and must stay fully transparent and testable. |
| UI          | Tailwind CSS v4 + small custom component set | Design tokens via CSS variables; no heavyweight UI kit to fight; accessibility handled per component.                 |
| State       | `useState` composables + `useAsyncData` | Server data stays in async data; Pinia deferred until true shared client state exists.                                   |
| Testing     | Vitest (unit/integration), Playwright (E2E, Phase 8) | Integration tests run against a real PostgreSQL schema, never mocks of the DB.                                        |

## 2. Application structure

```
app/                        # Client + SSR surface (Nuxt 4 app dir)
  assets/css/main.css       # Tailwind v4 + design tokens
  components/ui/            # AppButton, AppInput, AppCard, StatusBadge, ...
  composables/              # useAuth, useApi, useClickOutside
  layouts/                  # default (public), auth (card), app (shell)
  middleware/               # auth, guest (client+server route guards)
  pages/                    # Route files
server/
  api/                      # HTTP layer only: parse → authorize → call service
    auth/ me/ academic/
  middleware/               # 00.session (resolve session), 01.csrf (origin check)
  services/                 # Business logic (auth, audit, mail)
  repositories/             # Drizzle queries grouped by aggregate
  schemas/                  # Zod request/domain schemas
  utils/                    # db client, http errors, rate limiter, tokens
  db/
    schema/                 # Drizzle table definitions by domain
    migrations/             # Generated SQL migrations (committed)
    seed.ts                 # Idempotent seed (roles, grade levels, year, admin)
shared/
  types/                    # DTO types used by both app and server
tests/
  unit/                     # Pure function tests
  integration/              # Real-DB service tests (portalyx_test database)
```

Layering rule: **route handlers contain no business logic** — they validate input,
check authorization (server-side, always), and delegate to services. Services own
transactions and call repositories. Repositories own Drizzle queries.

## 3. Database schema (v1)

Identifiers are UUIDs (`gen_random_uuid()`). All tables carry `created_at`; mutable
domain tables carry `updated_at`. Soft delete (`deleted_at`) exists **only** on
`users` — academic records are append-only or status-driven, never silently deleted.

### Identity and access
- `users` — email (unique, lowercase), password hash, name parts, `user_status` enum
  (`pending_verification|active|suspended|deactivated`), `email_verified_at`, `last_login_at`.
- `roles` — seeded: `student`, `teacher`, `registrar`, `admin`.
- `user_roles` — composite PK (user, role); many roles per user allowed.
- `sessions` — opaque token (SHA-256 hashed, unique), expiry, IP/UA, sliding renewal.
- `auth_tokens` — single-use hashed tokens, `type` enum (`password_reset|email_verification`), expiry, `used_at`.

### Profiles
- `student_profiles` — 1:1 with user; `student_number` (unique, registrar-assigned),
  DOB, contact, address.
- `teacher_profiles` — 1:1 with user; `employee_number`.

### Academic structure
- `academic_years` — e.g. "2026-2027"; at most one `is_current` (partial unique index).
- `grading_periods` — ordered periods (Quarter 1–4 / semesters) per year; one current per year.
- `grade_levels` — admin-managed, ordered.
- `programs` — optional program/track catalog.
- `sections` — per (year, grade level, name), capacity, optional adviser.
- `subjects` — catalog with optional grade-level affinity.
- `teacher_assignments` — unique (teacher, subject, section, academic year).

### Registration and enrollment
- `registration_applications` — applicant's intent for a year + grade level;
  `registration_status` enum (`draft|submitted|under_review|needs_information|approved|rejected|withdrawn`);
  one open application per (user, year) — rejected/withdrawn applications allow reapplication (partial unique index).
- `registration_status_history` — every transition with actor and note.
- `enrollments` — student × year × grade level (+ section once approved);
  `enrollment_status` enum (`pending|under_review|approved|enrolled|rejected|cancelled|completed`);
  one active enrollment per (student, year) via partial unique index; historical rows never overwritten.
- `enrollment_events` — every transition with actor and note.

### Grading
- `grade_components` — configurable components (seeded: Written Works 40%, Performance
  Tasks 40%, Quarterly Assessment 20%); not hardcoded in application logic.
- `grade_sheets` — one per (teacher assignment, grading period);
  `grade_sheet_status` enum (`draft|submitted|reviewed|finalized|locked`) + `released_at`
  (release is what makes grades visible to students).
- `grade_entries` — one per (sheet, enrollment); component scores stored as JSONB keyed
  by component id + `final_score` + remark. JSONB keeps the component model configurable.

### Communication and audit
- `announcements` — role audience, draft/published/archived, pinning, expiry.
- `notifications` — per-user inbox (used from Phase 3).
- `audit_logs` — actor, action, resource type/id, metadata JSONB, IP, timestamp.

## 4. Security model

- **Password hashing**: scrypt (N=16384, r=8, p=1, 64-byte key, 16-byte random salt),
  constant-time verification, self-describing hash string.
- **Sessions**: 256-bit random tokens; only SHA-256 hashes stored; httpOnly,
  SameSite=Lax, Secure (production) cookie; 30-day expiry with 7-day sliding renewal;
  password change/reset revokes all sessions.
- **CSRF**: mutating requests must have a same-origin `Origin` (or `Sec-Fetch-Site`) —
  enforced server-wide in `server/middleware/01.csrf.ts`.
- **Rate limiting**: in-memory sliding window per IP+bucket on register/login/
  forgot-password/resend (interface designed for a Redis-backed swap later).
- **Authorization**: `requireAuth` / `requireRoles` guards used by every protected
  endpoint; resource-level ownership/assignment checks live in services (grades,
  enrollment) — never trusted from the client.
- **Audit**: sensitive actions (registration, password ops, grade lifecycle, role
  changes, enrollment decisions) write to `audit_logs` with actor + metadata.

## 5. Implementation phases

| Phase | Scope                                                        | Status |
| ----- | ------------------------------------------------------------ | ------ |
| 1     | Foundation: scaffold, schema + migrations, auth, RBAC, UI shell, protected routes, tests | ✅ Complete |
| 2     | Academic structure admin CRUD                                | ✅ Complete |
| 3     | Registration applications + registrar review                 | ✅ Complete |
| 4     | Enrollment workflow + historical records                     | ✅ Complete |
| 5     | Grade management + student grade viewing                     | ✅ Complete |
| 6     | Role dashboards + announcements                              | ✅ Complete |
| 7     | Security pass + full audit coverage                          | ✅ Complete |
| 8     | Playwright E2E + responsive QA                               | ✅ Complete |

## 7. Phase 1 — Foundation (delivered)

What actually ships in this phase:

- **Schema & migrations** — all 24 tables defined, a single committed migration,
  seed script that creates roles, grade levels (K + 1–12), grading components
  (WW/PT/QA), an active academic year with 4 quarters, and an admin + registrar
  user.
- **Auth backend** — scrypt password hashing (no native deps), opaque session
  tokens (SHA-256 stored, 32-byte random), 30-day sliding sessions, server-side
  session resolution in `00.session.ts`, CSRF origin check in `01.csrf.ts`,
  IP+email rate limits on register/login/forgot/verify, audit log on every
  sensitive action, email-verification token lifecycle, password reset token
  lifecycle, all single-use tokens are hashed before storage.
- **RBAC** — `requireAuth`, `requireRoles` server guards; `auth` and `guest`
  route middleware; `useAuth` composable with SSR cookie forwarding.
- **UI shell** — design tokens (navy + accent), Tailwind v4 component layer,
  custom `AppButton / AppField / AppSelect / AppCard / AppAlert / StatusBadge /
  PageHeader / EmptyState`, three layouts (`default`, `auth`, `app`), role-aware
  sidebar in the app shell.
- **Pages** — public landing, sign in, register (with grade level selector from
  DB), forgot/reset password, verify email, plus a protected dashboard with
  account info, application status, and security card, plus a profile page and
  change-password page.
- **Tests** — 12 Vitest tests across 4 files covering password hashing, rate
  limiter, zod schemas, and a real-DB integration test of the full auth service
  (register → login → session → change password → reset password).
- **QA gates passed** — `npm run typecheck` clean, `npm run lint` clean (0
  errors), `npm test` green, `npm run build` succeeds, and a smoke test through
  both dev and production servers confirms register/login/dashboard all return
  200 against the real database.

## 8. Phase 2 — Academic structure admin CRUD (delivered)

What ships in this phase:

- **CRUD API endpoints** — 20 authenticated endpoints for academic years, grading
  periods, grade levels, sections, subjects, programs, and teacher assignments,
  each with Zod validation, RBAC (admin-only mutations), and audit logging.
- **Service layer** — `academic.service.ts` with transactional invariants (single
  current year/period, duplicate detection, referential-integrity checks before
  deletes).
- **Admin UI pages** — 7 pages (index, years, years/[id]/periods, grade-levels,
  subjects, sections, programs, teacher-assignments) with DataTable, modal
  create/edit forms, inline set-current, and delete confirmation.
- **Tests** — integration test covering the full lifecycle of all entities with
  uniqueness, referential, and role-based guards.

## 9. Phase 3 — Registration applications + registrar review (delivered)

What ships in this phase:

- **Student registration** — public registration form creates a user, student
  profile, and automatically submits a registration application for the current
  academic year.
- **Application lifecycle** — status transitions (`submitted` → `under_review` →
  `needs_information` → `approved`/`rejected`/`withdrawn`) enforced by a
  transition matrix with RBAC and per-transition validation.
- **Registrar/admin review** — list view with filters and stats, detail view with
  applicant info, history timeline, and decision actions (approve with student
  number assignment, reject, request more info, mark under review).
- **Student dashboard** — `dashboard/enroll` pages to submit and track
  applications; withdraw own open applications.
- **Tests** — integration test covering the full lifecycle from registration
  through approval, including student-number assignment and audit-log
  verification.

## 6. Environment variables

See `.env.example`. Required: `DATABASE_URL`. Optional: `SEED_ADMIN_PASSWORD`,
`SEED_REGISTRAR_PASSWORD`, `EMAIL_VERIFICATION_REQUIRED`, `MAIL_DRIVER`,
`APP_ORIGIN` (links in emails).
