# Sri's Henna Palette

React and Vite customer website with a protected admin dashboard, Supabase reviews and feedback, and Supabase-backed portfolio persistence and photo storage.

## Safe first deployment and data migration

The committed `src/data/portfolio.json` is the source snapshot for the first import. It currently contains 17 designs, 3 route aliases, 8 categories and 24 unique referenced photos. The migration below never deletes or edits those repository files. The migration script stops if the Supabase project already has a `portfolio_state` row; inspect that row and plan a deliberate merge before proceeding in that case.

Before running a database change, make a Supabase backup/export and keep the repository and `public/images` files unchanged. The provided SQL is additive: it creates one new table and enables RLS. It does not alter or drop review, feedback, catalog or existing portfolio tables.

## Environment variables

Add these values in Vercel Project Settings → Environment Variables for Production (and Preview if needed). Use the same project URL for both server and browser settings.

| Variable | Where it is used | Value |
| --- | --- | --- |
| `SUPABASE_URL` | Server only | `https://<project-ref>.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only | Supabase secret/service-role key; never prefix this with `VITE_` |
| `ADMIN_PASSWORD` | Server only | Unique password, at least 12 characters |
| `ADMIN_SESSION_SECRET` | Server only | Random secret, at least 32 characters; changing it signs out existing sessions |
| `VITE_SUPABASE_URL` | Browser build | Same Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Browser build | Supabase publishable/anon key only |
| `SUPABASE_STORAGE_BUCKET` | Optional server setting | Defaults to `portfolio-images` |

Example: `ADMIN_SESSION_SECRET` can be generated with `node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"`. Never place the service/secret key in a `VITE_*` variable. The frontend only uses the publishable/anon key for customer review and feedback operations. Admin database access and portfolio reads use the server function.

For local admin development, copy `.env.example` to `.env` and provide the same values. `.env` is ignored by Git.

## Supabase setup

1. In Supabase SQL Editor, run `supabase/migrations/202612310001_portfolio_storage.sql`. It creates `public.portfolio_state`, enables RLS and grants table access only to `service_role`.
2. Keep the existing `design_catalog`, `design_reviews` and `customer_feedback` RLS and policies in place. Do not expose `portfolio_state` to `anon` or `authenticated`.
3. Configure the environment variables above before running the import. The migration script creates a public-read `portfolio-images` bucket if it does not exist. It does not make uploads public: uploads are performed with short-lived signed URLs minted by the server. If that bucket already exists but is private, the script stops for manual review.
4. Run `npm run migrate:portfolio` from the project root. It checks that there is no `portfolio_state` row, uploads each unique local image to the same relative storage path, then inserts the portfolio JSON (including all route aliases) and adds missing catalog entries. Existing design catalog rows are left as they are. Uploads use upsert so a safe rerun can resume after a partial upload failure; existing portfolio rows are never overwritten.
5. Confirm a row exists in `portfolio_state`, the `portfolio-images` bucket is public for reads, and the gallery images load before deploying. Keep the original `public/images` files as a rollback and URL compatibility copy.

The import is intentionally not automatic during build or deploy. If the remote project already has portfolio content, stop and inspect/export it before writing a merge script. Do not run the first-import script as an overwrite tool.

## Deploy to Vercel

1. Push this project to the Git provider connected to Vercel.
2. Import the repository in Vercel. Use the project root as the Root Directory, `npm run build` as the Build Command and `dist` as the Output Directory. The build also copies the existing admin UI into `dist/admin`.
3. Add the environment variables above, then redeploy so Vite embeds only the public Supabase URL/key and functions receive the server-only credentials.
4. Visit `/`, `/portfolio`, `/about`, `/contact` and `/admin` on the deployment. Vercel rewrites the customer routes to the SPA and serves the admin UI from `/admin`.
5. Sign in at `/admin`, test a portfolio save, a small photo upload, review moderation, feedback listing and analytics. New photos are uploaded by the browser directly to Supabase Storage using one-time signed upload URLs; the Vercel function does not receive image bytes. The current file limit is 12 MB and accepted formats are JPEG, PNG and WebP.

## Local development

```powershell
npm install
npm run dev
```

For the existing admin UI and API locally, start a second terminal and run:

```powershell
npm run admin
```

Open `http://127.0.0.1:4174/admin`. The local admin server uses the same serverless request handler and signed-cookie authentication. The local site preview opens on the Vite server at port 5173.

## API and data behavior

- Existing admin endpoints remain under `/api/login`, `/api/logout`, `/api/data`, `/api/reviews`, `/api/feedback` and `/api/images`.
- Customer pages request public portfolio JSON from `/api/portfolio`; bundled JSON remains a fallback if server configuration or Supabase is unavailable.
- Review/feedback customer submissions and approved-review visibility continue using the existing Supabase policies and the browser publishable key.
- Admin sessions are HMAC-signed, HttpOnly, SameSite=Strict cookies. Production cookies are Secure. Mutating admin requests require a same-origin `Origin` header.
- No session state is stored in a process-local Map. The `ADMIN_SESSION_SECRET` signs stateless eight-hour sessions.
- Legacy `/images/...` references remain valid. Deleting a legacy image removes its portfolio reference but preserves the original deployed file. Storage-backed images are deleted only after the design is saved and no portfolio record references them.

## Checks

```powershell
npm run build
npm run lint
node --check api/_lib/admin.mjs
node --check 'api/[...path].js'
node --check admin/server.mjs
node --check admin/admin.js
```
