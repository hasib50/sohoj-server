# Sohoj (সহজ)

**Read it. Understand it. Do it. In simple Bangla.**

Sohoj is an AI-powered accessibility and digital-inclusion assistant. It turns confusing text, official notices/forms and images into simple Bangla that people can read, listen to, and act on.

- **Competition:** TechArenaX Vibe Coding Challenge, Season 01
- **Theme:** Empower People
- **Category:** Accessibility & Digital Inclusion
- **Live site:** `ADD_YOUR_CLIENT_URL`
- **API:** `ADD_YOUR_SERVER_URL`
- **Demo accounts:** Admin `ADD_EMAIL / ADD_PASSWORD` | User `ADD_EMAIL / ADD_PASSWORD`

## The problem

Many people cannot easily read bills, notices and forms: people with low literacy, reading difficulty or low vision, elderly people, and first-time internet users. Bangla-first helper tools are rare, and more services are moving online.

## Features

| Area | What works |
|---|---|
| Simplify text | Simple Bangla version (Easy / Very easy), 3-line summary, hard-word glossary |
| Explain a notice/form | Plain explanation, papers needed, dates, tick-box checklist (progress saved) |
| Describe image | Bangla description + visible text (Gemini vision), upload up to 4 MB |
| Read aloud | Browser speech (bn-BD if the device has a Bangla voice), current word highlighted, speed control |
| Reading settings | Text size, line spacing, wide letters, high contrast, reduce motion, speech speed; saved to account |
| Library | Auto-saved results, server-side search, type filter, pagination, delete, public share link |
| Guides | 12 seeded guides; search, category filter, pagination; admin create / edit / delete |
| Free try | Guest can simplify one short text (rate limited) without an account |
| Auth | Email + password and **Google login** (BetterAuth), JWT-protected API, admin role |
| Admin | Stats, user roles, guide CRUD, feedback review |
| UI | Full-screen animated hero banner, glass navbar, gradient cards, split sign-in page, dark / light toggle in navbar and dashboard, responsive, collapsible sidebar, skeleton loaders, 404 and error pages, toasts, skip link, keyboard friendly |

**Not included / honest limits:** no payment system; profile photo is an image link (no upload); read-aloud needs a Bangla voice installed on the device; AI answers can be wrong, so every result shows a warning.

## Tech stack

- **Client:** Next.js 14 (App Router), Tailwind CSS, Framer Motion, next-themes, sonner, lucide-react
- **Auth:** BetterAuth (MongoDB adapter, Google provider, JWT plugin) running inside the Next.js app
- **Server:** Node.js, Express, MongoDB (native driver), jose (JWT verification), multer, helmet, cors, express-rate-limit
- **AI:** Google Gemini API (called from the server only)

## Folder structure

```
sohoj/
  client/                 Next.js app
    src/app/              pages (home, try, guides, s/[shareId], sign-in, sign-up, dashboard/...)
    src/app/api/auth/     BetterAuth route
    src/components/       Navbar, Footer, ThemeToggle, ResultView, ReadAloudText, DashboardShell ...
    src/lib/              auth.js (server), auth-client.js, api.js
  server/                 Express API
    src/routes/           ai, documents, guides, feedback, users, admin
    src/middleware/       verifyToken, verifyUser, verifyAdmin
    src/services/         gemini.js
    src/scripts/          seed.js, makeAdmin.js
  docs/                   project plan PDF
```

## How authentication works

1. BetterAuth (in `client/src/lib/auth.js`) handles sign up, sign in and Google login and stores users in the `users` collection.
2. After login the browser asks BetterAuth for a JWT (`authClient.token()`) and sends it as `Authorization: Bearer ...` to the Express API.
3. The Express middleware `verifyToken` checks the JWT signature using BetterAuth's public keys at `CLIENT_URL/api/auth/jwks`, then loads the fresh user and role from MongoDB. `verifyAdmin` allows admins only.
4. The account that signs up with `ADMIN_EMAIL` becomes the admin automatically.

## Database (MongoDB, 4 collections)

`users` (BetterAuth + profile + reading settings), `documents` (all AI results), `guides`, `feedback`. BetterAuth also creates `session`, `account`, `verification` and `jwks` for its own use.

## Setup

### 1. Accounts and keys you need
- **MongoDB Atlas**: create a free cluster, a database user, and allow network access (0.0.0.0/0 for the demo). Copy the connection string.
- **Google OAuth**: Google Cloud Console > APIs & Services > Credentials > Create OAuth client ID (Web).
  - Authorized JavaScript origins: `http://localhost:3000` (and your live client URL)
  - Authorized redirect URIs: `http://localhost:3000/api/auth/callback/google` (and `https://YOUR-CLIENT-URL/api/auth/callback/google`)
- **Gemini API key**: https://aistudio.google.com/apikey (free tier).

### 2. Server
```bash
cd server
cp .env.example .env        # fill the values
npm install
npm run seed                # adds 12 guides
npm run dev                 # http://localhost:5000
```
Tip: set `AI_MOCK=true` to test the whole UI without a Gemini key.

### 3. Client
```bash
cd client
cp .env.example .env.local  # fill the values (use the SAME MONGODB_URI and DB_NAME as the server)
npm install
npm run dev                 # http://localhost:3000
```
Generate `BETTER_AUTH_SECRET` with `openssl rand -base64 32` (or any long random string).

### 4. Make an admin
Set `ADMIN_EMAIL` in `client/.env.local` **before** signing up with that email. Or sign up first, then run `cd server && npm run make-admin -- you@example.com`.

## Deployment

Deploy two projects on Vercel from the same GitHub repo (or two repos), one with root directory `client` and one with `server`.

**Client env (Vercel):** `NEXT_PUBLIC_API_URL` (server URL), `BETTER_AUTH_URL` (client live URL), `BETTER_AUTH_SECRET`, `MONGODB_URI`, `DB_NAME`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `ADMIN_EMAIL`.

**Server env (Vercel):** `MONGODB_URI`, `DB_NAME`, `CLIENT_URL` (client live URL, no trailing slash), `GEMINI_API_KEY`, `GEMINI_MODEL`, `AI_MOCK=false`.

The server has `vercel.json` and `api/index.js` ready for Vercel. If you prefer Render: build command `npm install`, start command `npm start`.

After deploying: add the live redirect URI in Google Cloud Console, run `npm run seed` once against the production database (set `MONGODB_URI` locally), and test sign-in, a reload on `/dashboard`, and each tool.

## AI tools used

Claude (code generation and planning), Google Gemini API (runtime AI features).

## Environment variables are never committed

`.env` and `.env.local` are in `.gitignore`. Only `.env.example` files are in the repo.
