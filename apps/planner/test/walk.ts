import { FINISH, answer, gatesKey, view, type Region, type Trip } from '@universe/planner-engine';

/** Walk a Trip to its end: the first Gate pair, then the first Option, or Finish. */
export function complete(region: Region, start: Trip): Trip {
	let trip = start;
	for (let guard = 0; guard < 100; guard++) {
		const { decision } = view(region, trip);
		if (!decision) return trip;
		if (decision.kind === 'gates') {
			const arrival = decision.arrivals[0];
			trip = answer(region, trip, gatesKey(arrival, decision.exits[arrival][0]));
		} else {
			const finish = decision.options.find((o) => o.key === FINISH);
			trip = answer(region, trip, (finish ?? decision.options[0]).key);
		}
	}
	throw new Error('The walk did not end');
}
