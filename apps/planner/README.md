# Planner

The public trip planner (see `GLOSSARY.md` and `docs/adr/`). The rules live in `packages/planner-engine`; this app holds the generator, the Worker and the pages: React Router in framework mode on Cloudflare (ADR 0002).

## Region route

`GET /regions/<id>` returns one public Region as JSON: the repo `region.json`, then the Region's written texts (`regions/<id>/texts.json`, optional), then the Owner's edits from R2 (`edits/<id>.json` in the `FILES` bucket: `texts` by Key, `places` by id, `photos` by Place id). An edit wins over a written text. A Key or Place that is gone drops its text and edit. The toy Region is served too. Locally, R2 is simulated.

## Region files

A Region is a folder `regions/<id>/` with five research files: `places.json` (Region, Areas, Places), `transfers.json`, `guides.json`, `timing.json` and `sources.json`. The generator writes `region.json` beside them: the research plus the Tree, with Keys and no text. The toy Region's research files are in `packages/planner-engine/test/toy/`.

## Commands

From the repo root:

- `npm run generate -w apps/planner -- <region id>` builds `regions/<id>/region.json`. `--dir <folder>` reads another folder.
- `npm run generate:toy -w apps/planner` rebuilds the toy Region file (a test fails when it is stale).
- `npm run dev -w apps/planner` serves the app and the Region route.
- `npm run types -w apps/planner` regenerates the Worker and route types after a change to `wrangler.jsonc` or the routes.
- `npm run build -w apps/planner` builds the app.
- `npm run ci -w apps/planner` runs format, lint, type check, tests and the build.
