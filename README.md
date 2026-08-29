# Portalyx

> Your gateway to school.

Portalyx is a web-based school management portal for student registration, enrollment,
class and subject management, grade encoding, grade viewing, and academic records —
built for students, teachers, registrars, and administrators.

## Stack

- **Framework**: [Nuxt 4](https://nuxt.com) + Vue 3 + TypeScript (strict)
- **Database**: PostgreSQL 16+ with [Drizzle ORM](https://orm.drizzle.team)
- **Validation**: [Zod 4](https://zod.dev)
- **Styling**: Tailwind CSS v4 (custom design system, no UI kit lock-in)
- **Auth**: First-party session auth — scrypt password hashing, opaque server-side
  session tokens (SHA-256 hashed, httpOnly cookies), CSRF origin check, rate limiting
- **Tests**: Vitest (unit + integration against a real PostgreSQL test database)

## Quick start (development)

```bash
# 1. Install dependencies
npm install

# 2. Create the database and role (PostgreSQL must be running locally)
sudo -n -u postgres psql -f scripts/db-setup.sql
# (Or run the equivalent SQL manually if sudo is unavailable.)

# 3. Generate and apply the initial migration
npm run db:generate
npm run db:migrate

# 4. Seed roles, grade levels, grading components, an academic year, and admin/registrar users
npm run db:seed

# 5. Run the dev server
npm run dev
```

Then open <http://localhost:3000>.

### Seed accounts

| Role       | Email                     | Password (from `.env`)                |
| ---------- | ------------------------- | ------------------------------------- |
| Admin      | `admin@portalyx.test`     | `SEED_ADMIN_PASSWORD` (default below) |
| Registrar  | `registrar@portalyx.test` | `SEED_REGISTRAR_PASSWORD`             |

Default dev passwords (override via `.env`):

- `Portalyx!Admin2026`
- `Portalyx!Registrar2026`

## Environment variables

Copy `.env.example` to `.env` and adjust as needed.

| Variable                       | Required | Notes                                                                                 |
| ------------------------------ | -------- | ------------------------------------------------------------------------------------- |
| `DATABASE_URL`                 | Yes      | PostgreSQL connection string. Used by both Nuxt runtime and drizzle-kit.              |
| `APP_ORIGIN`                   | Yes      | Public origin used to build email links (default `http://localhost:3000`).            |
| `MAIL_DRIVER`                  | No       | `console` (default — prints to stdout) or any other value once you wire up SMTP.      |
| `EMAIL_VERIFICATION_REQUIRED`  | No       | `true` keeps new accounts in `pending_verification` until the email link is used.      |
| `SEED_ADMIN_PASSWORD`          | No       | Used only by `db:seed`. Change in non-dev environments.                              |
| `SEED_REGISTRAR_PASSWORD`      | No       | Used only by `db:seed`.                                                               |

## Scripts

| Command                | Purpose                                                   |
| ---------------------- | --------------------------------------------------------- |
| `npm run dev`          | Start the Nuxt dev server on port 3000.                   |
| `npm run build`        | Production build.                                         |
| `npm run preview`      | Preview the production build.                             |
| `npm run typecheck`    | Run `vue-tsc` over the whole project.                     |
| `npm run lint`         | Run ESLint.                                               |
| `npm run test`         | Run Vitest (unit + integration).                          |
| `npm run db:generate`  | Generate a Drizzle migration from schema changes.         |
| `npm run db:migrate`   | Apply pending migrations.                                 |
| `npm run db:studio`    | Open Drizzle Studio against `DATABASE_URL`.               |
| `npm run db:seed`      | Idempotent seed (roles, grade levels, year, admin user).  |

## Testing

Integration tests run against a real PostgreSQL test database. Create it once:

```bash
sudo -n -u postgres psql -f scripts/db-setup-test.sql
```

Then run:

```bash
npm run test
```

Tests create, drop, and re-apply the schema in `portalyx_test`, so the dev database
is never touched.

## Architecture

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for the full architecture,
database schema, and implementation plan. The build is split into phases:

1. **Foundation** — Nuxt + Drizzle + auth + RBAC + UI shell. ✅
2. **Academic structure admin CRUD** — years, periods, grade levels, sections, subjects, programs, teacher assignments. ✅
3. **Registration applications + registrar review** — apply, track, review, approve with student-number assignment. ✅
4. **Enrollment workflow + historical records** — create from approved applications, section assignment, transition history. ✅
5. **Grade management + student grade viewing** — grade sheets, weighted component scoring, submit/review/finalize/release, student grade view. ✅
6. **Role dashboards + announcements** — role-aware dashboards, registrar workspace, notifications, announcements. ✅
7. **Security pass + full audit coverage** — audit logging on sensitive actions. ✅
8. **Playwright E2E + responsive QA** — auth, admin, admissions, grading, and responsive suites. ✅

Each phase lands with real database operations, server-side authorization, and tests
— never mock-only or static-only deliverables.
