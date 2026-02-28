# Billin MVP

**Billin** is a Web2 + Web3 hybrid personal finance app that centralises monthly household bills, provides smart reminders, and offers a unified financial snapshot — with a strict non-custodial wallet design.

This repository contains the runnable full-stack MVP: an **Express + PostgreSQL** backend and a **React (Vite)** frontend.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, Vite, React Router v6 |
| Backend | Node.js, Express 4, PostgreSQL 16 |
| Auth | JWT (access + refresh tokens), bcrypt |
| Jobs | node-cron (reminder scheduler) |
| Infra | Docker, Docker Compose, nginx |

---

## Quick Start (Docker Compose)

The fastest way to run the full stack:

```bash
# 1. Clone the repo
git clone <repo-url> && cd billin-mvp

# 2. Start everything (Postgres + Backend + Frontend)
docker compose up --build -d

# 3. Run database migrations
docker compose exec backend node src/config/migrate.js

# 4. (Optional) Seed demo data
docker compose exec backend node src/config/seed.js
```

Then open **http://localhost:3000** in your browser.

**Demo credentials** (after seeding): `demo@billin.app` / `Demo1234!`

To stop:
```bash
docker compose down
```

To stop and wipe all data:
```bash
docker compose down -v
```

---

## Local Development (without Docker)

### Prerequisites

- Node.js 18+
- PostgreSQL 14+ running locally
- npm or yarn

### Backend

```bash
cd backend

# Install dependencies
npm install

# Configure environment
cp .env.example .env
# Edit .env — set your DATABASE_URL

# Run migrations
npm run db:migrate

# (Optional) Seed demo data
npm run db:seed

# Start dev server (with auto-reload)
npm run dev
```

Backend runs on **http://localhost:4000**.

### Frontend

```bash
cd frontend

# Install dependencies
npm install

# Start dev server (proxies /api to backend)
npm run dev
```

Frontend runs on **http://localhost:3000** with API proxy to the backend.

---

## Project Structure

```
billin-mvp/
├── backend/
│   ├── src/
│   │   ├── config/         # DB connection, migrations, seed
│   │   ├── middleware/      # JWT auth, validation
│   │   ├── routes/          # Express routers (auth, bills, finance, account)
│   │   ├── services/        # Business logic (authService, billService, incomeService)
│   │   ├── jobs/            # Cron jobs (reminder scheduler, overdue checker)
│   │   └── index.js         # Express app entry point
│   ├── Dockerfile
│   ├── package.json
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── api/             # API client with JWT handling
│   │   ├── components/      # Layout, shared components
│   │   ├── context/         # AuthContext (React Context)
│   │   ├── pages/           # Login, Register, Dashboard, Bills, BillForm
│   │   └── styles/          # CSS
│   ├── Dockerfile
│   ├── nginx.conf
│   ├── vite.config.js
│   └── package.json
├── docker-compose.yml
└── README.md
```

---

## API Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/auth/register` | No | Create account |
| POST | `/api/auth/login` | No | Login |
| POST | `/api/auth/refresh` | No | Refresh JWT tokens |
| POST | `/api/auth/logout` | No | Revoke refresh token |
| GET | `/api/account` | Yes | Get profile |
| PATCH | `/api/account` | Yes | Update profile |
| GET | `/api/account/export` | Yes | Export all user data |
| DELETE | `/api/account` | Yes | Delete account |
| POST | `/api/bills` | Yes | Create a bill |
| GET | `/api/bills` | Yes | List bills (sort, filter, paginate) |
| GET | `/api/bills/:id` | Yes | Get bill detail |
| PATCH | `/api/bills/:id` | Yes | Update bill |
| DELETE | `/api/bills/:id` | Yes | Delete bill |
| POST | `/api/finance/income` | Yes | Add income entry |
| GET | `/api/finance/income` | Yes | List income entries |
| PATCH | `/api/finance/income/:id` | Yes | Update income entry |
| DELETE | `/api/finance/income/:id` | Yes | Delete income entry |
| GET | `/api/finance/snapshot` | Yes | Dashboard aggregation |
| GET | `/api/health` | No | Health check |

---

## Reminder Scheduler

A **node-cron** job runs every minute, checking for reminders whose `fire_at` timestamp has passed. In the MVP, reminders are logged to the console. In production, this would integrate with Firebase Cloud Messaging (FCM) for push notifications.

A daily cron at 00:05 UTC automatically marks unpaid bills with past due dates as **overdue**.

Duplicate notifications are prevented via a `reminder_logs` table with a unique constraint on `(reminder_id, scheduled_at)`.

---

## Key Design Decisions

- **Non-custodial**: No private keys or seed phrases are ever stored or transmitted. Web3 wallet features (WalletConnect) are planned for a future iteration.
- **JWT refresh rotation**: Each refresh token is single-use; using it issues a new pair and invalidates the old.
- **Auto-recurrence**: When a monthly bill is marked as paid, the next month's bill is automatically created.
- **Privacy-by-design**: Minimal PII, data export, and full account deletion supported from Day 1.

---

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `4000` | Backend server port |
| `NODE_ENV` | `development` | Environment |
| `DATABASE_URL` | — | PostgreSQL connection string |
| `JWT_SECRET` | — | Secret for signing JWTs |
| `JWT_EXPIRES_IN` | `15m` | Access token TTL |
| `JWT_REFRESH_EXPIRES_IN` | `30d` | Refresh token TTL |
| `UPLOAD_DIR` | `./uploads` | File upload directory |
| `MAX_FILE_SIZE` | `10485760` | Max upload size (bytes) |

---

## License

Private — All rights reserved.
