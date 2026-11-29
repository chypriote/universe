import type { Itinerary } from './itinerary';
import type { Region, Text, TimingRule } from './schema';

export type Flag = {
	place: string;
	level: 'degraded' | 'closed';
	/** The Day (1-based) and date of the visit. */
	day: number;
	date: string;
	text?: Text;
};

export type BestPeriod = {
	/** Start dates (MM-DD) from `from` to `to`; `from` after `to` runs over the new year. */
	from: string;
	to: string;
	/** When every start date has a Closed Place: the Places closed on the best dates. */
	closed: string[];
};

/** Weekday rules need a year: the Best period looks at this leap year. */
export const BEST_PERIOD_YEAR = 2028;

const DAY = 86_400_000;

export function addDays(date: string, days: number): string {
	return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);
}

function matches(rule: TimingRule, date: string): boolean {
	if (rule.weekdays) return rule.weekdays.includes(new Date(`${date}T00:00:00Z`).getUTCDay());
	const { from, to } = rule.range!;
	const monthDay = date.slice(5);
	return from <= to ? monthDay >= from && monthDay <= to : monthDay >= from || monthDay <= to;
}

type Status = { best: boolean; degraded: boolean; closed: boolean; text?: Text };

function statusOn(region: Region, place: string, date: string): Status {
	const status: Status = { best: false, degraded: false, closed: false };
	for (const rule of region.timing[place] ?? []) {
		if (!matches(rule, date)) continue;
		if (rule.kind === 'best') status.best = true;
		else {
			status[rule.kind] = true;
			status.text ??= rule.text;
		}
	}
	return status;
}

/**
 * Places the Itinerary visits on a Degraded or Closed date. A Place is flagged only when none of its
 * visits is in its Best time or on a normal date. A Half day takes the date of its Day.
 */
export function flagsOf(
	region: Region,
	itinerary: Itinerary,
	startDate: string | undefined
): Flag[] {
	if (!startDate) return [];
	const visits = new Map<string, { day: number; date: string; status: Status }[]>();
	for (const day of itinerary.days) {
		const date = addDays(startDate, day.number - 1);
		for (const place of day.places)
			visits.set(place, [
				...(visits.get(place) ?? []),
				{ day: day.number, date, status: statusOn(region, place, date) }
			]);
	}
	const flags: Flag[] = [];
	for (const [place, list] of visits) {
		if (list.some((visit) => visit.status.best)) continue;
		if (!list.every((visit) => visit.status.closed || visit.status.degraded)) continue;
		const worst = list.find((visit) => visit.status.closed) ?? list[0];
		flags.push({
			place,
			level: worst.status.closed ? 'closed' : 'degraded',
			day: worst.day,
			date: worst.date,
			text: worst.status.text
		});
	}
	return flags;
}

/**
 * For a Visitor with no start date: the start dates that give the best Itinerary, ranked by no Closed
 * Place, then the fewest Degraded, then the most Places at their Best time.
 */
export function bestPeriod(region: Region, itinerary: Itinerary): BestPeriod {
	const start = `${BEST_PERIOD_YEAR}-01-01`;
	const dates = Array.from({ length: 366 }, (_, n) => addDays(start, n));
	const ranked = dates.map((date) => {
		const closed = new Set<string>();
		const degraded = new Set<string>();
		const best = new Set<string>();
		for (const flag of flagsOf(region, itinerary, date))
			(flag.level === 'closed' ? closed : degraded).add(flag.place);
		for (const day of itinerary.days)
			for (const place of day.places)
				if (statusOn(region, place, addDays(date, day.number - 1)).best) best.add(place);
		return { date, closed: [...closed], score: [closed.size, degraded.size, -best.size] };
	});
	const compare = (a: number[], b: number[]) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
	const top = ranked.reduce((a, b) => (compare(b.score, a.score) < 0 ? b : a)).score;
	const isTop = ranked.map((entry) => compare(entry.score, top) === 0);
	// Longest run of top dates, going round the year.
	let bestStart = isTop.indexOf(true);
	let bestLength = 0;
	for (let i = 0; i < isTop.length; i++) {
		if (!isTop[i] || isTop[(i + isTop.length - 1) % isTop.length]) continue;
		let length = 0;
		while (isTop[(i + length) % isTop.length] && length < isTop.length) length++;
		if (length > bestLength) [bestStart, bestLength] = [i, length];
	}
	if (bestLength === 0) [bestStart, bestLength] = [0, ranked.length];
	const first = ranked[bestStart];
	const last = ranked[(bestStart + bestLength - 1) % ranked.length];
	return { from: first.date.slice(5), to: last.date.slice(5), closed: first.closed };
}
