# 1. Region files in the repo, Owner edits in R2

Date: 2026-11-28. Decided by Nico.

A Region's research files and the generator's output (Places, Transfers, Timing and the Tree, with Keys and no text) are files in the repo. A text comes from three layers, the highest one winning: the Owner's edit, a repo file of written texts per Region, and a default template in the engine (English only, the same for every Region). The admin panel saves the Owner's edits as one JSON file per Region in R2: a list of changes, each keyed by a Key (a Stay or a Way) or by the stable id of a Place. The admin also uploads Place photos to R2, with a credit, keyed by Place id. The planner has no D1 database. A Worker route reads the generated Region file (a static asset), applies the edits and returns one Region as public JSON; the engine and any other app (such as Zhongguo, later) read only that.

In v1 a change can only replace a text or a photo. Changes to the Tree's structure (add or remove an Option or a Decision) are a later kind of change in the same file, so opening that needs no new storage or loading.

When the generator runs again, an edited text still wins. An edit or written text whose Key no longer exists is dropped. Edits are not copied back into the repo.

## Considered options

- **D1 as the only source, like Zhongguo (ADR 0001 there)**: the research and the Tree come from files and a generator, and only a few texts change, so a database would hold a copy of repo data.
- **Admin commits to GitHub**: each save waits for a deploy, and the Worker needs a GitHub token.
- **KV**: a save can take a minute or more to show, and reads are limited to 100,000 a day.
