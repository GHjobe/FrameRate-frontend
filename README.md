# FrameRate frontend

The Vue 3 + Vite website for FrameRate: browse movies, rate and review them, get recommendations,
plan a movie night with friends (Watch Together), and moderate reports and fake ratings.
It talks to the [FrameRate backend](../FrameRate-backend) (Flask) through `/api`.

## Run it locally

You need Node 20 or newer, and the backend running on port 5000.

```
npm install
npm run dev
```

Open the address Vite prints (usually http://localhost:5173). In development, Vite forwards every
`/api` request to `http://127.0.0.1:5000` (see `vite.config.js`), so the browser only ever talks to
one address and the login cookies work without any CORS setup.

Start the backend first (`python run.py` in the backend folder, see its README for `.env` and
`flask db upgrade`). Run `python seed_data.py` there to get sample users and ratings.

## Try the main features

1. **Register**, then open the verification link. While developing it is printed in the backend's
   console window as `[email verification] ... Link: ...`.
2. **Log in.** A new account goes through onboarding (genres, streaming services, region, language).
3. **Open a movie** to rate it, write a review, mark reviews helpful, report a review, add it to
   your favorites or watchlist.
4. **For You** and **Watch Together** need ratings: rate a handful of movies first. Watch Together
   adds friends by username.
5. **Moderation** needs a moderator account. In the backend folder run
   `python set_role.py <username> moderator`, then log in again.

## Build for production

```
npm run build
```

The finished site is written to `dist/`. It is a static site that expects `/api` to reach the
backend on the same address.

## Put it online

The site is a static build, so it can go on any static host. The one rule that matters: `/api/*` must be
forwarded to the backend, so the browser stays on a single address and login cookies keep working.
On Render (Static Site):

| Setting | Value |
|---|---|
| Build Command | `npm install && npm run build` |
| Publish Directory | `dist` |
| Rewrite rule 1 | `/api/*` to `https://<your-backend>.onrender.com/api/*` |
| Rewrite rule 2 | `/*` to `/index.html` |

Rule 1 must come before rule 2. The full step-by-step (database, backend, demo data, demo-day checklist)
is in the backend repo: `docs/deployment.md`.

## Folder guide

| Folder | What is in it |
|---|---|
| `src/api` | One file per backend area. Each turns the backend's JSON into what the pages use |
| `src/pages` | One file per route |
| `src/components` | Reusable pieces (movie cards, review cards, moderation panels, ...) |
| `src/stores` | Pinia stores: login (`auth`), preferences, language, toasts, catalog |
| `src/router` | Routes |
| `src/utils`, `src/translations` | Helpers, and the interface text in each language |
