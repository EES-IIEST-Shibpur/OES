# OES technical handover guide

Dec 31, 2026 · @Graho

## Overview

OES is the online exam system of the Electrical Engineers’ Society, IIEST Shibpur. Students know it as **AptiCrack**. It is three apps in one Git repository: a student site, an admin portal and an API.

The code is at [github.com/EES-IIEST-Shibpur/OES](https://github.com/EES-IIEST-Shibpur/OES), branch `main`, release `v1.1.0`.

| Part | Live address | Hosted on | Version live on 31 Dec 2026 |
| --- | --- | --- | --- |
| Student site | [apticrack.eesiiests.in](https://apticrack.eesiiests.in) | Vercel | 1.1.0 |
| Admin portal | [admin.apticrack.eesiiests.in](https://admin.apticrack.eesiiests.in) | Vercel | Shown in its side menu |
| API | [api.apticrack.eesiiests.in](https://api.apticrack.eesiiests.in/api/health) | Render, service `oes-updated` | 1.0.0 |

The API is one release behind the student site. Deploy it from the Render dashboard, then check that `/api/health` reports 1.1.0.

> ⚠️ **Never run `npm run seed` against the live database.** It deletes every table, including all students, exams and results. It uses whatever database `apps/backend/.env` points to and does not ask first.

In your first week:

1. Get access to every account in the handover checklist at the end.
2. Run all three apps on your own computer with your own empty database.
3. Create an exam as an admin and take it as a student.
4. Make a small change and release it.

## Architecture and code layout

![Diagram: Both sites go through one API, which talks to every other service (OES architecture: two sites, one API, five outside services)](images/chart-4f68fe776759dbfe.png)

+ HTTPS requests with the login cookie
+ Student site · apps/frontend, Next.js on Vercel · Signup, taking exams, results
+ Admin portal · apps/admin, Next.js on Vercel · Exams, question bank, live monitoring
+ API (highlighted) · apps/backend, Express on Render · Checks logins, stores answers, keeps exam time and calculates scores · Every minute: submits exams whose time is over
+ Neon · PostgreSQL: all saved data
+ Upstash · Redis: cache and job queues
+ Resend · Verification and reset emails
+ Cloudinary · Question images
+ Gemini · AI question drafts
+ Student site → API
+ Admin portal → API
+ API → Neon
+ API → Upstash
+ API → Resend
+ API → Cloudinary
+ API → Gemini

The sites hold no data and no secrets. Every rule that matters, such as time limits, scoring and permissions, is enforced in the API.

| Folder or file | What is there |
| --- | --- |
| `apps/frontend/src/app` | Student pages. Each folder is one web address |
| `apps/frontend/src/components`, `hooks`, `lib` | Shared student site code. `lib/api.js` makes all API calls |
| `apps/admin/src/app` | Admin pages: `exams`, `questions`, `drafts`, `dashboard` |
| `apps/backend/src/server.js` | Starts the database, Redis, queues, timer job and web server |
| `apps/backend/src/modules` | One folder per feature, each with its database models, controllers and routes |
| `apps/backend/src/services` | Scoring, email, cache, image upload and AI extraction |
| `apps/backend/src/cron` | The job that submits overdue exams |
| `apps/backend/src/config` | Database, Redis and environment settings |
| `scripts` | `dev.mjs` runs all three apps. `release.mjs` creates releases |

Main tools: Next.js 16, React 19 and Tailwind CSS 4 for the sites; Express 5, Sequelize 6, PostgreSQL and BullMQ for the API. Everything is JavaScript, not TypeScript.

## Local setup

You need Git, Node.js 22.19 or newer, and an empty PostgreSQL database that belongs to you. Redis and email are optional on your own computer.

The install, build, lint, first start, admin creation and seed steps below were run from a clean clone of v1.1.0 on 31 Dec 2026. That test used Windows 11, Node 26.15.1 and PostgreSQL 17, with Redis off.

### 1. Clone and install

```bash
git clone https://github.com/EES-IIEST-Shibpur/OES.git
cd OES
npm ci
```

Run `npm ci` once, in the root folder. It installs all three apps. If PowerShell blocks npm, type `npm.cmd` instead of `npm`.

### 2. Create your own database

Use either of these:

- **Neon (easiest):** create a free project at [neon.tech](https://neon.tech). Its connection details give you the host, database, user and password.
- **PostgreSQL on your computer:** install it and create a database named `oes`. It must use port 5432, because v1.1.0 ignores `PGPORT`.

Do not use the live database for development.

### 3. Create the environment files

Git does not store these files, so a fresh clone has none.

Copy `apps/backend/.env.example` to `apps/backend/.env`, then change these lines:

```bash
PGHOST=your-host
PGDATABASE=your-database
PGUSER=your-user
PGPASSWORD=your-password
JWT_ACCESS_SECRET=any-long-random-text
JWT_EMAIL_SECRET=another-long-random-text

# Add this line to run without Redis
ENABLE_REDIS=false
```

The example file has `PGSSLMODE=require`. Keep it for Neon. For PostgreSQL on your own computer, change it to `PGSSLMODE=disable`.

Create `apps/frontend/.env.local`:

```bash
NEXT_PUBLIC_BACKEND_URL=http://localhost:8000
NEXT_PUBLIC_ADMIN_URL=http://localhost:3001
```

Create `apps/admin/.env.local`:

```bash
NEXT_PUBLIC_BACKEND_URL=http://localhost:8000
```

### 4. Start everything

```bash
npm run dev
```

| App | Address |
| --- | --- |
| Student site | http://localhost:3000 |
| Admin portal | http://localhost:3001 |
| API health check | http://localhost:8000/api/health |

The API creates its tables on the first start. A good start prints `Database connected & synced` and then `Server running on port 8000 [development]`. An `SMTP check failed` message is normal until you set up email.

### 5. Get test accounts

To fill your own empty database with sample data, run this. It deletes everything already in that database:

```bash
npm run seed --workspace=oes_backend
```

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@college.edu` | `password123` |
| Student | `student1@college.edu` to `student30@college.edu` | `password123` |

The five sample exams are already over, so students can see results but cannot start them. Create a new exam in the admin portal to test taking one.

## Environment variables

Each app reads its own file: `apps/backend/.env`, `apps/frontend/.env.local` and `apps/admin/.env.local`. In production, set the same names in the Render and Vercel dashboards. Never commit real values.

### API

| Name | Needed in production | What it does |
| --- | --- | --- |
| `APP_ENV`, `NODE_ENV` | Yes | Set both to `production`. This turns on secure cookies and the production addresses |
| `PGHOST`, `PGDATABASE`, `PGUSER`, `PGPASSWORD` | Yes | Database connection |
| `PGSSLMODE`, `PGCHANNELBINDING` | Yes | Set both to `require` for Neon |
| `JWT_ACCESS_SECRET` | Yes | Signs login sessions. Changing it logs everyone out |
| `JWT_EMAIL_SECRET` | Yes | Signs email verification links |
| `PROD_FRONTEND_URL`, `PROD_ADMIN_URL` | Yes | Addresses of the two sites. Used in email links and to decide which sites may call the API |
| `COOKIE_DOMAIN` | Yes | Lets the sites and the API share the login cookie. Live value: `.eesiiests.in` |
| `REDIS_URL` | Yes, unless Redis is off | Redis connection. Starts with `rediss://` on Upstash |
| `RESEND_API_KEY` | Yes | Sends email through Resend |
| `SMTP_FROM`, `SMTP_FROM_NAME` | Yes | Sender address and name. The address must be on the domain verified in Resend |
| `CONTACT_EMAIL` | Yes | Receives contact form messages |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | For question images | Image storage |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | For AI drafts | Reads questions from text, images and PDFs |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | No | Used only when `RESEND_API_KEY` is empty |
| `DEV_FRONTEND_URL`, `DEV_ADMIN_URL` | No | Site addresses on your computer |
| `EXAM_MAX_VIOLATIONS` | No | Warnings allowed before an exam is submitted. Default 5 |
| `GEMINI_DAILY_REQUEST_LIMIT` | No | Daily limit shown on the AI usage panel. Default 500 |
| `PORT` | No | Default 8000. Render sets its own |
| `ENABLE_REDIS`, `ENABLE_CRON_JOBS`, `ENABLE_EMAIL_QUEUE`, `ENABLE_SCORE_QUEUE` | No | Set one to `false` to turn that part off |

`SMTP_FROM`, `SMTP_FROM_NAME`, `CONTACT_EMAIL` and the three Cloudinary names are missing from `.env.example`, so add them by hand.

To make a secret, run this once for each one:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### Sites

| Name | App | What it does |
| --- | --- | --- |
| `NEXT_PUBLIC_BACKEND_URL` | Student site and admin portal | Address of the API, with no slash at the end |
| `NEXT_PUBLIC_ADMIN_URL` | Student site | Where the admin login link goes |

These two are built into the site. After changing one in Vercel, redeploy the site or nothing changes.

## Database

The API creates any missing tables each time it starts, so an empty database needs no manual setup.

| Data | Tables |
| --- | --- |
| Accounts | `users`, `user_profiles` |
| Question bank | `questions`, `options`, `numerical_answers` |
| Exams | `exams`, `exam_questions` |
| Student attempts | `exam_attempts`, `student_answers`, `exam_violations` |
| AI drafts | `question_draft_batches`, `question_drafts`, `question_option_drafts` |

### Create the first admin

No page can create an admin. Sign up on the student site with the admin’s email, then run this in the Neon SQL editor or `psql`:

```sql
UPDATE users
SET role = 'ADMIN', "emailVerified" = true
WHERE email = 'admin-address@example.com';
```

It should report one changed row. Then log in to the admin portal. Keep the double quotes, because the column name contains a capital letter.

### Change a table

The project has no migration tool. The API creates missing tables but never changes existing ones, so a new column needs two edits:

1. Add the field to the model in `apps/backend/src/modules`.
2. Add an `ALTER TABLE ... ADD COLUMN IF NOT EXISTS ...` statement to `ensureDatabaseObjects` in `apps/backend/src/config/db.js`.

If you skip the second step, it works on a new database but fails on the live one.

### Back up

Take a backup before each exam and before any table change:

```bash
pg_dump "postgresql://USER:PASSWORD@HOST/DATABASE?sslmode=require" -Fc -f oes-backup.dump
```

The file contains students’ personal data. Do not commit it or share it.

## Deploy from scratch

Follow this to build a complete new copy of the system. To update the live one, follow “Releases and routine work” below.

The repository has no hosting configuration files. The settings below come from the code, so compare them with the existing Render and Vercel projects before changing those.

### Before you start: use one domain

Both sites and the API must be on subdomains of the same domain, because they share one login cookie. This is how the live system does it:

- `apticrack.eesiiests.in` for the student site
- `admin.apticrack.eesiiests.in` for the admin portal
- `api.apticrack.eesiiests.in` for the API

Login will not work on the default `vercel.app` and `onrender.com` addresses.

### 1. Create the outside services

| Service | What to do | What to save |
| --- | --- | --- |
| [Neon](https://neon.tech) | Create a project | Host, database, user, password |
| [Upstash](https://upstash.com) | Create a Redis database with eviction off | The `rediss://` address, not the REST address |
| [Resend](https://resend.com) | Add your domain, then add the DNS records it shows | API key |
| [Cloudinary](https://cloudinary.com) | Create an account | Cloud name, API key, API secret |
| [Google AI Studio](https://aistudio.google.com/app/apikey) | Create an API key | API key |

### 2. Deploy the API on Render

Create a **Web Service** from the GitHub repository with these settings:

| Setting | Value |
| --- | --- |
| Branch | `main` |
| Root directory | Leave empty |
| Build command | `npm ci` |
| Start command | `npm run start:backend` |
| Health check path | `/api/health` |

Add every variable marked “Yes” in the API table above, plus the Cloudinary and Gemini ones. Also add `NODE_VERSION` with the value `22.19.0` or newer.

When it is running, open `/api/health` on the Render address. You should see `"success":true` and the version number.

Then add your API domain under **Custom Domains** and create the DNS record Render shows.

### 3. Deploy both sites on Vercel

Import the same repository twice, once for each site:

| Setting | Student site | Admin portal |
| --- | --- | --- |
| Root directory | `apps/frontend` | `apps/admin` |
| Framework | Next.js | Next.js |
| Build and install commands | Leave as default | Leave as default |
| `NEXT_PUBLIC_BACKEND_URL` | `https://api.your-domain` | `https://api.your-domain` |
| `NEXT_PUBLIC_ADMIN_URL` | `https://admin.your-domain` | Not needed |

Add each site’s domain in Vercel and create the DNS records it shows.

### 4. Connect them

In Render, check that these match your real addresses, then redeploy the API:

```bash
PROD_FRONTEND_URL=https://your-domain
PROD_ADMIN_URL=https://admin.your-domain
COOKIE_DOMAIN=.your-domain
```

The dot at the start of `COOKIE_DOMAIN` is the form the live system uses.

### 5. Create the first admin and test

- [ ] Sign up on the student site and open the link in the verification email
- [ ] Make that account an admin with the SQL in the Database section
- [ ] Log in to the admin portal
- [ ] Create a question with an image
- [ ] Create an AI draft from a short piece of text
- [ ] Create a short exam, add questions and publish it
- [ ] Take the exam with a second, student account
- [ ] Leave one exam open until its time runs out and check that it is submitted
- [ ] Check the results after the exam’s end time
- [ ] Reset a password by email

## How the main features work

### Accounts

- Students must verify their email before logging in. The link lasts 24 hours.
- A login lasts 7 days and is kept in a cookie that page scripts cannot read.
- A student can be logged in on one device at a time. A new login ends the old one. Admins do not have this limit.
- Password reset codes last 15 minutes.

### Exams

1. An admin creates an exam as a draft and adds questions.
2. The admin publishes it. **A published exam cannot be edited, unpublished or deleted from the portal**, so check the times, duration and questions first.
3. During the exam window, a student can start it once. Questions and options appear in a different order for each student.
4. The attempt ends at the exam’s end time or when the student’s duration runs out, whichever comes first. Someone who starts late gets less time.
5. The API submits overdue attempts every minute, even if the student has closed the browser.
6. Scores and answer reviews open only after the exam’s end time.

During an exam, admins can add 1 to 60 extra minutes at a time, unlock an attempt for a new device, submit it or disqualify the student.

### Scoring

| Answer | Marks |
| --- | --- |
| Correct | Full marks set for that question in the exam |
| Wrong | Minus the question’s negative marks |
| Empty | 0 |

A multiple-correct answer must match every correct option exactly; there are no part marks. A numerical answer counts if it is within the set tolerance. The exam total never goes below 0.

### Exam security

The student site reports events such as switching tabs, leaving fullscreen, copying and pasting. After 5 warnings, the exam is submitted. A changed network address or browser flags the attempt for admins but does not count as a warning.

### AI question drafts

An admin uploads text, a CSV file, an image or a PDF. Gemini turns it into draft questions. Gemini never marks the correct option, so an admin must set the answers and confirm the batch before anything enters the question bank.

### Where to make common changes

| To change | Edit |
| --- | --- |
| Contact email, social links, society name | `apps/frontend/src/constants/site.js` |
| Email wording | `apps/backend/src/templates` |
| Login and request limits | `apps/backend/src/middlewares/rateLimit.middleware.js` |
| Scoring rules | `apps/backend/src/services/examScore.service.js` |
| When an attempt ends | `apps/backend/src/utils/examTime.util.js` |
| Security checks in the browser | `apps/frontend/src/hooks/useExamSecurity.js` |
| Instructions given to the AI | `apps/backend/src/services/llm/prompts.js` |
| Sites allowed to call the API | `apps/backend/src/middlewares/cors.middleware.js` |

## Releases and routine work

### Release an update

1. Describe your change under **Unreleased** in `CHANGELOG.md` while you work.
2. Check both sites:

   ```bash
   npm run lint
   npm run build
   ```
3. Test the change by hand on your computer. There are no automated tests.
4. Commit everything on `main`.
5. Create the release. Use `patch` for small updates, `minor` for bigger ones and `major` for the largest:

   ```bash
   npm run release -- patch
   ```

   This updates the version in all three apps, moves the changelog notes, commits and adds a tag. Add `--dry-run` to preview it.
6. Publish it:

   ```bash
   git push --follow-tags origin main
   ```
7. Check that all three live versions match: the student site footer, the admin side menu and `/api/health`. If one is behind, deploy it from its dashboard.

Do not release during an exam. A deploy restarts the API.

To undo a bad release, redeploy the previous version from the Render and Vercel dashboards. Then fix the code with a new release.

### On exam day

- [ ] Back up the database
- [ ] Check the exam’s times, duration, questions and correct answers, then publish
- [ ] Open `/api/health` about 10 minutes before the start, to wake the API
- [ ] Take a short test exam with a student account
- [ ] Keep the exam’s live monitor open during the exam
- [ ] Afterwards, check that no attempt is still in progress and that every score is filled in

## Troubleshooting and known issues

### Common problems

| What you see | Likely cause and fix |
| --- | --- |
| `Failed to initialize database` at startup | Wrong `PG...` values, or PostgreSQL is not on port 5432 |
| `The server does not support SSL connections` | Local PostgreSQL with `PGSSLMODE=require`. Change it to `disable` |
| The API stops with a Redis error | Wrong `REDIS_URL`, or no Redis running. On your computer, set `ENABLE_REDIS=false` |
| `Cache GET error` messages with Redis off | Harmless. The API reads from the database instead |
| Login works, then sends you back to the login page | The sites and API are not on the same domain, or `COOKIE_DOMAIN` is wrong |
| The browser reports a CORS error | `PROD_FRONTEND_URL` or `PROD_ADMIN_URL` does not match the site’s address |
| A live site calls `localhost:8000` | `NEXT_PUBLIC_BACKEND_URL` was missing at build time. Add it in Vercel and redeploy |
| Verification emails do not arrive | Check the Render logs for `Resend`. The domain may not be verified, or `SMTP_FROM` may be on another domain |
| Image upload fails | The Cloudinary variables are missing |
| The first request takes a long time | Render’s free plan puts the API to sleep when nobody uses it |
| `column ... does not exist` after a deploy | A model changed without the matching `ALTER TABLE`. See the Database section |

On your own computer, you can verify a test student without email by setting `"emailVerified" = true` in the `users` table.

### Known issues

- **There are no backend tests.** `npm run test:backend` fails with “No tests found”. Scoring and time limits are the best place to start.
- **Overdue exams are not submitted while the API is asleep.** They are submitted soon after it wakes. Avoid the free plan’s sleep for real exams.
- **Vercel preview links cannot log in**, because they are on a different domain. Test on your own computer instead.
- **Older guides in the repository are partly out of date.** They mention Node 18, `.env.development` files and `NEXT_PUBLIC_API_URL`. `docs/models.md` also leaves out newer tables and columns. Follow this guide instead.
- **New files in `apps/backend/docs` are ignored by Git.** Use `git add -f` to add one.

### Unfinished work: moving the API to Cloudflare Workers

Aminul is moving the API from Render to Cloudflare Workers. As of 31 Dec 2026 this work is only on Aminul’s computer and is not in the repository, so a fresh clone does not include it.

It replaces Redis with short in-memory caching and PostgreSQL, and moves password hashing into PostgreSQL. It also adds `wrangler.jsonc` and the commands `db:setup`, `worker:dev` and `worker:deploy`.

The live API still runs on Render. Until this work is finished, tested and committed, use the Render steps in this guide.

## Handover checklist

### Access to give the new maintainer

Invite them to each account where possible instead of sharing a password. Send any secret through a password manager, never by chat, email or this document.

- [ ] GitHub: write access to `EES-IIEST-Shibpur/OES`
- [ ] Vercel: both site projects
- [ ] Render: the `oes-updated` service
- [ ] Neon: the live database
- [ ] Upstash: the Redis database
- [ ] Resend: the sending domain and API keys
- [ ] Cloudinary: the question images
- [ ] Google AI Studio: the Gemini key
- [ ] DNS for `eesiiests.in`
- [ ] An admin account on the live admin portal

### Before the handover is complete

- [ ] Commit the Cloudflare work to its own branch, or decide to drop it
- [ ] Deploy v1.1.0 of the API on Render
- [ ] Replace the contact email in `apps/frontend/src/constants/site.js` and the `CONTACT_EMAIL` variable
- [ ] Take a database backup together
- [ ] Have the new maintainer publish one small release while the previous one watches

### After the previous maintainer leaves

- [ ] Remove their access to the accounts above
- [ ] Change the database password and all API keys, then update them in Render
- [ ] Change `JWT_ACCESS_SECRET` when no exam is running, because it logs everyone out
- [ ] Change their admin account back to a normal user in the `users` table
