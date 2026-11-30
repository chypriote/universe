# Planner engine glossary

The words of the planner's rules (the rules themselves are in [RULES.md](RULES.md)), as `packages/planner-engine` uses them: Regions, Places, Decisions, Options, the route, timing and research. The words of the app around it (Visitor, Owner, Configuration, texts) are in [apps/planner/GLOSSARY.md](../../apps/planner/GLOSSARY.md).

## Regions and Places

**Region**:
One area with its own Places, Transfers and Tree, for example Xinjiang. It does not follow administrative borders and is not a Zhongguo Province.
_Avoid_: Province, destination

**Place**:
Anything a Visitor can rate and visit: a lake, a market, a road, a city. It has a Duration, one or more Interests and zero or more Themes. It is not a Zhongguo Activity, because it can cover several cities.
_Avoid_: Sight, attraction, activity

**City**:
A Place where the route can stop for the night. It can be rated, or have no Rating. Same meaning as a Zhongguo City; the planner keeps its own data.
_Avoid_: Town

**Capital**:
A City that is the capital of a province or a country, such as Lanzhou or Beijing. It is a fact on the Place, filled in with its name. A municipality such as Chongqing counts as a Capital.

**Area**:
An optional part of a Region, for example South or Ili Valley in Xinjiang. A Place can belong to one Area. The map and the Tree use it.
_Avoid_: Sub-region, zone

**Extra**:
A free note on a Region, Area or Place, made of a label and a text, such as "Language spoken: Uyghur". The Visitor reads it; the planner never uses it to decide anything.
_Avoid_: Fact, attribute, field

**Duration**:
How many hours a visit to a Place takes. The Visitor never sees it.

**Interest**:
The group a Place belongs to: Nature, History, Modern city or Show. A Place has one or more. A Visitor says which Interests they like.
_Avoid_: Kind, category

**Theme**:
A finer tag that belongs to one Interest, for example lake and desert (Nature) or shopping and nightlife (Modern city). It marks Places as similar, so a Visitor can see "similar later" and "last chance".
_Avoid_: Tag, type

**Famous sight**:
A Place the Owner marks as well known in its country, such as the Great Wall. The Configuration asks about each one.
_Avoid_: Highlight, landmark

## Choosing

**Trip length**:
The fewest and most Days the Visitor wants. It is a target, not a limit.

**Must-see**:
A Famous sight the Visitor answered "yes" to. Every Itinerary includes it, with one exception (see [Must-see](RULES.md#must-see)).

**Open**:
A Famous sight the Visitor did not decide on (the default). The Decisions settle it.

**Excluded**:
A Famous sight the Visitor does not want. The planner never adds it by choice (see [Must-see](RULES.md#must-see)). It is not a Removed Place.

**Rating**:
The Visitor's own value of a Place, from 1 to 4. The levels match the Zhongguo Activity rating (Do not miss = 4, Avoid = 1); the display differs.

**Suggested rating**:
The Rating a Place has until the Visitor rates it. How it is worked out is in [Rating](RULES.md#rating).

**Decision**:
One question in the route, for example the arrival city. Each Decision has Options.
_Avoid_: Node, step

**Option**:
One answer to a Decision. It adds Half days and Places.
_Avoid_: Choice, branch

**Tree**:
All Decisions of a Region. The generator builds it from the Route guides and Places; nobody draws it by hand.

**Hub**:
A City where the Tree asks Decisions. The generator finds Hubs itself (see [Tree](RULES.md#tree-built-by-the-generator)); there is no Hub switch.
_Avoid_: Node, base

**Stay**:
The nights spent at one Hub, with the Places done from it. "How long?" asks for one.

**Way**:
The route from one Hub to the next Hub, or back to the same Hub (a loop), with the Places on the way. It comes from a Route guide, or from a direct Transfer. "Which way?" asks for one.
_Avoid_: Leg, stretch

**Gate**:
A Hub where a Visitor can arrive or leave the Region, such as an international airport. A Gate is a fact on the Place, set by hand in the Region's research files. The Visitor picks an arrival Gate and an exit Gate.
_Avoid_: Airport, entry

**Saved trip**:
Everything a Visitor keeps: Configuration, Ratings, chosen Options and Removed Places. It can be exported and imported as a file.
_Avoid_: Picks, profile

## The route

**Itinerary**:
The Days a Visitor ends with, built from their chosen Options. Zhongguo shows its own ready-made Trip plans as suggested itineraries; the idea is the same, but a Visitor builds this one.
_Avoid_: Plan, route

**Day**:
One day of an Itinerary, with its Places. A Day is two Half days.

**Half day**:
The unit of length the Visitor sees: 4 hours, two to a Day. An Itinerary shows its length in Days, with ".5" for a Half day. How hours become Days is in [Day model](RULES.md#day-model).
_Avoid_: Block, slot

**Night stop**:
A Place where a Route guide sleeps, so a Visitor can sleep there. The engine reads Night stops from the Route guides; there is no Night stop switch. Which Place that is for each guide Day is in [Tree](RULES.md#tree-built-by-the-generator).
_Avoid_: Overnight, stopover

**Day trip**:
A visit to one or more Places reached from a City and back to it the same day. Its length is the hours of the way out, the visit and the way back.
_Avoid_: Excursion

**Transfer**:
Moving from one Place to another by car, train or plane, with a travel time. It goes one way: the way back can take a different time.
_Avoid_: Leg, hop, journey

**Removed Place**:
A Place the Visitor took out of the current Itinerary, for example to make the route leaner. It is not refused: they can put it back, and another route can offer it again.
_Avoid_: Skipped, excluded

**Fix**:
A change the planner suggests for a finished Itinerary. The kinds are in [Fixes](RULES.md#fixes).
_Avoid_: Suggestion, tip

**Score**:
One number that compares Itineraries. How it is worked out is in [Score](RULES.md#score).

**Long travel cost**:
Points lost from the Score for a Day of much travel and little to see.

## Timing

**Best time**:
Dates or weekdays when a Place is at its best, such as Kashgar in May or the Sunday market. It is not a Zhongguo Season, which is the good months of a Province.

**Degraded**:
Dates when a visit is poor but possible, such as 45 degrees in Kashgar or bare flower fields in winter. All other dates are normal.

**Closed**:
Dates when a visit is not possible, such as the Duku Highway before June.

**Best period**:
The start dates that suit an Itinerary best, shown to a Visitor with no start date. How they are ranked is in [Timing](RULES.md#timing).

## Research

**Source**:
Where a Place or Route guide came from, with its credit.

**Route guide**:
A recommended trip from one Source, listing Places and Cities in order. The Owner's research uses it to build a Region's Tree. It is not a Zhongguo Guide.
_Avoid_: Guide, recommendation
