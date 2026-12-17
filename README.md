# Ledgerly — Client Onboarding & Invoice Reminder Portal

A production-ready full-stack micro-SaaS starter for small agencies and freelancers.

## Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, shadcn/ReUI (`radix-lyra` monochrome style) on **port 3000**
- **Backend**: FastAPI, SQLAlchemy 2.0, Alembic, JWT auth + refresh tokens, background reminder worker on **port 8000**
- **Database**: SQLite for local dev, PostgreSQL-ready via `DATABASE_URL`

## Quick Start

1. Copy `.env.example` to `.env` if you want custom values.
2. Run the one-command dev script:
   ```bash
   chmod +x dev.sh
   ./dev.sh
   ```
   This runs `alembic upgrade head`, seeds the demo workspace (`alex@northstar.studio` / `demo1234`), and starts:
   - Frontend: `http://localhost:3000`
   - Backend API: `http://localhost:8000` (docs at `http://localhost:8000/docs`)

## Environment Variables

| Variable | Default | Description |
| --- | --- | --- |
| `DATABASE_URL` | `sqlite:///./portal.db` | SQLAlchemy connection string |
| `JWT_SECRET` | `dev-secret-...` | Secret key for HS256 JWT signing |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `30` | Access token TTL |
| `REFRESH_TOKEN_EXPIRE_DAYS` | `7` | Refresh token TTL |
| `CORS_ORIGINS` | `http://localhost:3000` | Comma-separated allowed origins |
| `REMINDER_POLL_INTERVAL_SECONDS` | `15` | Background worker interval |
| `VITE_API_URL` | `http://localhost:8000` | Backend base URL for Vite |

## SQLite to PostgreSQL Migration Checklist

1. Provision PostgreSQL and create a database (e.g. `portal`).
2. Update `DATABASE_URL` in `.env` / environment:
   ```bash
   export DATABASE_URL="postgresql+psycopg2://postgres:password@localhost:5432/portal"
   ```
3. Run the same Alembic migrations against PostgreSQL:
   ```bash
   cd backend
   alembic upgrade head
   python -m app.seed
   ```
4. **Dialect notes**:
   - `String(36)` UUIDs map to `VARCHAR(36)` in both SQLite and PostgreSQL.
   - `DateTime(timezone=True)` maps to `DATETIME` in SQLite and `TIMESTAMPTZ` in PostgreSQL.
   - Monetary amounts are stored as `INTEGER` (`total_cents`, `unit_price_cents`) to avoid `FLOAT` vs `DOUBLE PRECISION` rounding differences.

## Tests & Checks

Backend unit tests:
```bash
cd backend
.venv/bin/pytest
```

Frontend type-check & production build:
```bash
cd frontend
npm run lint
npm run build
```
