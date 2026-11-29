# Planner glossary

A public tool where a Visitor builds a trip through one Region: they rate Places, answer Decisions and end with an Itinerary. The planner has its own words. Other apps, such as Zhongguo, map their words to these when they feed the planner.

## People

**Visitor**:
Anyone with the link. No account. Their Saved trip stays in their browser.
_Avoid_: User, traveller

**Owner**:
Nico, who writes and edits a Region's texts and photos in the admin panel. Same word and same login as in the other apps.

## Regions and Places

**Region**:
One area with its own Places, Transfers and Tree, for example Xinjiang. It does not follow administrative borders and is not a Zhongguo Province.
_Avoid_: Province, destination

**Place**:
Anything a Visitor can rate and visit: a lake, a market, a road, a city. It has a Duration, one or more Interests and zero or more Themes. It is not a Zhongguo Activity, because it can cover several cities.
_Avoid_: Sight, attraction, activity

**City**:
A Place where the route can stop for the night. It can be rated. Without a Rating it adds nothing to the Score, and the route can still stop there. Same meaning as a Zhongguo City; the planner keeps its own data.
_Avoid_: Town

**Capital**:
A City that is the capital of a province or a country, such as Lanzhou or Beijing. It is a fact on the Place, filled in with its name. Every Capital is a Hub. A municipality such as Chongqing counts as a Capital.

**Area**:
An optional part of a Region, for example South or Ili Valley in Xinjiang. A Place can belong to one Area. The map and the Tree use it.
_Avoid_: Sub-region, zone

**Extra**:
A free note on a Region, Area or Place, made of a label and a text, such as "Language spoken: Uyghur". The Visitor reads it; the planner never uses it to decide anything.
_Avoid_: Fact, attribute, field

**Duration**:
How many hours a visit to a Place takes. The Visitor never sees it; it sets how long an Option is.

**Interest**:
The group a Place belongs to: Nature, History, Modern city or Show. A Place has one or more. A Visitor says which Interests they like; this raises the value of those Places and never hides any.
_Avoid_: Kind, category

**Theme**:
A finer tag that belongs to one Interest, for example lake and desert (Nature) or shopping and nightlife (Modern city). It marks Places as similar, so a Visitor can see "similar later" and "last chance".
_Avoid_: Tag, type

**Famous sight**:
A Place the Owner marks as well known in its country, such as the Great Wall. The Configuration asks about each one.
_Avoid_: Highlight, landmark

## Choosing

**Configuration**:
The step before a Region's Tree: first time in the country, Interests, Trip length and an optional start date, asked once for all Regions, then the Famous sights of the chosen Region. Every question can be skipped, and the Visitor can change the answers at any time.
_Avoid_: Intake, onboarding, settings

**Trip length**:
The fewest and most Days the Visitor wants. It is a target: no Option is hidden, and the Itinerary shows its Days against the range.

**Must-see**:
A Famous sight the Visitor answered "yes" to. Every Itinerary includes it: while planning, no Option gives it up while the route can still reach it, and "Finish" waits for it. Only a Fix at the end may leave it out, and the Saved trip records which kind of Fix did.

**Open**:
A Famous sight the Visitor did not decide on (the default). The Decisions settle it.

**Excluded**:
A Famous sight the Visitor does not want. The planner never adds it by choice. When a Way cannot avoid it, or the Visitor excludes it after choosing an Option that visits it, the Itinerary keeps it with a warning. It is not a Removed Place.

**Rating**:
The Visitor's own value of a Place, from 1 to 4. The levels match the Zhongguo Activity rating (Do not miss = 4, Avoid = 1); the display differs.

**Suggested rating**:
The Rating a Place has until the Visitor rates it. It comes from the Owner's research or from a feeding app; without one, from the share of Route guides that list the Place, against the Place that is not a City with the most guides. The Configuration raises it by 1 for Famous sights when it is the Visitor's first time, and by 1 for Places of a picked Interest (4 at most). The Visitor's Rating always wins.

**Decision**:
One question in the route, for example the arrival city. Each Decision has Options.
_Avoid_: Node, step

**Option**:
One answer to a Decision. It adds Half days and Places, and shows what it gains and misses.
_Avoid_: Choice, branch

**Tree**:
All Decisions of a Region. The generator builds it from the Route guides and Places; nobody draws it by hand. The Owner sees its Hubs and Ways as a graph in the admin panel, and cannot change it there.

**Hub**:
A City where the Tree asks Decisions. The generator finds Hubs itself: the start or end of a Route guide, a City where a Route guide sleeps two nights in a row, a City where Route guides split or join, or a Capital. There is no Hub switch.
_Avoid_: Node, base

**Stay**:
The nights spent at one Hub, with the Places done from it. "How long?" offers Stays from one night up to all the Places around the Hub, adding the nearest Day trip first. Back at a Hub already stayed in, it offers the Stays with a Place not seen yet, titled by those new Places, and one Stay with nothing new, to go on (0 Days). It skips the question when no Stay has a new Place.

**Way**:
The route from one Hub to the next Hub, or back to the same Hub (a loop), with the Places on the way. It comes from a Route guide, or from a direct Transfer between two Capitals. "Which way?" offers the Ways out of a Hub. It always offers every Way a Route guide takes, even when that makes more than 4 Options, so that each Route guide stays a full path. Direct Ways are added only while the Hub has fewer than 4 Options. "How long?" never offers more than 4 Stays.
_Avoid_: Leg, stretch

**Gate**:
A Hub where a Visitor can arrive or leave the Region, such as an international airport. A Gate is a fact on the Place, set by hand in the Region's research files, and every Gate is a Hub. The Visitor picks an arrival Gate and an exit Gate; the exit Gate limits the Ways to those that can still reach it. A Region with one Gate skips the choice and uses it for both.
_Avoid_: Airport, entry

**Saved trip**:
Everything a Visitor keeps: Configuration, Ratings, chosen Options and Removed Places. It can be exported and imported as a file (export only once the trip is finished, as it is then), which carries a format version so that an older file still loads.
_Avoid_: Picks, profile

## The route

**Itinerary**:
The Days a Visitor ends with, built from their chosen Options. Zhongguo shows its own ready-made Trip plans as suggested itineraries; the idea is the same, but a Visitor builds this one.
_Avoid_: Plan, route

**Day**:
One day of an Itinerary, with its Places. A Day is two Half days.

**Half day**:
The unit of length the Visitor sees: 4 hours. A Day has 9.5 daytime hours (8:30 to 18:00 on a travel Day, 9:30 to 19:00 on another); 1.5 of them are kept for meals, check-ins and waits, and the other 8 are two Half days. The hours of visits and Transfers fill the Days in route order, and the total is rounded up to a Half day only at the end, and only when it passes a Half day by more than 0.5 hour. A Day that arrives within 10.5 hours at a Hub, or at a Night stop on a Way, runs on to that arrival, ends there and counts as one full Day; a Day trip back to the Stay's Hub counts too. A Day that passes 8 hours and arrives at neither runs on into the next Day. A Stay does its Day trips one after another and goes back to the Hub only when that is quicker (by car, or when a Transfer links the two Places). A Hub's own visit counts at most 1 hour, because it happens while arriving and going to Places. After the daytime, 19:00 to 22:00 holds one evening Place (a show, a sunset), outside the daytime hours. An Itinerary shows its length in Days, with ".5" for a Half day.
_Avoid_: Block, slot

**Night stop**:
A Place where a Route guide Day ends, so a Visitor can sleep there. A long Day on a Way may end at a Night stop, as at a Hub. The engine reads Night stops from the Route guides; there is no Night stop switch.
_Avoid_: Overnight, stopover

**Day trip**:
A visit to one or more Places reached from a City and back to it the same day. Its length is the hours of the way out, the visit and the way back.
_Avoid_: Excursion

**Transfer**:
Moving from one Place to another by car, train or plane, with a travel time. It goes one way: the way back can take a different time.
_Avoid_: Leg, hop, journey

**Removed Place**:
A Place the Visitor took out of the current Itinerary, for example to make the route leaner. Its visit leaves the count of Days. It is not refused: they can put it back, and another route can offer it again.
_Avoid_: Skipped, excluded

**Fix**:
A change the planner suggests for an Itinerary: add a missed Place, take another route without a Place, or make a Stay shorter or longer. The Visitor sees what it gains, what it loses and the route before and after, then uses it or not.
_Avoid_: Suggestion, tip

**Score**:
One number that compares Itineraries: the Ratings of the Places visited, minus the Long travel cost. An Excluded Famous sight counts 0. Timing never changes it.

**Long travel cost**:
Points lost for a Day with more than a Half day of Transfers and little to see on it: 3 by road or 2 by plane, minus 1 for each Place visited that Day, Cities too. A Place the Day only arrives at does not count. Nothing is lost when one Place visited that Day is rated 4, or two are rated 3.

## Timing

**Best time**:
Dates or weekdays when a Place is at its best, such as Kashgar in May or the Sunday market. It is not a Zhongguo Season, which is the good months of a Province.

**Degraded**:
Dates when a visit is poor but possible, such as 45 degrees in Kashgar or bare flower fields in winter. All other dates are normal and show nothing.

**Closed**:
Dates when a visit is not possible, such as the Duku Highway before June. The Itinerary shows it as impossible.

**Best period**:
The start dates when a Visitor with no start date gets the best Itinerary: no Closed Place first, then the fewest Degraded Places, then the most Places at their Best time. It is shown at the end of the Tree, never to a Visitor who set a start date.

## Research

**Source**:
Where a Place or Route guide came from, with its credit.

**Route guide**:
A recommended trip from one Source, listing Places and Cities in order. The Owner's research uses it to build a Region's Tree. It is not a Zhongguo Guide.
_Avoid_: Guide, recommendation

## Texts

**Key**:
The machine name of what a text is about, for example a Hub's Stay or a Way. The generator makes Keys and no text. A Key is built from Place ids, so it stays the same when the generator runs again or the Route guides change order: a Way Key lists its Places (`way.urumqi.yining.sayram`, or `direct`), a Stay Key names its last Day trip (`stay.urumqi.tianchi`, or `hub` for the Hub alone).

**Local language**:
The one language a Region adds to English, for example Chinese for Xinjiang. Every text has an English field and a local field.

**Draft**:
A text that has not been written yet: the planner shows its English default, and the local field is empty. A text is written when both languages are written.
_Avoid_: Placeholder
