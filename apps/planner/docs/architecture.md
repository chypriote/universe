# Planner architecture

Who owns what. Three parts: the generator builds a Region, the engine plays the rules, the app shows the result. The reasons are in [ADR 0001](adr/0001-region-files-with-owner-edits-in-r2.md) and [ADR 0002](adr/0002-framework-free-engine-and-react-app.md). Words are in the two glossaries ([app](../GLOSSARY.md), [engine](../../../packages/planner-engine/GLOSSARY.md)).

```mermaid
flowchart LR
  research["Research files<br/>places, transfers, guides,<br/>timing, sources (repo)"]
  generator["Generator<br/>packages/planner-generator"]
  region["region.json<br/>research + Tree, Keys, no text"]
  texts["texts.json (repo)<br/>Owner edits (R2)"]
  worker["Worker<br/>GET /regions/id"]
  engine["Engine<br/>packages/planner-engine"]
  app["App pages<br/>apps/planner/app"]
  browser["Visitor's browser<br/>Saved trip"]

  research --> generator --> region
  region --> worker
  texts --> worker
  worker -- "merged Region JSON" --> app
  app -- "Region + Saved trip" --> engine
  engine -- "views, Itinerary, new Saved trip" --> app
  app <--> browser
  generator -. "shared rule helpers" .-> engine
```

## Generator (`packages/planner-generator`)

Turns the research files into `region.json`. It runs on a developer machine, never in the Worker. It is its own package, not part of the app: it needs only the engine, and it reads and writes files in any folder it is given. The Region folders (`apps/planner/regions`) stay in the app, which serves them.

- Owns: finding Hubs, Stays, Ways and Gates from the Route guides; Keys; the list of estimated Transfers.
- Does not own: any text (it writes Keys only), any rule about a Visitor's choices.
- Calls the engine for rules it shares with it (`parseResearch`, `parseRegion`, `baseRating`, `bestTransfer`, `stayNights`). The engine never calls the generator.
- Also holds the local best-route tool, which walks the engine and prints the best Itineraries.

## Engine (`packages/planner-engine`)

All rules of planning, as pure synchronous TypeScript. No Region file, UI framework, storage, fetch or platform API. It runs in the browser, in Node and in a Worker.

- Owns: the Region and Saved trip types and their parsing (`parseRegion`, `parseResearch`, `parseTrip`, `serialize`); what each Decision offers (`view`, `answer`, `goBack`); Ratings, Removed Places and Must-sees; the Itinerary (Days, Half days, Night stops, Day trips); Score; timing flags and Best period; Fixes.
- State: the Saved trip is the only state. The same Region and Saved trip always give the same result.
- Does not own: how anything looks, where a Saved trip is kept, how texts are chosen or merged.

## App (`apps/planner`)

The pages, the Worker and the admin. React with React Router on Cloudflare.

- Owns: pages and components; the Region route (merges `region.json`, `texts.json` and the Owner's R2 edits, ADR 0001); the Saved trip in browser storage and its file export and import; map and PDF drawing; texts in English and the local language, and the choice of which text to show; the Owner login and the admin; photos.
- Calls the engine with a Region and a Saved trip, and draws what it gets back. It decides no planning rule.
- Does not own: Hubs, Ways or Stays (the generator), Options or Itinerary Days (the engine).

## Where a rule goes

- It changes which Options a Visitor sees, or how long a Day is: the engine.
- It changes which Hubs, Stays or Ways exist in a Region: the generator.
- It changes what a Visitor sees or reads, or where data is kept: the app.
- It is a fact about a Place, Transfer or Route guide: a research file.

## Known gaps

- The app skips the Arrival and exit step when a Region has one Gate (`routes/plan.tsx`). This is a planning rule that sits in the app, not the engine.
