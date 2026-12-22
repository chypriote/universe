import { formatDayMonth } from '@universe/universe/format';
import {
	FINISH,
	gatesOf,
	type DayPlan,
	type DayTransfer,
	type FixKind,
	type Itinerary,
	type OptionView,
	type Region,
	type Text,
	type Trip,
	type View
} from '@universe/planner-engine';

export type Lang = 'en' | 'local';

/** A text in one language; an empty local text falls back to English. */
export function pick(text: Text | undefined, lang: Lang): string {
	if (!text) return '';
	return (lang === 'local' ? text.local : text.en) || text.en;
}

/** The language tag of a text shown in `lang`: the Region's local language, or English. */
export const langTag = (region: Region, lang: Lang): string =>
	lang === 'local' ? region.localLanguage : 'en';

export function nameOf(region: Region, placeId: string, lang: Lang): string {
	const place = region.places.find((p) => p.id === placeId);
	return place ? pick(place.name, lang) : placeId;
}

export function list(names: string[]): string {
	return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

/** The written text of a Stay or a Way, or the engine's English default (ADR 0001). */
export function textFor(
	region: Region,
	option: OptionView,
	lang: Lang
): { title: string; body: string } {
	if (option.kind === 'finish') return { title: 'Finish the trip here', body: '' };
	const name = (id: string) => nameOf(region, id, lang);
	const written = pick(region.texts[option.textKey], lang);
	if (option.kind === 'stay' && option.back) {
		const added = option.gains.map((gain) => name(gain.place));
		return {
			title: `Back in ${name(option.hub)}: ${added.length > 0 ? `+ ${list(added)}` : 'go on'}`,
			body: added.length > 0 ? `Day trips to ${list(added)}.` : 'Nothing new to see here.'
		};
	}
	if (option.kind === 'stay') {
		const nights = `${option.nights} night${option.nights === 1 ? '' : 's'} in ${name(option.hub)}`;
		const trips = option.route.slice(1).map(name);
		return {
			title: nights,
			body: written || (trips.length > 0 ? `Day trips to ${list(trips)}.` : '')
		};
	}
	const via = [
		...new Set(option.route.filter((id) => id !== option.from && id !== option.to).map(name))
	];
	return {
		title: `${name(option.from)} to ${name(option.to)}${via.length > 0 ? ` via ${list(via)}` : ''}`,
		body: written || (via.length > 0 ? `Via ${list(via)}.` : 'Direct.')
	};
}

/** Days of an Itinerary by the Area of the Place where the Visitor sleeps. */
export function daysByArea(region: Region, itinerary: Itinerary): { area: string; days: number }[] {
	const counts = new Map<string, number>();
	for (const day of itinerary.days) {
		const area = region.places.find((p) => p.id === day.sleeps)?.area ?? '';
		counts.set(area, (counts.get(area) ?? 0) + 1);
	}
	return [...counts].map(([area, days]) => ({ area, days }));
}

export const areaName = (region: Region, areaId: string, lang: Lang) => {
	const area = region.areas.find((a) => a.id === areaId);
	return area ? pick(area.name, lang) : 'Elsewhere';
};

export function answerLabel(region: Region, key: string, lang: Lang): string {
	const gates = gatesOf(key);
	if (gates) return `${nameOf(region, gates.arrival, lang)} to ${nameOf(region, gates.exit, lang)}`;
	if (key === FINISH) return 'Finish';
	const stay = region.tree.stays.find((s) => s.key === key);
	if (stay) return `${stay.nights} night(s) in ${nameOf(region, stay.hub, lang)}`;
	const way = region.tree.ways.find((w) => w.key === key);
	return way ? `${nameOf(region, way.from, lang)} to ${nameOf(region, way.to, lang)}` : key;
}

/** The hours of a Transfer on its Day, to one decimal. */
export const hoursText = (transfer: DayTransfer) => `${Math.round(transfer.hours * 10) / 10} h`;

/** Said after a Transfer that goes on from the Day before. */
export const continuedText = (transfer: DayTransfer) => (transfer.continued ? ', continued' : '');

export function transferLine(region: Region, transfer: DayTransfer, lang: Lang): string {
	const name = (id: string) => nameOf(region, id, lang);
	const mode = transfer.mode[0].toUpperCase() + transfer.mode.slice(1);
	return `${mode} ${name(transfer.from)} to ${name(transfer.to)} (${hoursText(transfer)}${continuedText(transfer)})`;
}

/** "1 Day", "2 Days". */
export const daysText = (count: number) => `${count} ${count === 1 ? 'Day' : 'Days'}`;

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** "2027-05-20" -> "Thu 20 May" */
export function dayDate(date: string): string {
	return `${WEEKDAYS[new Date(`${date}T00:00:00Z`).getUTCDay()]} ${formatDayMonth(date)}`;
}

/** A Day in a few words: its first Place, or its Transfer, or where the Visitor sleeps. */
export function dayLabel(region: Region, day: DayPlan, lang: Lang): string {
	if (day.places[0]) return nameOf(region, day.places[0], lang);
	const transfer = day.transfers[0];
	if (!transfer) return nameOf(region, day.sleeps, lang);
	const mode = transfer.mode[0].toUpperCase() + transfer.mode.slice(1);
	return `${mode} to ${nameOf(region, transfer.to, lang)}`;
}

/** A Place name in the chosen language, then in the other one when it differs. */
export function bothNames(region: Region, placeId: string, lang: Lang): string {
	const first = nameOf(region, placeId, lang);
	const second = nameOf(region, placeId, lang === 'en' ? 'local' : 'en');
	return first === second ? first : `${first} ${second}`;
}

const FIX_NAMES: Record<FixKind, string> = {
	add: 'Add a Place',
	avoid: 'Avoid a Place',
	remove: 'Remove a Place',
	shorter: 'Make the trip shorter',
	longer: 'Make the trip longer'
};

/** A warning, with where a skipped Must-see comes from. */
export function warningText(
	region: Region,
	trip: Trip,
	warning: View['warnings'][number],
	lang: Lang
): string {
	const name = nameOf(region, warning.place, lang);
	if (warning.kind === 'excluded') return `You excluded ${name}, but this trip keeps it.`;
	const from = trip.removed.includes(warning.place)
		? 'you removed it'
		: warning.fix
			? `the Fix "${FIX_NAMES[warning.fix]}" skipped it`
			: 'no route reaches it';
	return `${name} is a must see, but this trip leaves it out: ${from}.`;
}
