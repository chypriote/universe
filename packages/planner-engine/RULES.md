# Planner engine rules

The rules the engine plays, in one table per topic. Words are defined in [GLOSSARY.md](GLOSSARY.md); who owns what is in [architecture](../../apps/planner/docs/architecture.md). Hours and limits are constants in `src/time.ts` and `src/score.ts`. When a rule changes, change its row in the same PR.

## Rating

| Rule | Where |
|---|---|
| A Visitor's own Rating (1 to 4, whole number) always wins. | `rating.ts`, `config.ts` `rate` |
| Without one, the Suggested rating is the Place's own value if set. | `rating.ts` `baseRating` |
| Otherwise it is 1 + 3 × (Route guides that list the Place ÷ the most guides of a Place that is not a City), rounded. | `rating.ts` `baseRating` |
| A City has no Suggested rating unless one is set. | `rating.ts` `baseRating` |
| On a first time, a Famous sight gets +1. A Place of a picked Interest gets +1. The total is 4 at most. | `rating.ts` `ratingOf` |

## Configuration

| Rule | Where |
|---|---|
| A start date must be a real date (YYYY-MM-DD). | `config.ts` `configure` |
| Trip length: the fewest Days cannot be less than 0, nor more than the most Days. | `config.ts` `configure` |
| Only a Famous sight of the Region can be Must-see, Open or Excluded. | `config.ts` `configure` |
| Changing the Configuration keeps Ratings, answers and Removed Places. | `config.ts` `configure` |
| A Removed Place leaves the count of Days, and `putBack` returns it. It is not refused: another route can offer it again. | `config.ts` `remove`, `putBack` |
| Trip length is a target: no Option is hidden for it, and the Itinerary shows its Days against the range. | `walk.ts` `view` |
| A Place of a picked Interest is raised in value; no Place is hidden for an Interest. | `rating.ts` `ratingOf` |

## Choosing: what a Decision offers

| Decision | Rule | Where |
|---|---|---|
| Gates | Offers each pair (arrival, exit) where the exit Gate can be reached from the arrival Gate through the Ways. | `state.ts` `exitGates` |
| Stay | Offers the Stays of the Hub. Coming back to a Hub gives its Stays again (see the rows below). | `state.ts` `openStays` |
| Stay | Leaves out a longer Stay that adds no Place beyond a shorter one (its other Places seen or Removed). | `state.ts` `stayKeys` |
| Stay | Back at a Hub already stayed in: offers the Stays with a Place not seen yet, and the shortest Stay with nothing new, to go on. With no new Place at all, the question is skipped. | `state.ts` `stayKeys` |
| Stay | A round trip may leave its Gate at once and do the Gate's Stay at the end: at the start Hub, which is also the exit Gate, Stays and Ways are both offered. | `state.ts` `choices` |
| Way | Offers the Ways out of the Hub that are not used yet and from whose end the exit Gate can still be reached with the Ways left. A Way is used once. | `state.ts` `wayKeys` |
| Way | A Way adds something at once when it has a new Place, or ends at a new Hub, or ends at a Hub that has a Stay with a new Place. Away from the exit Gate, a Way is worth offering when it adds something at once or is direct (no Places). | `state.ts` `addsNow`, `wayKeys` |
| Way | At the exit Gate, the Visitor does not leave again for Places on a later Way or for a longer Stay: a Way is offered only when it adds something at once, and a direct Way gets no exception. A Hub already stayed in counts only for a Stay with a Must-see not seen yet. A Day trip from the exit Gate is a Stay there, and stays offered. | `state.ts` `addsNow`, `wayKeys` |
| Way | Away from the exit Gate, the Way on the shortest chain to the exit Gate is always offered, even with nothing new on it. | `state.ts` `wayKeys` |
| Way | "Finish" is offered only at the exit Gate. | `state.ts` `choices` |
| Any | A Place is new when the Itinerary did not visit it and the Visitor did not remove it. This holds for a Hub too. Stays and Ways use this one test. | `state.ts` `seenPlaces` |
| Any | Coming back to a Hub gives its Stays again. | `state.ts` `openStays` |
| Gates | A Region with one Gate skips the choice and uses it for both arrival and exit. The Visitor cannot go back to it. | `walk.ts` `answerOnlyGate`, `view` |
| Gates | The exit Gate limits the Ways to those that can still reach it. | `state.ts` `toExit` |
| Any | Answers a Saved trip or Route guide may give also include the Stays not asked at a Hub already stayed in, so every Route guide stays a full path. | `state.ts` `accepted` |

## Must-see

| Rule | Where |
|---|---|
| While planning, no Option gives up a Must-see the route can still reach, and "Finish" waits until none is left. | `state.ts` `keepMustSees` |
| If every Option would lose one, all Options stay offered. | `state.ts` `keepMustSees` |
| The Gates step keeps every Gate pair. It says for each pair which Must-sees no route between the two Gates reaches, and the page warns for the pair the Visitor picks. | `walk.ts` `view` (`losesMustSee`) |
| A Must-see the Visitor removed does not count as left: no Option shows it as lost, and no Fix adds it. The end warning says the Visitor removed it. | `trip.ts` `mustSeesLeft`, `walk.ts` `warnings` |
| Only a Fix at the end, or the Visitor who removes it by hand, may leave one out. The Saved trip records the kind of Fix ("remove" for a removal by hand). Putting the Place back clears the record. | `fixes.ts` `applyFix`, `config.ts` `remove`, `putBack`, `trip.ts` `skipped` |
| An Excluded Famous sight is never added by choice. When a Way cannot avoid it, or the Visitor excludes it after choosing an Option that visits it, the Itinerary keeps it with a warning. | `options.ts` `completeTrip`, `walk.ts` `warnings` |

## Options shown

| Rule | Where |
|---|---|
| A Place can still be seen "later" only when a chain of Ways that the "Which way?" Decisions will offer reaches it. The misses, the Must-sees an Option loses and the Must-see rule all use this one search. | `state.ts` `laterPlaces` |
| Each Option adds Half days and Places, and shows the Places it gains (best Rating first), the Places the other Options gain and it does not (misses), the Must-sees it loses, and its change of Score. | `options.ts` `optionViews` |
| Each Option says where it goes: a Stay only to Places not seen yet and not Removed, a Way to every Place and Hub it passes. The text and the map use this. | `options.ts` `OptionView.route` |
| Each Option shows the Days of the shortest full trip after it, or nothing when no trip can finish. | `options.ts` `completeTrip` |
| The shortest trip avoids Excluded Famous sights when it can (cost 1000 each). | `options.ts` `EXCLUDED_COST` |
| With a start date, a gain on a Degraded or Closed date is flagged. | `options.ts`, `timing.ts` |

## Day model

| Rule | Where |
|---|---|
| A Day has 9.5 daytime hours (8:30 to 18:00 on a travel Day, 9:30 to 19:00 on another), of which 1.5 are kept for meals, check-ins and waits. The other 8 hold visits and Transfers: two Half days of 4 hours. | `time.ts` |
| Visits and Transfers fill the Days in route order. An item can run on into the next Day. | `itinerary.ts` `dayLine` |
| A Day lists its own hours of each Transfer: a Transfer that passes the end of a Day is cut there, and the next Day lists the rest as continued. A part under 3 minutes is not cut off. A Place is on the Day where its visit starts. | `itinerary.ts` `itineraryOf`, `DayPlan.transfers` |
| A Day that arrives at a Hub or a Night stop on a Way within 10.5 hours runs on to that arrival, ends there and counts as one full Day. A Day trip back to the Stay's Hub counts too. A Day that passes 8 hours and arrives at neither runs on into the next Day. | `time.ts` `LONG_DAY_HOURS`, `itinerary.ts` |
| The total is rounded up to a Half day once, at the end, and only when it passes a Half day by more than 0.5 hour. | `time.ts` `halfDaysOf` |
| A Hub's own visit counts at most 1 hour, because it happens while arriving and going to Places. | `time.ts` `HUB_VISIT_MAX_HOURS` |
| After the daytime, 19:00 to 22:00 holds one evening Place per Day, outside the daytime hours. | `time.ts` `EVENING_HOURS` |
| A Day trip is the hours of the way out, the visit and the way back. A Stay does its Day trips one after another and goes back to the Hub only when that is quicker. A Place chains from the one before when a Transfer links them or both are car trips. | `itinerary.ts` `stayRoute` |
| A Stay has at least one night. Its nights are its Days in the Itinerary, rounded up: the evening rule counts for both. | `itinerary.ts` `stayNights` |
| During a Stay the Visitor sleeps at the Hub. On a Way, at the last Place reached. | `itinerary.ts` (`sleeps`) |
| The last Day of the Itinerary has no night: the route ends there. | `itinerary.ts` `nights` |
| A Hub on a Way is passed with no visit: only a Stay visits a Hub. The Way does not count it as a new Place. | `tree.ts` `visits`, `itinerary.ts` `wayItems` |

## Transfers

| Rule | Where |
|---|---|
| A Transfer goes one way: the way back can take a different time. The quickest row between two Places is used. The way back uses the same rows unless rows of its own exist. | `transfers.ts` `bestTransfer` |
| With no row, a car Transfer is estimated from the straight-line distance at the Region's usual speed (the median of its own car Transfers). | `transfers.ts` `transferOrEstimate` |

## Score

| Rule | Where |
|---|---|
| Score = the Ratings of the Places visited, minus the Long travel cost. An Excluded Famous sight counts 0. Timing never changes it. | `score.ts` `scoreOf` |
| A Day with more than a Half day of Transfers costs 3 (some Transfer is not by plane) or 2 (all by plane), minus 1 for each Place visited that Day. A Transfer that passes the end of a Day counts on each Day with the hours of that Day. | `score.ts` `longTravelCost` |
| No cost when a Place visited that Day is rated 4, or two are rated 3. | `score.ts` `longTravelCost` |

## Timing

| Rule | Where |
|---|---|
| On a date, Closed wins over Degraded, and Degraded over Best. | `timing.ts` `statusOn` |
| A Closed Place is shown as impossible. A Place is flagged only when none of its visits is in its Best time or on a normal date. A Half day takes the date of its Day. | `timing.ts` `flagsOf` |
| Without a start date, the Best period ranks start dates by no Closed Place first, then the fewest Degraded, then the most Places at their Best time. | `timing.ts` `bestPeriod` |
| The Best period ignores weekday rules and looks at the leap year 2028. | `timing.ts` |

## Fixes

| Rule | Where |
|---|---|
| Fixes are offered only when the Itinerary is finished. | `fixes.ts` `fixes` |
| A Fix is one of: add a missed rated Place, take another route without a Removed Place, or make a Stay shorter or longer (or remove one Place) to fit the Trip length. | `fixes.ts` |
| An "add" Fix is offered for a missed Must-see, and for a missed Place the Visitor rated 3 or 4 themselves. A Suggested rating gives no Fix. The map of the app marks a missed Place from a Rating of 3, own or Suggested, so it can show a missed Place that has no Fix. | `fixes.ts` `fixes`; `apps/planner/app/lib/route.ts` `MISSED_FROM` |
| Each Fix shows the Days it adds or frees, what it gains and loses, and the route before and after. | `fixes.ts` `Fix` |
| A route without a Removed Place names the Removed Places it avoids. | `fixes.ts` `Fix.avoids` |
| Applying a Fix keeps Ratings and Configuration. | `fixes.ts` `applyFix` |

## Saved trip

| Rule | Where |
|---|---|
| The Saved trip is the engine's only state. The same Region and Saved trip always give the same result. | `trip.ts` |
| The file carries a format version. A file with a newer format is refused. Export is offered only once the trip is finished. It leaves out answers waiting to be replayed. | `trip.ts` `serialize`, `walk.ts` `parseTrip` |
| A Saved trip is read the same way from a file and from browser storage. Ratings, Removed Places and Famous sights of a Place the Region no longer has are dropped. | `walk.ts` `restore` |
| The answers are not kept compatible: a Stay Key or a Way Key can change when the Route guides change. Reading replays them in order and stops at the first one that no longer fits; the rest wait. Ratings, Removed Places and Configuration stay. | `walk.ts` `restore` |
| An answer fits when it starts at the Hub where the route is and the exit Gate can still be reached, also when the Decision no longer offers it (a Removed Place can take a Way out of the offer). | `state.ts` `follows` |
| Going back keeps the later answers waiting. Replay matches them by Stay and Way: each Decision takes the first waiting answer that fits it and drops the ones before it. | `walk.ts` `goBack`, `replay` |

## Tree (built by the generator)

The generator in [packages/planner-generator](../planner-generator/README.md) builds the Tree from the research files. The engine does not play these rules; they decide which Decisions exist.

| Rule | Where |
|---|---|
| A Route guide sleeps at the last Place of a Day when its next Day starts there. Otherwise it sleeps in the last City of the Day, and a Place after that City is a Day trip. A Day with no City is a Day trip from the City of the night before when the next Day with a City comes back to it; otherwise the guide sleeps at the Day's last Place. The generator and the Night stops of the engine use this one rule. | `guides.ts` `guideNights` |
| A Hub is the start or end of a Route guide, a City where a Route guide sleeps two nights in a row, a City where Route guides split or join, a Capital or a Gate. | `generate.ts` `findHubs` |
| A Gate is set by hand on the Place; it is never found automatically. | research `places.json` |
| A Way goes from one Hub to the next Hub on a Route guide, or back to the same Hub. It carries the Places on the way and each Day trip as a detour. | `generate.ts` `buildTree`, `wayPlaces` |
| A Route guide that starts or ends away from a Gate gets a direct Way from the nearest Gate to its start, and one from its end back to that Gate. | `generate.ts` `buildTree` |
| A Way that stops early: for each Way with Places, a Way with its first Places only, then straight to the end Hub. It is added when a Transfer, or an estimate, links the last Place to the end Hub. | `generate.ts` `buildTree` |
| A direct Way is added between two Capitals when a Transfer links them. | `generate.ts` `buildTree` |
| A leg of the Tree with no Transfer row may take at most 8 h by the car estimate. For a longer one, the generator command stops with a message and writes no Region: the leg needs a Transfer row. | `cli.ts` |
| "Which way?" always offers every Way a Route guide takes, even above 4 Options, so each Route guide stays a full path. Other Ways fill a Hub up to 4: first one Way to each Hub that has no Way yet, then more Ways to the same Hub. A Way that dead-ends is dropped. | `generate.ts` `buildTree` |
| A Stay adds Day trips nearest first (round-trip hours, then rating). Stays with the same night count collapse into one. | `generate.ts` `buildStays` |
| A Day trip is one Day: the way out, the visit and the way back take at most a long Day (10.5 h). The generator stops with a message for a longer one. | `generate.ts` `buildStays` |
| "How long?" never offers more than 4 Stays: the shortest, the longest, and the others most used by Route guides. | `generate.ts` `buildStays` |
| A Stay Key names its last Day trip (`hub` for the Hub alone); a Way Key lists its Places (or `direct`). | `generate.ts` `wayKey`, `buildStays` |
