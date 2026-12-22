import { describe, expect, it } from 'vitest';
import { listView } from './list-view';

const france = { id: 1, name: 'France', continent: 'europe' as const };
const england = { id: 2, name: 'England', continent: 'europe' as const };
const japan = { id: 3, name: 'Japan', continent: 'asia-oceania' as const };

const item = (id: number, name: string, country: typeof france | typeof japan, season: number) => ({
	id,
	season,
	kit: { team: { name, country } }
});

const lyon = item(1, 'Lyon', france, 2023);
const arsenal = item(2, 'arsenal', england, 2024);
const kobe = item(3, 'Kobe', japan, 2022);
const lyonAgain = item(4, 'Lyon', france, 2023);
const all = [lyon, arsenal, kobe, lyonAgain];

const list = listView<typeof lyon>({
	sorts: [
		{ value: 'team', label: 'Team', usual: 'asc' },
		{
			value: 'season',
			label: 'Season',
			usual: 'desc',
			compare: (a, b) => a.season - b.season
		}
	],
	defaultSort: 'season',
	searched: (i) => i.kit.team.name
});

const read = (query: string) => list.read(new URLSearchParams(query), all);
const ids = (query: string) => list.apply(all, read(query)).map((i) => i.id);

describe('listView', () => {
	it('gives the default state for an empty URL', () => {
		expect(read('')).toEqual({ search: '', countries: [], sort: 'season', direction: 'desc' });
	});

	it('reads the state from the URL', () => {
		expect(read('search=ly&country=1&country=3&sort=team&direction=desc')).toEqual({
			search: 'ly',
			countries: ['1', '3'],
			sort: 'team',
			direction: 'desc'
		});
		expect(read('sort=team').direction).toBe('asc');
	});

	it.each(['sort=x', 'sort=acquired', 'sort=toString', 'sort=', 'direction=up', 'country=99'])(
		'ignores a bad value: %s',
		(query) => {
			expect(read(query)).toEqual(read(''));
		}
	);

	it('searches the given text, ignoring case and outer spaces', () => {
		expect(ids('search=%20LY%20')).toEqual([4, 1]);
		expect(ids('search=zzz')).toEqual([]);
	});

	it('keeps the chosen Countries', () => {
		expect(ids('country=2&country=3')).toEqual([2, 3]);
	});

	it.each([
		['sort=team&direction=asc', [2, 3, 4, 1]],
		['sort=team&direction=desc', [4, 1, 3, 2]],
		['sort=season&direction=asc', [3, 4, 1, 2]],
		['sort=season&direction=desc', [2, 4, 1, 3]]
	])('sorts by %s', (query, expected) => {
		expect(ids(query)).toEqual(expected);
	});

	it('breaks a tie by Team, then the newest first', () => {
		const tied = [lyon, arsenal, lyonAgain].map((i) => ({ ...i, season: 2000 }));
		for (const direction of ['asc', 'desc']) {
			const state = read(`direction=${direction}`);
			expect(list.apply(tied, state).map((i) => i.id)).toEqual([2, 4, 1]);
		}
	});

	it('leaves the given list as it was', () => {
		ids('sort=team');
		expect(all.map((i) => i.id)).toEqual([1, 2, 3, 4]);
	});

	it('groups the Countries present under their Continent, by name', () => {
		expect(list.countryGroups(all)).toEqual([
			{
				label: 'Europe',
				options: [
					{ value: '2', label: 'England' },
					{ value: '1', label: 'France' }
				]
			},
			{ label: 'Asia & Oceania', options: [{ value: '3', label: 'Japan' }] }
		]);
	});

	it('leaves the defaults out of the URL', () => {
		expect(list.urlValues(read(''))).toEqual({
			search: '',
			country: [],
			sort: '',
			direction: ''
		});
		expect(list.urlValues(read('search=%20ly%20&country=1&sort=team&direction=desc'))).toEqual({
			search: 'ly',
			country: ['1'],
			sort: 'team',
			direction: 'desc'
		});
	});
});
