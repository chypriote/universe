# Planner generator

Builds a Region (`region.json`) from a Region's research files: it finds Hubs, Stays, Ways and Gates from the Route guides and writes Keys, no text. It also holds the local best-route tool. It depends only on `@universe/planner-engine`. Who owns what: [apps/planner/docs/architecture.md](../../apps/planner/docs/architecture.md). Words: [engine glossary](../planner-engine/GLOSSARY.md).

- `generate(research)`, `pathOf`, `runsOf`, `estimatedLegs`, `buildTree`: the generator.
- `bestRoutes`, `guideEntry`: the best-route search.
- `src/cli.ts` and `src/best-routes.ts` are the command lines. They read `regions/<id>` from the folder they run in, so run them through `npm run generate` and `npm run best-routes` in `apps/planner`.

Tests: `test/generate.test.ts` uses the toy Region. The tests on the real Regions are in `apps/planner/test/`, because the Region files belong to the app.
