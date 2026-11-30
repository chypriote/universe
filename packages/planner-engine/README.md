# @universe/planner-engine

The planner's rules as plain TypeScript: no region, UI framework, storage, fetch or platform API (planner ADR 0002). Its calls are pure and synchronous, and it runs in the browser, in Node and in a Worker.

- `parseRegion(json)` validates a Region file and returns a typed `Region`. It throws a `RegionError` whose message lists every bad field by path.
- `parseResearch(json)` validates the research files before a Tree exists (the generator reads them).

`test/toy/` holds the research files of the toy Region (made-up Places), shared by the engine and generator tests.

Who owns what, between the generator, the engine and the app: [apps/planner/docs/architecture.md](../../apps/planner/docs/architecture.md). Its rules are in a table in [RULES.md](RULES.md) and its words in [GLOSSARY.md](GLOSSARY.md); the app's words are in [apps/planner/GLOSSARY.md](../../apps/planner/GLOSSARY.md).

Commands, from the repo root: `npm run ci -w packages/planner-engine`, `npm test -w packages/planner-engine`.
