import {
	LONG_DAY_HOURS,
	baseRating,
	bestTransfer,
	guideNights,
	parseRegion,
	parseResearch,
	stayNights,
	transferOrEstimate,
	type Guide,
	type Region,
	type Research,
	type Stay,
	type Tree,
	type Way
} from '@universe/planner-engine';

const MAX_OPTIONS = 4;

/** A Way Key names its Places in order, or `direct`, so it stays the same when the guides change. */
const wayKey = (from: string, to: string, places: string[]) =>
	`way.${from}.${to}.${places.length > 0 ? places.join('.') : 'direct'}`;

/** The nights a guide spends in one City in a row, with the Places it adds around them. */
export type Run = { city: string; nights: number; enRoute: string[]; trips: string[] };

/**
 * The runs of a guide, from where it sleeps (`guideNights`). In a Day that ends in a City, the Places
 * before that City are on the way to it (on the first Day, Day trips), and the others are Day trips
 * from it. When the guide sleeps at a Place that is not a City, the Places after the City of the
 * night before are on the way to the next City.
 */
export function runsOf(research: Research, guide: Guide): Run[] {
	const cities = new Set(research.places.filter((place) => place.city).map((place) => place.id));
	const nights = guideNights(research.places, guide);
	const runs: Run[] = [];
	let stops: string[] = [];
	guide.days.forEach((day, index) => {
		const night = nights[index];
		const previous = runs.at(-1);
		if (!cities.has(night)) {
			if (!previous)
				throw new Error(
					`Route guide "${guide.id}": day ${index + 1} has no night in a City and no earlier night`
				);
			const at = day.places.lastIndexOf(previous.city);
			previous.trips.push(...day.places.slice(0, Math.max(at, 0)));
			stops.push(...day.places.slice(at + 1));
			return;
		}
		const at = day.places.lastIndexOf(night);
		const before = [...stops, ...day.places.slice(0, Math.max(at, 0))];
		const after = day.places.slice(at + 1);
		stops = [];
		if (previous && previous.city === night) {
			previous.nights += 1;
			previous.trips.push(...before, ...after);
		} else {
			// Nothing leads into a guide's first City, so the Places before it are Day trips from it.
			runs.push(
				previous
					? { city: night, nights: 1, enRoute: before, trips: after }
					: { city: night, nights: 1, enRoute: [], trips: [...before, ...after] }
			);
		}
	});
	for (const run of runs) run.trips = [...new Set(run.trips)].filter((id) => id !== run.city);
	return runs;
}

function findHubs(research: Research, allRuns: Run[][]): string[] {
	const hubs = new Set<string>();
	const before = new Map<string, Set<string>>();
	const after = new Map<string, Set<string>>();
	const add = (map: Map<string, Set<string>>, city: string, other: string) =>
		map.set(city, (map.get(city) ?? new Set()).add(other));
	for (const runs of allRuns) {
		hubs.add(runs[0].city);
		hubs.add(runs[runs.length - 1].city);
		runs.forEach((run, index) => {
			if (run.nights >= 2) hubs.add(run.city);
			add(before, run.city, runs[index - 1]?.city ?? '^');
			add(after, run.city, runs[index + 1]?.city ?? '$');
		});
	}
	for (const [city, others] of [...before, ...after]) if (others.size > 1) hubs.add(city);
	for (const place of research.places) if (place.capital || place.gate) hubs.add(place.id);
	return research.places.filter((place) => hubs.has(place.id)).map((place) => place.id);
}

/** Places on a Way between two Hub runs: what is on the road, and each Day trip as a detour. */
function wayPlaces(runs: Run[], from: number, to: number): string[] {
	const places: string[] = [];
	for (let k = from + 1; k <= to; k++) {
		places.push(...runs[k].enRoute);
		if (k < to) {
			places.push(runs[k].city);
			for (const trip of runs[k].trips) places.push(trip, runs[k].city);
		}
	}
	return places.filter((id, index) => id !== (index === 0 ? runs[from].city : places[index - 1]));
}

function buildStays(research: Research, allRuns: Run[][], hub: string): Stay[] {
	const runs = allRuns.flatMap((list) => list.filter((run) => run.city === hub));
	const tripHours = (id: string) =>
		(transferOrEstimate(research.transfers, research.places, hub, id)?.hours ?? 0) +
		(transferOrEstimate(research.transfers, research.places, id, hub)?.hours ?? 0);
	const around = [...new Set(runs.flatMap((run) => run.trips))].sort(
		(a, b) =>
			tripHours(a) - tripHours(b) ||
			(baseRating(research, b) ?? 0) - (baseRating(research, a) ?? 0) ||
			a.localeCompare(b)
	);
	// A Day trip is one Day: out, the visit and back fit a long Day.
	for (const id of around) {
		const hours = tripHours(id) + research.places.find((place) => place.id === id)!.durationHours;
		if (hours > LONG_DAY_HOURS)
			throw new Error(
				`The Day trip from "${hub}" to "${id}" takes ${hours} h: the limit is ${LONG_DAY_HOURS} h`
			);
	}
	const byNights = new Map<number, Stay>();
	for (let k = 0; k <= around.length; k++) {
		const places = around.slice(0, k);
		const nights = stayNights(research.places, research.transfers, hub, places);
		byNights.set(nights, {
			// A Stay adds the nearest Day trips first: the last one names it.
			key: `stay.${hub}.${places.at(-1) ?? 'hub'}`,
			textKey: `stay.${hub}`,
			hub,
			nights,
			places
		});
	}
	const options = [...byNights.values()].sort((a, b) => a.nights - b.nights);
	const used = new Map<string, number>();
	for (const run of runs) {
		const fit = options.find((stay) => run.trips.every((id) => stay.places.includes(id)));
		if (fit) used.set(fit.key, (used.get(fit.key) ?? 0) + 1);
	}
	const shortest = options[0];
	const longest = options[options.length - 1];
	const rest = options
		.filter((stay) => stay !== shortest && stay !== longest)
		.sort((a, b) => (used.get(b.key) ?? 0) - (used.get(a.key) ?? 0) || a.nights - b.nights);
	const chosen = new Set([shortest, longest, ...rest].slice(0, MAX_OPTIONS));
	return options.filter((stay) => chosen.has(stay));
}

/** Build the Tree: Hubs, Gates, Stays, Ways and their Decisions. It writes Keys and no text. */
export function buildTree(research: Research): Tree {
	const allRuns = research.guides.map((guide) => runsOf(research, guide));
	const hubs = findHubs(research, allRuns);
	const hubSet = new Set(hubs);
	const capitals = research.places.filter((place) => place.capital).map((place) => place.id);
	const gates = new Set(research.places.filter((place) => place.gate).map((place) => place.id));

	const ways: { way: Way; used: number }[] = [];
	const addWay = (way: Way) => {
		const key = wayKey(way.from, way.to, way.places);
		const same = ways.find((w) => w.way.key === key);
		if (same) same.used += 1;
		else ways.push({ way: { ...way, key }, used: 1 });
	};
	research.guides.forEach((guide, index) => {
		const runs = allRuns[index];
		const hubRuns = runs.flatMap((run, at) => (hubSet.has(run.city) ? [at] : []));
		for (let h = 0; h + 1 < hubRuns.length; h++) {
			const [a, b] = [hubRuns[h], hubRuns[h + 1]];
			addWay({ key: '', from: runs[a].city, to: runs[b].city, places: wayPlaces(runs, a, b) });
		}
	});
	// A Route guide that starts or ends away from a Gate gets a direct Way from the nearest Gate to its
	// start, and one from its end back to that Gate, so that it is still a full path.
	const nearestGate = (hub: string) =>
		[...gates].sort(
			(a, b) =>
				(transferOrEstimate(research.transfers, research.places, a, hub)?.hours ?? Infinity) -
				(transferOrEstimate(research.transfers, research.places, b, hub)?.hours ?? Infinity)
		)[0];
	for (const runs of allRuns) {
		const [start, end] = [runs[0].city, runs[runs.length - 1].city];
		if (!gates.has(start)) {
			const gate = nearestGate(start);
			if (gate) addWay({ key: '', from: gate, to: start, places: [] });
		}
		if (!gates.has(end)) {
			const gate = nearestGate(end);
			if (gate) addWay({ key: '', from: end, to: gate, places: [] });
		}
	}
	// A Way that stops early: the Places of a Route guide Way up to one, then straight to the end Hub.
	for (const { way } of [...ways]) {
		for (let k = 1; k < way.places.length; k++) {
			const places = way.places.slice(0, k);
			const last = places[k - 1];
			const key = wayKey(way.from, way.to, places);
			if (last === way.to || ways.some((w) => w.way.key === key)) continue;
			if (!transferOrEstimate(research.transfers, research.places, last, way.to)) continue;
			ways.push({ way: { key, from: way.from, to: way.to, places }, used: 0 });
		}
	}
	for (const from of capitals) {
		for (const to of capitals) {
			const key = wayKey(from, to, []);
			const open = ways.some((w) => w.way.key === key);
			if (from !== to && !open && bestTransfer(research.transfers, from, to)) {
				ways.push({ way: { key, from, to, places: [] }, used: 0 });
			}
		}
	}

	// Keep every Way a Route guide takes, so each guide stays a full path. Fill the Hub up to 4 Ways
	// with the others, and drop any that dead-end.
	let kept = ways;
	for (;;) {
		const reach = new Set(gates);
		for (let grew = true; grew;) {
			grew = false;
			for (const { way } of kept) {
				if (reach.has(way.to) && !reach.has(way.from)) {
					reach.add(way.from);
					grew = true;
				}
			}
		}
		const next = hubs.flatMap((hub) => {
			const out = kept
				.filter(({ way }) => way.from === hub && reach.has(way.to))
				.sort((a, b) => b.used - a.used || a.way.key.localeCompare(b.way.key));
			const taken = out.filter(({ used }) => used > 0).length;
			// Of the other Ways, one to a Hub that has no Way yet comes before a second Way to a Hub.
			const ends = new Set<string>();
			const fresh = out.filter(({ way, used }) => {
				const first = !ends.has(way.to);
				ends.add(way.to);
				return used > 0 || first;
			});
			const ordered = [...fresh, ...out.filter((entry) => !fresh.includes(entry))];
			return ordered.slice(0, Math.max(taken, MAX_OPTIONS));
		});
		if (next.length === kept.length) break;
		kept = next;
	}

	const stays = hubs.flatMap((hub) => buildStays(research, allRuns, hub));
	const decisions: Tree['decisions'] = hubs.flatMap((hub) => {
		const out = kept.filter(({ way }) => way.from === hub).map(({ way }) => way.key);
		return [
			{
				key: `decide.stay.${hub}`,
				kind: 'stay' as const,
				hub,
				options: stays.filter((stay) => stay.hub === hub).map((stay) => stay.key)
			},
			...(out.length > 0
				? [{ key: `decide.way.${hub}`, kind: 'way' as const, hub, options: out }]
				: [])
		];
	});
	return {
		gates: hubs.filter((hub) => gates.has(hub)),
		hubs,
		stays,
		ways: kept.map(({ way }) => way),
		decisions
	};
}

/** Validate the research files, build the Tree and return a Region that `parseRegion` accepts. */
export function generate(research: unknown): Region {
	const parsed = parseResearch(research);
	return parseRegion({ ...parsed, tree: buildTree(parsed) });
}

/**
 * The option Keys a Route guide takes through the Tree, in order: Stay, Way, Stay... A Stay is the
 * shortest one that holds the Places the guide visits there. Throws when the guide leaves the Tree.
 */
export function pathOf(region: Region, guide: Guide): string[] {
	const runs = runsOf(region, guide);
	const hubs = new Set(region.tree.hubs);
	const hubRuns = runs.flatMap((run, at) => (hubs.has(run.city) ? [at] : []));
	const offered = new Set(region.tree.decisions.flatMap((decision) => decision.options));
	const path: string[] = [];
	hubRuns.forEach((at, index) => {
		const run = runs[at];
		const stay = region.tree.stays
			.filter((s) => s.hub === run.city && offered.has(s.key))
			.sort((a, b) => a.nights - b.nights)
			.find((s) => run.trips.every((id) => s.places.includes(id)));
		if (!stay)
			throw new Error(`Route guide "${guide.id}": no Stay at "${run.city}" holds its Places`);
		path.push(stay.key);
		const next = hubRuns[index + 1];
		if (next === undefined) return;
		const places = wayPlaces(runs, at, next);
		const way = region.tree.ways.find(
			(w) =>
				w.from === run.city &&
				w.to === runs[next].city &&
				w.places.join() === places.join() &&
				offered.has(w.key)
		);
		if (!way)
			throw new Error(
				`Route guide "${guide.id}": no Way from "${run.city}" to "${runs[next].city}"`
			);
		path.push(way.key);
	});
	const { gates } = region.tree;
	// A guide that starts or ends away from a Gate: add the Stay at a Gate and the direct Way to or from it.
	const direct = (match: (w: Way) => boolean, gateOf: (w: Way) => string) => {
		const way = region.tree.ways.find(
			(w) => w.places.length === 0 && offered.has(w.key) && match(w)
		);
		const stay = way
			? region.tree.stays
					.filter((s) => s.hub === gateOf(way) && offered.has(s.key))
					.sort((a, b) => a.nights - b.nights)[0]
			: undefined;
		if (!way || !stay)
			throw new Error(`Route guide "${guide.id}" does not start and end at a Gate`);
		return { way: way.key, stay: stay.key };
	};
	const [first, last] = [runs[0].city, runs[runs.length - 1].city];
	if (!gates.includes(first)) {
		const { way, stay } = direct(
			(w) => w.to === first && gates.includes(w.from),
			(w) => w.from
		);
		path.unshift(stay, way);
	}
	if (!gates.includes(last)) {
		const { way, stay } = direct(
			(w) => w.from === last && gates.includes(w.to),
			(w) => w.to
		);
		path.push(way, stay);
	}
	return path;
}

/** The legs of the Tree with no Transfer row in the research: their time is a car estimate. */
export function estimatedLegs(region: Region): { from: string; to: string; hours: number }[] {
	const pairs = new Map<string, [string, string]>();
	const add = (from: string, to: string) => pairs.set(`${from}>${to}`, [from, to]);
	for (const stay of region.tree.stays)
		for (const place of stay.places) {
			add(stay.hub, place);
			add(place, stay.hub);
		}
	for (const way of region.tree.ways) {
		const chain = [way.from, ...way.places, way.to];
		chain.forEach((place, at) => at > 0 && add(chain[at - 1], place));
	}
	return [...pairs.values()].flatMap(([from, to]) =>
		bestTransfer(region.transfers, from, to)
			? []
			: [{ from, to, hours: transferOrEstimate(region.transfers, region.places, from, to)!.hours }]
	);
}
