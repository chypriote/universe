# Atlas: the design family of the Planner

> A trip planner: the Visitor answers Decisions on a map and gets an Itinerary.

Atlas builds on the Universe layer ([packages/universe/DESIGN.md](../../packages/universe/DESIGN.md)): press and hover timings, reduced motion, formats and the koala come from there and are not repeated here. Domain words are in [GLOSSARY.md](GLOSSARY.md) and, for the rules, [the engine glossary](../../packages/planner-engine/GLOSSARY.md).

## 1. Theme

**Theme statement:** a paper atlas on a desk: warm paper, a pine-green cover, an amber ribbon.

**Character:** The map and the photos carry each page. Type and thin rules give structure. One pine bar on top holds the name, the Days gauge and the page actions.

## 2. Colour

Tokens are in `app/app.css` (`:root`). Use the tokens, not raw values. No dark mode.

| Token                         | Role                                                                     |
| ----------------------------- | ------------------------------------------------------------------------ |
| `--paper`                     | Page background                                                          |
| `--surface`                   | Cards, fields, buttons                                                   |
| `--ink`                       | Text, selected state, map badges                                         |
| `--muted`                     | Secondary text, labels                                                   |
| `--rule`, `--rule-strong`     | Card borders and rules; field and button borders                         |
| `--pine`                      | Top bar, primary button, links, focus ring                               |
| `--on-pine`, `--on-pine-muted` | Text on the top bar                                                      |
| `--amber`                     | The gauge fill and the one main action in the top bar (Download the PDF) |
| `--route`                     | The route on the map                                                     |
| `--gain`, `--miss`            | The Gains and Misses labels                                              |
| `--warn`, `--warn-rule`       | Tags and notices: Degraded, Closed, last chance                          |
| `--option-1` to `--option-6`  | Copies of the first six Option colours; no component reads them yet     |

Leaflet and the PDF canvas cannot read CSS variables. They keep copies of these values in `app/components/leaflet.ts` (`MAP_COLORS`) and `app/lib/pdf.ts`. Change the three places together. The colour of a Place dot on the map is the colour of its Area, from the Region files.

**Option colours:** `MAP_COLORS.options` holds eight colours. Option `n` (counted from 0) takes colour `n` modulo 8, so a ninth Option repeats the first colour. Its letter comes from its place in the list: A, B, C and so on.

## 3. Typography

- Titles: Fraunces 600 (`--font-title`): page titles, card titles, the brand, Day numbers in the PDF.
- Text: Manrope (`--font-body`), 15px, tabular figures.
- Label: 11px, 700, upper case, wide spacing (`.label`).
- Both fonts are self-hosted in `public/fonts` (Latin, variable, OFL). Chinese text uses the system font.

## 4. Components

All in `app/app.css` and `app/components`.

- `.bar`: the pine top bar (`Frame`). Brand, Region name in both languages, gauge, language switch, actions.
- `.btn`, `.btn-primary`, `.btn-small`, `.btn-amber` (top bar only), `.link`.
- `.seg`: a row of joined buttons for one choice or a few on/off choices. The pressed one is ink.
- `.card`: surface, 1px rule, 6px corners. Photo cards put the photo first.
- `.tag`, `.notice`: a short warning word; a warning line.
- `.steps`: the Configuration steps: four, or three when the Region has one Gate (the Arrival and exit step is then left out).
- `.map`: a Leaflet map with a sepia filter on the tiles. `.badge` is a round mark on the map or in a title: an Option letter, or the nights at a stop.
- `Decision`: map band on top with every Option as a lettered, coloured line; then one photo card per Option with Gains and Misses. An Option never shows its Score change. A Stay Decision has at most 4 Options; a Way Decision has no limit, so it can show more.
- `ItineraryView` (`Itinerary.tsx`): large map, the card of the selected Day on the map, the Fixes in a column at the right, the Day strip with photos at the bottom.
- PDF (`app/lib/pdf.ts`): pine title band, the map, then a table with a row per Day: number, photo, date, Places (both names), Transfer, Sleep. Without a start date the date column is left out and Places takes its room. No Score and no photo credits: it is made to print.

## 5. Layout

- Page: 1240px maximum, 24px side padding; 800px for the Configuration questions.
- Gaps of 8, 12 and 16px. Touch targets are 44px high; small buttons 36px.
- Under 900px the Itinerary is one column, and its map is 380px high.

## 6. Depth and motion

No shadows. Depth comes from the paper and surface colours and 1px rules. Buttons use the Universe press and hover timings. Nothing else moves.

## 7. Voice

Short, plain sentences in Simplified Technical English. Glossary words keep their capital: Day, Place, Option, Stay, Fix. Buttons start with a verb.

## 8. Do's and don'ts

- Do show a photo for a Famous sight, an Option and a Day when a Place has one.
- Do keep the map visible on a Decision and on the Itinerary.
- Don't show the Score change of an Option. It would influence the Visitor.
- Don't use amber for text on paper; its contrast is too low.
- Don't add a second accent colour to the page frame.

## 9. Agent prompt guide

- Use the classes of `app/app.css`. Add a token before a new colour.
- A new map colour goes in `MAP_COLORS`, and in `pdf.ts` when the PDF draws it.
- Wrap a page in `Frame`. The koala stays in its footer.
