# Planner

The public trip planner (see `GLOSSARY.md` and `docs/adr/`). The rules live in `packages/planner-engine`; this app holds the generator and, later, the pages and the Worker.

## Region files

A Region is a folder `regions/<id>/` with five research files: `places.json` (Region, Areas, Places), `transfers.json`, `guides.json`, `timing.json` and `sources.json`. The generator writes `region.json` beside them: the research plus the Tree, with Keys and no text. The toy Region's research files are in `packages/planner-engine/test/toy/`.

## Commands

From the repo root:

- `npm run generate -w apps/planner -- <region id>` builds `regions/<id>/region.json`. `--dir <folder>` reads another folder.
- `npm run generate:toy -w apps/planner` rebuilds the toy Region file (a test fails when it is stale).
- `npm run ci -w apps/planner` runs format, lint, type check and tests.
