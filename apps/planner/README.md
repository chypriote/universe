# Planner

The public trip planner (see [docs/architecture.md](docs/architecture.md) for who owns what, then `GLOSSARY.md`, the engine's `packages/planner-engine/GLOSSARY.md` and `docs/adr/`). The rules live in `packages/planner-engine`; the generator is `packages/planner-generator`; this app holds the Region files, the Worker and the pages: React Router in framework mode on Cloudflare (ADR 0002).

## Region route

`GET /regions/<id>` returns one public Region as JSON: the repo `region.json`, then the Region's written texts (`regions/<id>/texts.json`, optional), then the Owner's edits from R2 (`edits/<id>.json` in the `FILES` bucket: `texts` by Key, `places` by id, `photos` by Place id). An edit wins over a written text. A Key or Place that is gone drops its text and edit. The toy Region is served too. Locally, R2 is simulated.

## Region files

A Region is a folder `regions/<id>/` with five research files: `places.json` (Region, Areas, Places), `transfers.json`, `guides.json`, `timing.json` and `sources.json`. The generator (`packages/planner-generator`) writes `region.json` beside them: the research plus the Tree, with Keys and no text. The toy Region's research files are in `packages/planner-engine/test/toy/`.

## Admin

`/admin` is the Owner's page. It uses the shared Owner login (`packages/owner`): a session cookie from another app is accepted. The Owner edits Stay and Way texts and a Place's summary, tips and Extra entries in both languages; edits save to R2 (`edits/<region>.json`) and show on the public pages at once. Reset removes an edit. "Texts still to write" lists Drafts and half-written texts, sorted by Hub.

Secrets the Owner sets (the same values as the other apps, so one login covers them all): `OWNER_PASSWORD` and `JWT_SECRET`. For local work, put them in `apps/planner/.dev.vars` (git-ignored) and add `OWNER_COOKIE_DOMAIN=` so the cookie works on localhost.

## Cloudflare setup (the Owner runs these)

The Worker is `planner` and serves `planner.nicolastemeni.workers.dev`. It has no database. Free tiers only.

1. Create the R2 bucket `planner-files` (it holds the Owner's edits and uploaded photos; no public URL): `npx wrangler r2 bucket create planner-files`.
2. Set the secrets, with the SAME values as the other Universe apps (one login covers them all), from `apps/planner`:
   - `npx wrangler secret put OWNER_PASSWORD`
   - `npx wrangler secret put JWT_SECRET`
3. Workers Builds (Workers & Pages, the Worker, Settings, Build): repository `chypriote/universe`, branch `master`, root directory `apps/planner`, build command `npm run build`, deploy command `npx wrangler deploy`, build watch paths `apps/planner/*`, `packages/planner-engine/*`, `packages/owner/*`, `package-lock.json`.
4. Open `https://planner.nicolastemeni.workers.dev/regions/xinjiang`: it returns the merged Region JSON. Log in on another Universe app first and `/admin` already has the session.

`OWNER_COOKIE_DOMAIN` is a var in `wrangler.jsonc`, not a secret.

## Commands

From the repo root:

- `npm run generate -w apps/planner -- <region id>` builds `regions/<id>/region.json`. `--dir <folder>` reads another folder.
- `npm run best-routes -w apps/planner -- --region <id>` prints the 5 best Itineraries of a Region by the engine's Score (the fewest Days on a tie; it searches depth first, best Score first, and cuts a trip over the most `--days`), writes each Saved trip file to `.best-routes/<id>/` (git-ignored) and prints the best as a Route guide entry. Options: `--days 10-14`, `--start 2027-05-01` (drops a Closed Place), `--config <Saved trip file>` (its Configuration and Ratings).
- `npm run generate:toy -w apps/planner` rebuilds the toy Region file (a test fails when it is stale).
- `npm run dev -w apps/planner` serves the app and the Region route.
- `npm run types -w apps/planner` regenerates the Worker and route types after a change to `wrangler.jsonc` or the routes.
- `npm run build -w apps/planner` builds the app.
- `npm run ci -w apps/planner` runs format, lint, type check, tests and the build.
