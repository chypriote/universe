# Engine graph search: what it does now and what to change

Date: 2026-11-30. Code read at commit `257c7e2`. Research only: no code changed.

Scope: the searches of `packages/planner-engine/src` and the best-routes search of `packages/planner-generator/src`. Words are from the engine glossary. "Audit 2" is the engine audit of the same date.

To read in ten minutes: the short answer, the "Measured" table in section 1, and section 4. Sections 2, 3, 5 and 6 are reference.

## Short answer

- The Regions are small: at most 13 Hubs and 50 Ways. No search here needs an advanced algorithm.
- The slow cases are not big searches. On Xinjiang with one far Must-see, the shortest-trip search opens about 170 nodes for each Option. Each node costs about 160 ms, and `laterPlaces` takes nearly all of it.
- Three plain changes remove most of the time and keep the results: a better order, a bound and a memo table in `laterPlaces`; a reach check before each Fix search; a Must-see check that stops when it has its answer. A scratch prototype took the `view` case of audit 2, finding 1 from 236 s to 1.0 s, its worst state (no result after 900 s) to 16 s, and the `fixes` case of finding 2 from 139 s to 0.26 s. The views and Fixes were the same in every sample.
- A named algorithm helps in one place only: a lower bound through the Must-sees in the A* heuristic (3 to 4 times fewer nodes). It changes the Days shown in some Hexi states until audit 2, finding 3 is fixed.
- A heap, IDA*, bidirectional search, k shortest paths, label-setting and an orienteering solver do not pay here. Section 5 says why.

## 1. What the engine does now

Sizes, counted from the `region.json` files:

| Region | Places | Hubs | Gates | Stays | Ways | Most Ways out of one Hub | Famous sights | Transfers | Route guides |
|---|---|---|---|---|---|---|---|---|---|
| Hexi | 27 | 2 | 1 | 4 | 8 | 4 | 7 | 38 | 1 |
| Middle Kingdom | 74 | 8 | 6 | 17 | 19 | 4 | 12 | 90 | 1 |
| Xinjiang | 75 | 13 | 2 | 23 | 50 | 9 | 6 | 89 | 15 |

H = Hubs, W = Ways, S = Stays, L = answers in the Saved trip, T = Transfers, k = Options of one Decision.

| # | Search | Where | What it really is | Cost |
|---|---|---|---|---|
| 1 | `reach` | `tree.ts:30-39` | Breadth-first reachability, no adjacency list, kept for each Hub | O(H x W) one time for each Hub |
| 2 | `decision` | `tree.ts:27-29` | Linear `find` | O(Decisions) for each call |
| 3 | `stateOf` | `state.ts:22-57` | Replay of all answers. A Way answer scans all Stays (`state.ts:50-51`) | O(L x S) for each call |
| 4 | `itineraryOf` | `itinerary.ts:220-302` | Replay of all answers. Each Transfer lookup scans all Transfers two times and all Places two times (`transfers.ts:10-11`, `60`). The Night stop set is built again for each call (`itinerary.ts:252-255`) | O(L x items x (T + Places)) for each call |
| 5 | `canReach` | `state.ts:85-93` | A new breadth-first search on the unused Ways for each call. Scans all Ways for each Hub found. Each caller copies the used set first (`state.ts:121`, `200`) | O(H x W) for each call |
| 6 | `waysToExit` | `state.ts:96-110` | Breadth-first search by levels: fewest Ways to the exit Gate | O(H x W) for each Option |
| 7 | `laterPlaces` | `state.ts:176-209` | Depth-first walk over all routes that use each Way one time ("trails"). State: Hub, with Stays or not, bit mask of used Ways. Dominance: skip a state when the same Hub was reached with a subset of the used Ways (`state.ts:189`, a linear scan of a list that is copied for each state, `state.ts:191`). Cap: 5,000 states (`state.ts:170`). `canReach` for each Way it follows (`state.ts:201`) | Exponential in W in the worst case. The dominance scan grows with the square of the states at a Hub |
| 8 | `wayKeys` | `state.ts:116-152` | One-step look: a Way is worth offering by its own Places and the Stays of its end Hub. Search 7 follows whole chains, so the two can disagree (audit 2, finding 3) | O(k x H x W) |
| 9 | `keepMustSees` | `state.ts:224-244` | Search 7 one time for the trip and one time for each Option (`state.ts:228`, `237`) | (1 + k) x search 7 |
| 10 | `halfDaysToExit` | `options.ts:61-92` | Bellman-Ford style relaxation from the exit Gate, kept for each exit Gate | O(H x W) one time |
| 11 | `completeTrip` | `options.ts:102-168` | A* on Saved trips. Queue: sorted array with binary search, `splice` and `shift` (`options.ts:115-131`). Closed set: a string of sorted sets (`options.ts:139-150`). Cap: 20,000 nodes. Each node calls `offered` (search 9) and replays the answers about 3 + 2k times | nodes x (search 9 + replays) |
| 12 | `optionViews` | `options.ts:182-261` | Search 7 for each Option (`options.ts:200`) and search 11 for each Option (`options.ts:237`) | k x (search 7 + search 11) |
| 13 | `fixes` | `fixes.ts:133-220` | For each wanted Place, each Decision from the last to the first, each other answer: replay, then search 11 with a target (`fixes.ts:152-165`, `107-115`, `42-62`) | wanted x L x k x search 11 |
| 14 | `paths` | `planner-generator/src/best.ts:41-62` | Depth-first list of complete trips, best Score first, with a Days cut and a cap. No bound on the Score | cap x 1,000 x `offered` |

### Measured (Xinjiang, Node 22, one cloud machine)

Call counts come from a copy of the engine with counters. The scripts were in a scratch folder and are not in the repo.

| Case | Time | What the counters show |
|---|---|---|
| `view`, no Must-see, after `urumqi>urumqi` | 0.5 to 0.6 s | 12 `laterPlaces` calls open 30,561 states and call `canReach` 95,257 times. 3 of the 12 calls hit the cap of 5,000. The 12 A* searches take 64 nodes in total |
| The same case, CPU profile | | 69% of the time is the walk of `laterPlaces` itself (dominance scan, list copies). 11% is `canReach`. Replay is under 5% |
| `offered`, Kanas = Must-see, same state | 0.57 s | 13 `laterPlaces` calls, 31,122 states |
| `view`, Kanas = Must-see, same state | stopped at 90 s (audit 2: 236 s) | 572 A* nodes done, 157 ms for each. 2,447 `laterPlaces` calls, 5.0 million states, 14.8 million `canReach` calls. The full `view` needs 2,064 nodes. The longest queue holds 562 entries |
| `fixes`, a Route guide path of 21 answers, one missed Place rated 4 | stopped at 90 s (audit 2: 139 s) | 87,150 A* nodes in 90 s, 1.0 ms each, with 37.5 million Transfer lookups. 4 of the first 5 searches ended with no trip. The prototype shows the whole picture: 15 searches with a target, and 13 of them cannot reach the Place, so they run to the cap or to the end. The longest queue holds 10,758 entries |

So the two slow cases have two different causes. With a Must-see, the cost is `laterPlaces` inside each A* node. In the Fix search, the cost is whole searches that cannot succeed, and replay inside each node.

## 2. What kind of problem this is

Source status: **O** = opened and read in this work. **S** = not opened; title, venue, year and the stated result were checked against web search records only. **M** = not opened, from memory. The session network blocked publisher and university hosts, so most sources are S.

| Engine search | Problem class | Source |
|---|---|---|
| `completeTrip` | Shortest path in a state graph with a heuristic: A*. It returns a cheapest path when the heuristic never overestimates | Hart, Nilsson, Raphael 1968, [record](https://dblp.org/rec/journals/tssc/HartNR68) (S). Dechter, Pearl 1985, [doi](https://doi.org/10.1145/3828.3830) (S): with a consistent heuristic A* is optimal in nodes opened |
| `completeTrip`, the state | The state holds the Hub, the used Ways, the Places seen and the hours of the last Day. This is a shortest path with resource constraints. "Each Way one time" makes it close to the elementary variant, which is NP-hard in the strong sense | Irnich, Desaulniers 2005, [record](https://econpapers.repec.org/RePEc:spr:sprchp:978-0-387-25486-9_2) (S). Feillet et al. 2004, [doi](https://doi.org/10.1002/net.20033) (S). Dror 1994, [doi](https://doi.org/10.1287/opre.42.5.977) (S) |
| `completeTrip` with a target or Must-sees | A shortest route that must pass required Places: a routing problem with required arcs and nodes (general routing, rural postman), NP-hard in general | Orloff 1974, [doi](https://doi.org/10.1002/net.3230040105) (S). Lenstra, Rinnooy Kan 1976, [record](https://ir.cwi.nl/pub/9726) (S) |
| `laterPlaces` | "Which Places lie on some trail from here to the exit Gate?" For a Place on a Way from u to v this asks for two routes with no Way in common: here to u, and v to the exit Gate. The problem of two disjoint paths in a directed graph is NP-complete | Fortune, Hopcroft, Wyllie 1980, [doi](https://doi.org/10.1016/0304-3975(80)90009-2) (S). The step from their result to this question is my own reduction, not a quoted theorem |
| `reach`, `canReach`, `waysToExit` | Reachability and fewest-edges paths: breadth-first search. For all pairs: transitive closure | Warshall 1962, [record](https://projects.csail.mit.edu/jacm/Authors/warshallstephen.html) (S). Tarjan 1972, [record](https://amturing.acm.org/bib/tarjan_1092048.cfm) (S) |
| `halfDaysToExit` | Shortest paths to one node with weights of 0 or more | Dijkstra 1959, [doi](https://doi.org/10.1007/BF01386390) (S) |
| Best routes (generator tool) | Best Score in a Days budget: the tourist trip design problem, modelled as an orienteering problem, NP-hard | Golden, Levy, Vohra 1987, [record](https://ideas.repec.org/a/wly/navres/v34y1987i3p307-318.html) (S). Vansteenwegen et al. 2011, [doi](https://doi.org/10.1016/j.ejor.2010.03.045) (S). Gavalas et al. 2014, [doi](https://doi.org/10.1007/s10732-014-9242-5) (S) |
| `stateOf`, `itineraryOf` | Not a search: a fold over the answers. The matching technique is a memo table | No source needed |

The hard classes do not mean hard instances. With 13 Hubs and 50 Ways an exact search is cheap when each state is cheap and no state is opened twice.

## 3. Candidate algorithms and data structures

| Candidate | What it gives | Source | Fit here |
|---|---|---|---|
| Dominance between labels (keep a label only when no other label at the same node is at least as good in every resource) | Fewer states in a search over (node, resources) | Irnich, Desaulniers 2005 (S); Feillet et al. 2004 (S), links above | `laterPlaces` has it already (subset of used Ways). The gain left is the order: open states with the fewest used Ways first, so that a dominating state comes before the states it removes |
| Upper bound with early exit (branch and bound idea) | Stop when the result reaches a cheap bound | No source checked. The bound here is plain reachability | Fits `laterPlaces`: see suggestion 1 |
| Memo table | A pure function is computed one time for each input | No source checked | Fits `laterPlaces`, Transfer lookups, `itineraryOf` |
| A* with a stronger lower bound | Fewer nodes, same cheapest cost, when the bound never overestimates | Hart, Nilsson, Raphael 1968 (S). networkx `astar_path` says the same in code: "If the heuristic is inadmissible ... the result may not be a shortest path", [source](https://github.com/networkx/networkx/blob/main/networkx/algorithms/shortest_paths/astar.py) (O) | Fits the Must-see and Fix searches: see suggestions 5 and 6 |
| All-pairs shortest paths (Floyd-Warshall) | The distance between each pair of Hubs, one time for each Region | Warshall 1962 (S) for the closure; Floyd's shortest-path form (M) | Needed for the bound of suggestion 5. 13 Hubs: 2,197 steps |
| Dynamic programming over subsets | Cheapest tour through a set of required nodes in O(n^2 x 2^n) | Held, Karp 1962, [doi](https://doi.org/10.1137/0110015) (S) | A tighter bound for several Must-sees. Not needed: see section 5 |
| Binary heap | Insert and take in O(log n) | CPython `heapq`: "Heaps are arrays for which a[k] <= a[2*k+1] and a[k] <= a[2*k+2]", [source](https://github.com/python/cpython/blob/main/Lib/heapq.py) (O). Its documentation notes that a heap does not keep the order of equal entries and adds "an entry count" as tie-breaker, [doc](https://github.com/python/cpython/blob/main/Doc/library/heapq.rst) (O) | No gain at these queue sizes: see section 5 |
| IDA* | A* in linear memory by repeated depth-first passes | Korf 1985, Artificial Intelligence 27, 97-109, [report version](https://academiccommons.columbia.edu/doi/10.7916/D8HQ46X1) (S) | No: see section 5 |
| k shortest paths | The k best paths | Yen 1971: loopless paths, "O(KN^3) operations", cited in networkx `shortest_simple_paths`, [source](https://github.com/networkx/networkx/blob/main/networkx/algorithms/simple_paths.py) (O for the citation, paper not opened). Eppstein 1998: O(m + n log n + k), paths may have cycles, [doi](https://doi.org/10.1137/S0097539795290477) (S) | No: see section 5 |
| Strong components, transitive closure, bit-set rows | Static reachability in one lookup | Tarjan 1972 (S), Warshall 1962 (S) | `reach` is kept already. The costly question depends on the used Ways, so a static closure does not answer it |
| Orienteering and prize-collecting methods | Best Score in a budget | Golden et al. 1987 (S), Vansteenwegen et al. 2011 (S) | Only for the best-routes tool. Not for the page |

## 4. Suggested improvements, ranked by gain against effort

All numbers are from a scratch prototype on the engine copy, with switches for each change. "Same" means the JSON of `view` or `fixes` was equal to the present engine for each sampled trip. The engine's own test suite (toy Region) passed with all switches on, 101 of 102 tests; the one failure is the "no platform API" test, which the prototype switch itself trips. The app tests on the real Regions were not run.

### Same results, faster

| # | Change | Replaces | Technique and source | Measured gain | Effort | Risk for the rules |
|---|---|---|---|---|---|---|
| 1 | `laterPlaces`: open states with the fewest used Ways first; stop when the Places found equal an upper bound; keep each result in a table keyed by exit Gate, Hub, Stays or not, used Ways and Removed Places | `state.ts:176-209` | Dominance order (Irnich, Desaulniers, S), bound with early exit, memo table. The bound is two plain reach passes: the Places of each unused Way whose start the route can reach and whose end can reach the exit Gate | `view` Xinjiang: no Must-see 0.55 s to 0.06 s; Tianchi 7.3 s to 0.11 s; Kanas 236 s to 2.2 s; second Kanas state of audit 2: 157 s to 1.7 s; third: no result after 900 s to 38 s. `laterPlaces` alone: 12 times faster over 4,168 Xinjiang states. The `view` times were taken with change 4 on, which adds under 20% | Small: under 100 lines | Low. Equal Place sets in 10,555 states of the four Regions. Same `view` in 1,654 samples. The result can differ only where the present walk hits its cap; in the 405 sampled states where it did, the sets were equal. Keep a cap as a guard: the new walk opened at most 1,545 states |
| 2 | Before each Fix search with a target, ask `laterPlaces` if the route can still reach the Place. If not, skip the search | `fixes.ts:42-62`, before line 55 | A sound test when the walk is not cut by its cap: `laterPlaces` follows every unused Way that `offered` can follow, so a Place it does not find cannot be reached | `fixes` case of audit 2, finding 2: 139 s to 0.26 s. 13 of 15 searches skipped; the other 2 take 313 nodes | Very small, after 1 | Low. Same Fixes for 450 finished trips (toy, Hexi, Middle Kingdom). On Xinjiang the present engine is too slow to compare; the prototype gives 1 Fix, as audit 2 reports |
| 3 | In `keepMustSees`, ask only for the Must-sees and stop the walk when all of them are found | `state.ts:224-244` | Early exit on the wanted Places, same walk as 1 | On top of 1: Kanas 2.5 s to 1.0 s; second state 1.7 s to 0.67 s; third 38 s to 16 s | Small | Low. Same `view` in 1,734 samples with a Must-see (toy, Hexi, Middle Kingdom) |
| 4 | Memo tables for pure lookups: the Transfer between two Places, the Itinerary of a Trip object, the Night stop set, Stays by Hub, `decision` by Hub | `transfers.ts:9-17`, `52-64`; `itinerary.ts:220`, `252-255`; `state.ts:50`, `125`, `194`; `tree.ts:27-29` | Memo table and index | Fix search: 1.03 ms to 0.46 ms for each node. Transfer scans in one `view`: 4,288 to 281. Under 20% on a `view` with a Must-see | Small | Low. A table keyed by the Trip object needs Trips that never change after creation. The code copies them everywhere today |

An adjacency list for `canReach` alone gave 9%. It is not worth a change by itself; it comes free with 1.

### May change what the Visitor sees

| # | Change | Replaces | Technique and source | Measured gain | Effort | Risk for the rules |
|---|---|---|---|---|---|---|
| 5 | A* heuristic with the Must-sees left: the larger of `halfDaysToExit` and, for each Must-see the route can still reach, the Half days from the Hub to the nearest Stay or Way that holds it and from there to the exit Gate | `options.ts:61-92`, `116` | Admissible lower bound for A* (Hart, Nilsson, Raphael, S); all-pairs distances between Hubs | Nodes: 2,064 to 629 and 30,066 to 7,568. Third Kanas state: 16 s to 10 s | Medium: about 50 lines | Medium. It changed the Days shown in 45 of 523 Hexi samples (one Option: 9 Days in place of 7). Cause: audit 2, finding 3. `laterPlaces` says the Must-see is reachable, `wayKeys` later hides the Way, the present search then finishes without the Must-see. Do this only after finding 3 is fixed. Equal-cost trips can also come out in another order |
| 6 | The same bound with the target of a Fix search | `options.ts:116`, used by `fixes.ts:55` | As 5 | After 2: 313 nodes to 68, 0.26 s to 0.09 s | Small, after 5 | Low to medium. Same Fixes in 450 trips. Another route of equal Days is possible |
| 7 | One function decides which Ways a state offers, and `laterPlaces` follows only those (audit 2, finding 3). Then `completeTrip` can take the Must-sees as a goal test and drop `keepMustSees` from its nodes | `state.ts:116-152`, `176-209`, `224-244`; `options.ts:151` | A rule decision, not an algorithm | Not measured. It removes the `laterPlaces` calls from the search. They are about 60% of the time left in the slowest sample (profile with 1, 4 and 5 on) | Medium | High: it is a rule change and needs the owner's decision |
| 8 | Caps: where `laterPlaces` or `completeTrip` hits its cap today, a faster search returns a full answer | `state.ts:170`, `options.ts:49` | None | A Place list that is complete; a "shortest trip" where none is shown now | None, it follows from 1 and 2 | Low, and for the better, but a golden value taken at a cap would change |

### Later, or not at all

- **State carried along the search in place of replay** (`options.ts:112-166`, `state.ts:22`, `itinerary.ts:220`). With changes 1, 4 and 5 on, replay is about 15% of the slowest `view` sample. The Day count has a look-ahead across the end of a Stay or Way (`itinerary.ts:136-150`), so a correct step-by-step Itinerary is not a small change. Change 4 gets most of this gain with a table.
- **Best-routes tool** (`best.ts:41-62`). It calls `offered` at each node, so it gains from 1 to 4 with no change. A Score bound (the Ratings of `laterPlaces`) would make it a branch and bound search. Not measured; do it only if the tool is too slow.
- **If the page is still slow** after 1 to 5 (the worst sample is 10 s): the engine is pure, so the app can compute `shortestTrip` in a Worker after it shows the Options. That is an app change, not a rule change.

## 5. Rejected, and why

- **Binary heap for the A* queue.** Measured: the queue held at most 562 entries in a `view` and 14,080 in a Fix search, in any run. At 500 entries the sorted array is faster than a heap (0.25 against 0.32 microseconds for each take and insert). At 10,000 it loses 0.5 microsecond, against 460 or more for the rest of a node. A heap also needs an entry count to keep the order of equal costs, or the Fix routes can change.
- **IDA\*.** It saves memory. Memory is not the problem, and it opens nodes again.
- **Bidirectional search.** The cost of a Stay or Way depends on the Places seen and on the hours of the last Day. A search from the exit Gate backward does not know them.
- **Dijkstra in place of A\*.** It is A* with no heuristic: more nodes, same result.
- **Label-setting with dominance for `completeTrip`.** Dominance needs "fewer used Ways and more Places seen is never worse". `wayKeys` offers fewer Ways to a trip that has seen more, so that is not true with the present rules.
- **Subset dynamic programming for several Must-sees.** A Visitor has few Must-sees and a Region has 6 to 12 Famous sights. The simple bound of change 5 is enough.
- **k shortest paths for Fixes.** A Fix is "another answer to one Decision, later answers kept", not "the k best routes". Yen's paths visit no node two times, but a trip may come back to a Hub.
- **A plain reach test in place of `laterPlaces`.** It is the upper bound of change 1. It names Places the route cannot reach in 1,958 of 4,168 sampled Xinjiang states, so it is not a replacement.
- **Static closure, strong components, bit-set rows.** `reach` is kept already. The costly question depends on the used Ways.
- **Beam search.** Not exact: the Days shown could be wrong.
- **An orienteering solver in the engine.** The page never asks for the best Score in a budget. Only the best-routes tool does.

## 6. What is not verified

- **Sources.** The session network allowed GitHub only. Opened and read: the CPython `heapq` source and documentation, and three networkx source files. Not opened: every paper in sections 2 and 3. For those marked S, web search records confirm the title, venue, year and the result as other works state it; the exact theorems were not read. Those marked M are from memory. No Boost Graph Library page, publisher page or author copy could be opened.
- **The NP-hardness of the `laterPlaces` question** is my own short reduction from the two disjoint paths problem. I did not find it stated in a source.
- **"Same results"** rests on samples, not on a proof: 10,555 states for `laterPlaces`, 3,388 `view` samples, 450 `fixes` samples, and the engine test suite on the toy Region. The app tests with golden values on Xinjiang, Hexi and Middle Kingdom were not run. With a Must-see on Xinjiang the present engine is too slow to compare, except for one state (Tianchi: same `view`).
- **The prototype is not reviewed code.** It was written to measure, in a scratch folder.
- **Times** are from one cloud machine, one run or a few runs each. A phone is slower.
- **The A\* heuristic is not strictly a lower bound.** `halfDaysToExit` counts Transfers at 5.25 hours for a Half day, while the cost so far is rounded up to whole Half days. Example from the code: 0.6 hours into a Day already counts 1 Half day; 3 more hours of Transfers add 0.57 to the estimate and 0 to the true total. I did not find a wrong result from this, and audit 2 found the true shortest trip in 726 states of toy and Hexi.
- **Half days along a route.** The search comment says they only grow (`options.ts:110`). Reading `dayLine`, a Stay that ends with the Hub visit, followed by a Way that makes the Day a long Day, could count fewer Half days. In 21,512 sampled steps on the four Regions the count never went down.
- **Not measured:** change 7, the best-routes tool, state carried along the search, and any browser.
