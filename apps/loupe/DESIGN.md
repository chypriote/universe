# Proofing: the design family of Loupe

> A tool to sort and rate the Photos of one Batch with the keyboard, on the Owner's PC.

Proofing builds on the Universe layer ([packages/universe/DESIGN.md](../../packages/universe/DESIGN.md)): press and hover timings, reduced motion, Lucide icons, formats and the koala come from there and are not repeated here. Domain words are in [GLOSSARY.md](GLOSSARY.md). Build spec: issue #532. Picked from three mockups ("Viewfinder") on 2026-12-11. Screen mockups (Batch view, Group view, Open a Batch, Settings, Send page) approved on 2026-12-12.

## 1. Theme

**Theme statement:** a camera viewfinder: black, exact, instrument.

**Character:** The Photo fills the screen inside four corner brackets. Everything else is a small readout around it, in one monospace face: grey for facts, amber for the few values that matter (counts, Scores, Kept, the selected Photo).

## 2. Colour

Dark only. No light mode. Tokens go in the app's CSS `:root`; use the tokens, not raw values.

| Token           | Value     | Role                                                                  |
| --------------- | --------- | --------------------------------------------------------------------- |
| `--black`       | `#000000` | Page background; the area around the Photo                            |
| `--rule`        | `#262626` | Rules between header, Photo, Critique panel, strip and key bar        |
| `--rule-strong` | `#4a4a4a` | Button and field borders                                              |
| `--text`        | `#d6d6d6` | Text, corner brackets                                                 |
| `--text-soft`   | `#b0b0b0` | Critique sentences                                                    |
| `--muted`       | `#8c8c8c` | Labels, file facts, frame numbers, key hints                          |
| `--amber`       | `#f0a830` | Readouts: counts, Scores, Sorter line, KEEP tag, selected ring, focus |
| `--on-amber`    | `#000000` | Text on amber (primary button, KEEP tag)                              |
| `--meter-off`   | `#2e2e2e` | Empty steps of the Score meter                                        |

The area around the Photo has no colour, so it does not change how the Photo looks. Amber is never a large area: at most a button, a tag or a 2px ring.

## 3. Typography

- One family: JetBrains Mono (400, 500, 700), self-hosted (Latin, OFL). Tabular by design.
- Text: 12px. Critique sentences 12px, line height 1.55.
- Readout and label: 11px, upper case, letter spacing 0.06em. Section labels start with `//`.
- Critique title: 18px, 500, upper case. Global Score: 56px, 700, amber, two digits (`07`).

## 4. Components

- Header: `[ LOUPE ]` in amber, the Batch, the counts (`K 012`, `X 031`, `U 074 / 117`), Run Sorter (outline button), Copy keepers (amber button).
- Photo frame: the preview at full height, 14px inside four 28px corner brackets (2px, `--text`). Under it one readout line: file name, capture time, Group and place in it (`GRP 02 · 3/4`), and the Sorter reason in amber (`▸ SORTER: …`) when the Photo has a Suggestion.
- Critique panel (right, 320 to 380px): `// CRITIQUE`, title, global Score with Stars (`/10 · ★★★★ LR`), the Score meter, then one block per criterion (name, Score in amber, sentences). Empty until the Owner asks for a Critique.
- Score meter: 10 equal steps, 8px high, 3px gaps; filled steps amber, others `--meter-off`; scale `1 … 5 … 10` above.
- Strip: thumbnails 96×64, 8px apart, frame number under each (`F0046`). Selected: 2px amber ring, 2px offset. Kept: amber `KEEP` tag top left. Rejected: `REJ` tag struck through and the thumbnail at 40% opacity. Undecided: no tag. Suggestion: amber `AI` tag bottom right. A Group: a 2px grey line under its thumbnails.
- Group view strip: only the Group's shots, thumbnails 144×96, 16px apart, the shot key under each (`[3] F0046`). Pick: `PICK` tag top left, amber 1px outline on black (not filled, so it differs from `KEEP`). The Critique panel place shows `// SORTER SUGGESTIONS`: each Suggestion with its reason, and a Take Suggestions button.
- Progress readout: label, a 10-step meter (6×8px steps, 2px gaps), count in amber (`SORTER ▮▮▮▮ GRP 07 / 19`). It takes the place of the button that started the run. A running Critique shows `RUNNING · 00:08` in the panel head, `--` as the Score and an empty meter.
- Lists (Open a Batch, Settings): rows split by `--rule`, key in brackets first, counts right-aligned. New Day folder: `NEW` tag with amber outline.
- Fields: 32px high, `--rule-strong` border, square, label above in readout style, one help sentence under it in `--muted`.
- Key bar: each key in brackets (`[K] keep`), muted text, upper case.
- Buttons: square corners, 32px high, upper case. Focus ring: 2px amber outline, 2px offset.

## 5. Layout

- Full window, no maximum width: header, then Photo and Critique panel side by side, then strip, then key bar.
- Gaps of 8, 12, 16 and 24px.
- Keys added by the mockups: C asks for a Critique, O switches the order between capture time and Score, G opens Settings, Esc goes back (to the Batch list from a Batch, to the Batch from the Group view with no change).
- Open a Batch and Settings: one column, max width 880px, centred, sections start with a `//` label over a rule.
- Under 900px the Critique panel goes under the Photo. The Send page on the phone is one column with 44px targets: Choose photos, an optional date, the chosen photos in 4 columns (✓ when sent), a progress meter with one step per photo, then the Day folders and counts (Saved, Already on the PC).

## 6. Depth and motion

No shadows, no gradients, no radius. Depth comes from rules. Moving to the next Photo swaps it at once: no slide or fade, so fast key presses never wait.

## 7. Voice

Readouts are short and upper case, like a camera screen: `KEEP`, `REJ`, `GRP 02`. Sentences (Critique, errors, Settings) are plain Simplified Technical English. Glossary words keep their capital: Batch, Photo, Group, Pick, Critique, Score.

## 8. Do's and don'ts

- Do keep the area around the Photo black, with no colour near its edges.
- Do show Kept and Rejected by tag and opacity, not by colour alone.
- Do show the key for every action in the key bar.
- Don't use amber for long text or large areas.
- Don't animate the change from one Photo to the next.
- Don't add a second accent colour.

## 9. Agent prompt guide

- Import `universe.css`, then the app's CSS with the tokens above.
- Draw the corner brackets, Score meter and tags with CSS, not images.
- Every action has a key; a button shows its key in the key bar or its label.
