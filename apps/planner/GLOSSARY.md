# Planner glossary

A public tool where a Visitor builds a trip through one Region: they rate Places, answer Decisions and end with an Itinerary. The planner has its own words. Other apps, such as Zhongguo, map their words to these when they feed the planner.

The rules of the planner (Region, Place, Decision, Option, Way, Stay, Day and the rest) are in [packages/planner-engine/GLOSSARY.md](../../packages/planner-engine/GLOSSARY.md). This file holds the words of the app: the people, the Configuration step and the texts.

## People

**Visitor**:
Anyone with the link. No account. Their Saved trip stays in their browser.
_Avoid_: User, traveller

**Owner**:
Nico, who writes and edits a Region's texts and photos in the admin panel. Same word and same login as in the other apps.

## Choosing

**Configuration**:
The step before a Region's Tree: first time in the country, Interests, Trip length and an optional start date, asked once for all Regions, then the Famous sights of the chosen Region. Every question can be skipped, and the Visitor can change the answers at any time.
_Avoid_: Intake, onboarding, settings

## Texts

**Key**:
The machine name of what a text is about, for example a Hub's Stay or a Way. The generator makes Keys and no text. A Key is built from Place ids, so it stays the same when the generator runs again or the Route guides change order: a Way Key lists its Places (`way.urumqi.yining.sayram`, or `direct`), a Stay Key names its last Day trip (`stay.urumqi.tianchi`, or `hub` for the Hub alone).

**Local language**:
The one language a Region adds to English, for example Chinese for Xinjiang. Every text has an English field and a local field.

**Draft**:
A text that has not been written yet: the planner shows its English default, and the local field is empty. A text is written when both languages are written.
_Avoid_: Placeholder
