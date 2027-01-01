// The searches of the Vietnam trip of autumn 2027 (`npm run china -- vietnam`): 1 week in Thành Sen (airport: Vinh,
// VII), then 2 weeks in the south, flying home from Saigon. It compares where to land: Saigon, Hanoi or Vinh.
import { addDays } from './fare-windows.js';

const FIRST_FRIDAY = '2027-09-03';
const LAST_FRIDAY = '2027-11-05';
/** Thursday, Friday and Saturday, as days from the Friday. */
const LEAVE_ON = [-1, 0, 1];
const HOME = 'CDG, ORY';

/** @typedef {{ from: string, to: string, date: string }} Leg */

/** The Thursday to Saturday departures, each with the flights to search: one leg = one way, more = one ticket. */
export function vietnamDepartures() {
  const departures = [];
  for (let friday = FIRST_FRIDAY; friday <= LAST_FRIDAY; friday = addDays(friday, 7)) {
    for (const offset of LEAVE_ON) departures.push(departure(addDays(friday, offset)));
  }
  return departures;
}

/** @param {string} out */
function departure(out) {
  const home = { from: 'SGN', to: HOME, date: addDays(out, 21) };
  const ticket = (/** @type {string} */ to) => [{ from: HOME, to, date: out }, home];
  return {
    out,
    back: home.date,
    flights: {
      sgn: ticket('SGN'),
      han: ticket('HAN'),
      vii: [
        { from: HOME, to: 'VII', date: out },
        { from: 'VII', to: 'SGN', date: addDays(out, 8) },
        home,
      ],
      north: [{ from: 'SGN', to: 'VII', date: addDays(out, 1) }],
      south: [{ from: 'VII', to: 'SGN', date: addDays(out, 8) }],
    },
  };
}

/** The SerpApi (Google Flights) parameters of one ticket. @param {Leg[]} legs */
export function searchParams(legs) {
  const [first, second] = legs;
  if (!second) {
    return {
      type: '2',
      departure_id: first.from,
      arrival_id: first.to,
      outbound_date: first.date,
    };
  }
  if (legs.length === 2 && second.from === first.to && second.to === first.from) {
    return {
      type: '1',
      departure_id: first.from,
      arrival_id: first.to,
      outbound_date: first.date,
      return_date: second.date,
    };
  }
  return {
    type: '3',
    multi_city_json: JSON.stringify(
      legs.map((leg) => ({ departure_id: leg.from, arrival_id: leg.to, date: leg.date })),
    ),
  };
}

/**
 * The total per person of each landing airport, or null when one of its flights has no price.
 * Landing in Hanoi leaves the overland trip to Thành Sen out of the total.
 * @param {Record<'sgn' | 'han' | 'vii' | 'north' | 'south', number | null>} price
 */
export function landingTotals({ sgn, han, vii, north, south }) {
  const sum = (/** @type {(number | null)[]} */ ...prices) =>
    prices.some((p) => p === null) ? null : prices.reduce((a, b) => a + b, 0);
  return { SGN: sum(sgn, north, south), HAN: sum(han, south), VII: sum(vii) };
}

/** The `airport` of a stored total in `flight_searches`; no Airport has such a code, so no plan reads it. */
export const totalCode = (/** @type {string} */ landing) => `VIETNAM-${landing}`;

/**
 * The stored totals by departure, for the Plan page; departures with no stored price are left out.
 * @param {{ airport: string, outbound_date: string, price: number | null, searched_on: string }[]} searches
 */
export function vietnamTable(searches) {
  return vietnamDepartures().flatMap(({ out, back }) => {
    const found = ['SGN', 'HAN', 'VII'].map((landing) =>
      searches.find((s) => s.airport === totalCode(landing) && s.outbound_date === out),
    );
    const prices = found.map((search) => search?.price ?? null);
    const searchedOn = found.find((search) => search)?.searched_on;
    if (!searchedOn) return [];
    const cheapest = Math.min(...prices.filter((price) => price !== null));
    return [{ out, back, prices, cheapest, searchedOn }];
  });
}
