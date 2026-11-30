import {
	FINISH,
	answer,
	bestPeriod,
	daysOf,
	flagsOf,
	itineraryOf,
	newTrip,
	offered,
	scoreOf,
	type BestPeriod,
	type Flag,
	type Itinerary,
	type Region,
	type Trip
} from '@universe/planner-engine';

export type Candidate = {
	trip: Trip;
	itinerary: Itinerary;
	days: number;
	score: number;
	flags: Flag[];
	/** Without a start date: the start dates that suit the Itinerary best. */
	best?: BestPeriod;
};

export type Options = {
	/** The Configuration, Ratings and Removed Places of a Saved trip. Its answers are not used. */
	from?: Trip;
	days?: { min: number; max: number };
	count?: number;
	/** Most Trees paths to try, so a big Region stops in finite time. */
	cap?: number;
};

/**
 * The complete trips of the Tree, depth first, one path per Itinerary. A trip over `maxHalfDays` is
 * cut, because a trip only gets longer. Stops after `cap` complete trips, or after `cap` * 1000 Tree
 * nodes, so a big Region ends in finite time.
 */
function* paths(region: Region, root: Trip, cap: number, maxHalfDays: number): Generator<Trip> {
	const stack = [root];
	let seen = 0;
	for (let nodes = 0; stack.length > 0 && seen < cap && nodes < cap * 1000; nodes++) {
		const trip = stack.pop()!;
		if (trip.answers.at(-1) === FINISH) {
			seen++;
			yield trip;
			continue;
		}
		// The child with the best Score is tried first, so the cap is spent on good trips.
		const children = offered(region, trip).flatMap((key) => {
			const next = answer(region, trip, key);
			const itinerary = itineraryOf(region, next);
			return itinerary.halfDays > maxHalfDays
				? []
				: [{ next, score: scoreOf(region, next, itinerary) }];
		});
		children.sort((a, b) => a.score - b.score);
		for (const child of children) stack.push(child.next);
	}
}

/**
 * The best Itineraries of a Region by the engine's own Score, the fewest Days first on a tie. With a
 * start date, an Itinerary with a Closed Place is dropped.
 */
export function bestRoutes(region: Region, options: Options = {}): Candidate[] {
	const { from, days, count = 5, cap = 2000 } = options;
	const root: Trip = {
		...(from ?? newTrip(region.id)),
		regionId: region.id,
		answers: [],
		later: []
	};
	const startDate = root.configuration.startDate;
	const found: Candidate[] = [];
	for (const trip of paths(region, root, cap, days ? days.max * 2 : Infinity)) {
		const itinerary = itineraryOf(region, trip);
		const length = daysOf(itinerary.halfDays);
		if (days && (length < days.min || length > days.max)) continue;
		const flags = flagsOf(region, itinerary, startDate);
		if (startDate && flags.some((flag) => flag.level === 'closed')) continue;
		found.push({
			trip,
			itinerary,
			days: length,
			score: scoreOf(region, trip, itinerary),
			flags
		});
	}
	const key = (c: Candidate) => c.itinerary.places.join();
	const unique = found.filter(
		(c, i) => found.findIndex((d) => key(d) === key(c) && d.days === c.days) === i
	);
	const top = unique.sort((a, b) => b.score - a.score || a.days - b.days).slice(0, count);
	// The Best period checks every start date of a year, so only the kept Itineraries get one.
	return startDate ? top : top.map((c) => ({ ...c, best: bestPeriod(region, c.itinerary) }));
}

/**
 * The Itinerary's Stays and Ways as a Route guide entry, ready to paste in `guides.json`: each Stay
 * is its nights at the Hub, with the Day trips on the first, and a Way's Places go on the arrival Day.
 */
export function guideEntry(region: Region, candidate: Candidate, id: string) {
	const days: { places: string[] }[] = [];
	let onTheWay: string[] = [];
	for (const key of candidate.trip.answers) {
		const stay = region.tree.stays.find((s) => s.key === key);
		const way = region.tree.ways.find((w) => w.key === key);
		if (stay) {
			days.push({ places: [...onTheWay, stay.hub, ...stay.places] });
			for (let night = 1; night < stay.nights; night++) days.push({ places: [stay.hub] });
			onTheWay = [];
		} else if (way) onTheWay = way.places;
	}
	return { id, source: region.sources[0]?.id ?? '', days };
}
