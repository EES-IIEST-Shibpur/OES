# OES Monorepo

Unified npm workspaces monorepo for the Online Examination System (OES):

- `apps/frontend` (`oes-frontend`) — Student Next.js 16 app (port `3000`)
- `apps/admin` (`oes-admin`) — Admin Next.js 16 app (port `3001`)
- `apps/backend` (`oes_backend`) — Express 5 + Sequelize + PostgreSQL + Redis/BullMQ API (port `8000`)

Designed and developed by Aminul Islam for the Electrical Engineers' Society, IIEST Shibpur.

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

## Versions and releases

All three apps share one version number (`major.minor.patch`). It is shown in the student site footer, the admin
side menu and at `/api/health` on the backend.

1. While you work, describe your changes under **Unreleased** in `CHANGELOG.md`.
2. Commit everything on `main`, then create the release:

   ```bash
   npm run release -- patch   # small updates: 1.0.0 -> 1.0.1
   npm run release -- minor   # bigger updates: 1.0.5 -> 1.1.0
   npm run release -- major   # major updates: 1.4.2 -> 2.0.0
   ```

   The last number goes up to 100 and the middle one up to 10, then they roll over automatically:
   `1.0.100` -> `1.1.0` and `1.10.0` -> `2.0.0`.

   Add `--dry-run` to preview it without changing anything.
3. Publish it: `git push --follow-tags origin main`

If the Unreleased section is empty, commit titles are used instead.

## Notes

- On Windows PowerShell, if `npm.ps1` is blocked by execution policy, use `npm.cmd`.
- Each app keeps its own environment file (`apps/frontend/.env.local`, `apps/admin/.env.local`, `apps/backend/.env`).
- Nested `.git` folders inside `apps/*` were preserved so existing repository history is untouched.
