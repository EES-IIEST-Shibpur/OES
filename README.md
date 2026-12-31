# OES Monorepo

Unified npm workspaces monorepo for the Online Examination System (OES):

- `apps/frontend` (`oes-frontend`) — Student Next.js 16 app (port `3000`)
- `apps/admin` (`oes-admin`) — Admin Next.js 16 app (port `3001`)
- `apps/backend` (`oes_backend`) — Express 5 + Sequelize + PostgreSQL + Redis/BullMQ API (port `8000`)

## Commands

Run from the repository root:

```bash
# Install all workspace dependencies
npm install

# Run all 3 dev servers together (frontend, admin, backend)
npm run dev

# Run individual servers
npm run dev:frontend
npm run dev:admin
npm run dev:backend

# Lint frontend & admin
npm run lint

# Build frontend & admin
npm run build
```

## Notes

- On Windows PowerShell, if `npm.ps1` is blocked by execution policy, use `npm.cmd`.
- Each app keeps its own environment file (`apps/frontend/.env.local`, `apps/admin/.env.local`, `apps/backend/.env`).
- Nested `.git` folders inside `apps/*` were preserved so existing repository history is untouched.
