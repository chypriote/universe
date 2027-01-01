import { describe, expect, it } from 'vitest';
import {
  landingTotals,
  searchParams,
  vietnamTable,
  vietnamDepartures,
} from '../../scripts/vietnam-trip.js';

describe('vietnam trip', () => {
  it('leaves Thursday to Saturday from September to early November for 3 weeks', () => {
    const departures = vietnamDepartures();
    expect(departures).toHaveLength(30);
    expect([departures[0].out, departures[0].back]).toEqual(['2027-09-02', '2027-09-23']);
    expect([departures[29].out, departures[29].back]).toEqual(['2027-11-06', '2027-11-27']);
  });

  it('searches a round trip, a multi-city ticket and a one way', () => {
    const { flights } = vietnamDepartures()[0];
    expect(searchParams(flights.sgn)).toMatchObject({ type: '1', return_date: '2027-09-23' });
    expect(searchParams(flights.han).type).toBe('3');
    const vii = JSON.parse(searchParams(flights.vii).multi_city_json ?? '[]');
    expect(vii.map((leg: { arrival_id: string }) => leg.arrival_id)).toEqual([
      'VII',
      'SGN',
      'CDG, ORY',
    ]);
    expect(searchParams(flights.south)).toMatchObject({ type: '2', outbound_date: '2027-09-10' });
  });

  it('adds the domestic flights each landing airport needs', () => {
    const price = { sgn: 700, han: 750, vii: 800, north: 60, south: 50 };
    expect(landingTotals(price)).toEqual({ SGN: 810, HAN: 800, VII: 800 });
    expect(landingTotals({ ...price, south: null }).HAN).toBeNull();
  });

  it('lists the stored totals by departure for the Plan page', () => {
    const row = { outbound_date: '2027-09-10', searched_on: '2027-01-01' };
    const table = vietnamTable([
      { ...row, airport: 'VIETNAM-SGN', price: 895 },
      { ...row, airport: 'VIETNAM-HAN', price: 860 },
    ]);
    expect(table).toMatchObject([{ out: '2027-09-10', prices: [895, 860, null], cheapest: 860 }]);
    expect(vietnamTable([])).toEqual([]);
  });
});
