# NammaNagara

NammaNagara is an independent civic-complaint site for Bengaluru. Residents can publish moderated reports with a location and optional photo, browse and filter public reports, and follow status history. Reports are stored by this project; they are **not** submitted to a government agency, and a status does not represent an official government response.

The site uses React, TypeScript, Vite, React Router hash routes, and Supabase. GitHub Pages serves the static frontend at `/NammaNagara/`.

## What works

- Google OAuth sign-in through Supabase Auth (email sign-in is disabled); posting requires an explicit 18+ attestation. Provider credentials and redirect URLs must be configured in Supabase before sign-in works. Failed or cross-browser sign-in returns show an error instead of silently returning to the form.
- Complaint creation with server-validated title, description, category, map location, optional photo, and a five-post-per-hour per-user limit.
- Browser-side image resizing/re-encoding to JPEG before upload, which removes embedded EXIF metadata for browser submissions (direct API uploads bypass client-side processing; server-side EXIF stripping is pending design approval).
- PostGIS ward assignment when official ward boundaries have been loaded. The migration deliberately includes no invented wards.
- Moderated, paginated feed with category, ward, status, and text filters; map view; private owner view; complaint detail and status history.
- One report per resident per published complaint, and a database-protected admin queue for moderation, report review, and status updates. Approvals and rejections match the complaint version that was loaded, so edits made in the meantime force a reload.
- Optional admin-triggered **recommendation-only** AI moderation, similar-complaint search, and a records-only status chatbot. New submissions remain private until a human admin explicitly approves them; AI errors keep them pending for review and never auto-publish.
- Private Supabase Storage bucket with owner/admin access to private submissions and signed URLs for published photos.
- A privacy notice at `/privacy` and self-serve account deletion from **My reports**, which removes the account, its reports, status history, flags and uploaded photos.
- Row-level security policies and pgTAP checks in `supabase/tests/rls.sql`.

Categories are seeded as roads, garbage, streetlights, drainage, and water leaks. Department mappings are empty and marked unverified. No user names, account emails, or user IDs are included as separate AI request fields. Text sent to Gemini moderation is redacted for likely emails, phone numbers, UUIDs and names (including capitalized words); embedding input has emails, phone numbers, UUIDs and explicit name patterns removed while place names and other capitalized words are kept. This is heuristic and cannot guarantee that all personal information is removed. The posting form warns residents not to include personal information. Google AI Studio's [free-tier terms](https://ai.google.dev/gemini-api/terms) may allow submitted text to be used to improve Google's products; check current terms before enabling Gemini.

## Run locally

Requirements: Node.js 20 or newer and npm.

```sh
npm ci
```

In PowerShell, copy the example environment file:

```powershell
Copy-Item .env.example .env
```

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in `.env` to the public project URL and publishable/anon key. These are intended for browser use; **never put a Supabase service-role key or a Gemini key in `.env`, frontend code, or Git**.

```sh
npm run dev
npm run typecheck
npm run build
```

Without Supabase configuration the app displays a setup message and cannot load or save civic data.

## Configure Supabase

The hosted project is `NammaNagara` (`cdjherwvopunmipcghoo`) at `https://cdjherwvopunmipcghoo.supabase.co`. Its schema, AI similarity support, and pgTAP extension are deployed. No service-role key or AI key is stored in this repository. To provision a separate project, use Supabase's Free plan and replace `<project-ref>` below with its reference.

### Database and RLS

The hosted project has these migrations applied:

1. `supabase/migrations/20261224125359_initial_civic_schema.sql`
2. `supabase/migrations/20261224125803_ai_similarity.sql`
3. `supabase/migrations/20261224125939_enable_pgtap_test_extension.sql`
4. `supabase/migrations/20261224163100_release_hardening.sql` — durable posting rate limit, upload checks (18+ attestation and a 25-photo grace quota), and the raised 0.85 similarity threshold. Apply this migration before release.
5. `supabase/migrations/20261225160000_sentinel_remediation.sql` — photo path owner binding & strict format check, atomic upload quota (`FOR NO KEY UPDATE`), Edge Function & report rate limits, atomic reported-complaint rejection RPC, embedding-only `updated_at` guard, embedding cleanup on rejection, `display_name` non-blank check, `confirm_adult()` timestamp preservation, and removal of obsolete `hold_complaint_for_review`. Run pre-flight queries in the migration header before validating the `NOT VALID` constraints.

For a separate project, link the Supabase CLI to it and apply the migrations in order:

```sh
npx supabase@latest login
npx supabase@latest link --project-ref <project-ref>
npx supabase@latest db push
```

The first migration creates the schema, storage bucket, triggers, grants, and row-level security policies. The second enables pgvector and adds the semantic-similarity search function. They seed only the five categories above; the wards table intentionally remains empty. The RLS test suite (`supabase/tests/rls.sql`) previously passed all 11 baseline assertions on the hosted project and has been extended to 30 assertions covering the new remediation migration (awaiting isolated staging/local execution). To rerun it, paste `supabase/tests/rls.sql` into a fresh SQL Editor query; it creates temporary fixtures inside a transaction and rolls them back.

### Authentication

In **Authentication → URL Configuration**, set:

- Site URL: `https://arysre.github.io/NammaNagara/`
- Additional redirect URLs: `http://localhost:5173`, `http://localhost:5173/NammaNagara/`, `https://arysre.github.io/NammaNagara/`, and `https://arysre.github.io/NammaNagara/**` (the wildcard entry is required because sign-in returns with a `next` query parameter)

The site signs in through Google only, so the email provider is disabled in Supabase and no SMTP setup is needed. The Google button is hidden automatically while the Google provider is disabled. `supabase/config.toml` is set to the same live Site URL and redirect list, but the hosted project's values are dashboard-side and must be set there too.

For Google, create an OAuth web client in Google Cloud Console and set its authorized redirect URI to `https://<project-ref>.supabase.co/auth/v1/callback`. Then enable Google under **Authentication → Sign In / Providers** in Supabase, enter the OAuth client ID and secret there, and save. In the Google Auth Platform, publish the app (or add test users) before sharing the site. OAuth secrets belong only in the provider dashboard, not in this repository.

### Deploy Edge Functions and enable AI

Install/use the Supabase CLI, authenticate, and link this repository to your project:

```sh
npx supabase@latest login
npx supabase@latest link --project-ref <project-ref>
```

Deploy the five functions:

```sh
npx supabase@latest functions deploy moderate-complaint
npx supabase@latest functions deploy similar-complaints
npx supabase@latest functions deploy civic-chat
npx supabase@latest functions deploy index-approved-complaint
npx supabase@latest functions deploy delete-account
```

All five Edge Functions should be deployed to the hosted project with JWT verification enabled (redeploy all five after any change to `_shared/`). Supabase provides the function runtime's `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`. Do not copy the service-role key into GitHub, the frontend, or a Vite variable. The Gemini key is optional and is not configured on the hosted project; without it, new submissions remain private and pending for admin review, and AI review returns them held. To enable admin-triggered AI review, create a Gemini API key in Google AI Studio and set it as a server-side function secret:

```sh
npx supabase@latest secrets set ALLOWED_ORIGINS=https://arysre.github.io
npx supabase@latest secrets set GEMINI_API_KEY=<your-key> GEMINI_MODEL=gemini-3.5-flash-lite
```

`gemini-3.5-flash-lite` is the current default and has a free tier according to Google's [model](https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite) and [pricing](https://ai.google.dev/gemini-api/docs/pricing) documentation. Free-tier access, quotas, model availability, and terms can change; stay on the free tier and do not enable paid billing if that is a requirement. A quota/error response safely leaves the report held for review. The chatbot and similarity lookup use Supabase's built-in `gte-small` embedding model; embeddings are English-focused, and similarity results may be weak for other languages.

### Promote the first admin

Sign in to the site once with the account that should administer it. In the SQL Editor, find that account's profile ID and assign the role using a trusted account email:

```sql
update public.profiles
set role = 'admin'
where id = (
  select id
  from auth.users
  where email = 'admin@example.com'
);
```

Run this only as a trusted project owner. There is no public admin signup or role-change path.

### Add official wards (optional)

Provide a current, official Bengaluru ward GeoJSON dataset before loading boundaries. The site does not include guessed ward boundaries. Convert each official Polygon or MultiPolygon feature to EPSG:4326 and insert its name, official code, and geometry into `public.wards`. Once loaded, new complaint pins are assigned to a containing ward with PostGIS. Department/category mappings must remain labelled **unverified** until confirmed against current official information.

## Publish on GitHub Pages

GitHub Pages is configured to build from GitHub Actions, and the repository variables are set for the hosted Supabase project. The deployed site URL is <https://arysre.github.io/NammaNagara/>. For another repository/project, add these Actions variables under **Settings → Secrets and variables → Actions → Variables**:
   - `VITE_SUPABASE_URL`: `https://<project-ref>.supabase.co`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`: your project's publishable/anon key

Push to `main` or run **Actions → Deploy to GitHub Pages**. The workflow builds the static site and publishes `dist`.

Only the public URL and publishable key are embedded in the static build. Never add the service-role key, Google OAuth secret, or Gemini key as a `VITE_*` variable.

## Verification and limitations

`npm run typecheck`, `npm run build`, and Deno checks for all five Edge Functions can be run locally. The RLS pgTAP suite has 11 assertions and passed against the hosted project. The moderation endpoint also rejects unauthenticated requests. Authentication still needs its dashboard Site URL/redirect allowlist configured; Google sign-in additionally needs OAuth client credentials, and the first administrator must be promoted manually as shown above.

Ward detection remains unavailable until official ward GeoJSON is loaded. Government department mappings are unverified, there is no government integration, and the site makes no claim that any complaint reached an agency. The site contains no fabricated complaints, statistics, testimonials, or government contacts.
