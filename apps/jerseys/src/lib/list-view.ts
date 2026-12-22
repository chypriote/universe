import { continents } from './countries';
import type { Country } from './server/catalog/types';

export type Direction = 'asc' | 'desc';

/** Search, Countries and sort of a list, as the page holds them. */
export interface ListState {
	search: string;
	countries: string[];
	sort: string;
	direction: Direction;
}

interface Listed {
	id: number;
	kit: { team: { name: string; country: Pick<Country, 'id' | 'name' | 'continent'> } };
}

export interface ListSort<T> {
	value: string;
	label: string;
	/** The direction the sort starts with. */
	usual: Direction;
	/** Ascending order. Without it, the Team name. */
	compare?: (a: T, b: T) => number;
}

const compareText = (a: string, b: string) =>
	a.localeCompare(b, undefined, { sensitivity: 'base' });

/** The search, Country filter, sort and URL rules of the Collection and the Wishlist. */
export function listView<T extends Listed>(options: {
	sorts: ListSort<T>[];
	defaultSort: string;
	/** The text the search looks in. */
	searched: (item: T) => string;
}) {
	const { sorts, defaultSort, searched } = options;
	const compareTeam = (a: T, b: T) => compareText(a.kit.team.name, b.kit.team.name);
	const findSort = (value: string | null) => sorts.find((s) => s.value === value);
	const sortFor = (value: string | null) => findSort(value) ?? findSort(defaultSort)!;
	const usualDirection = (sort: string) => sortFor(sort).usual;

	// Only the Countries of the items.
	const countryGroups = (items: T[]) => {
		const present = new Map(items.map((i) => [i.kit.team.country.id, i.kit.team.country]));
		return continents
			.map((continent) => ({
				label: continent.label,
				options: [...present.values()]
					.filter((c) => c.continent === continent.value)
					.sort((a, b) => compareText(a.name, b.name))
					.map((c) => ({ value: String(c.id), label: c.name }))
			}))
			.filter((group) => group.options.length > 0);
	};

	return {
		sorts,
		usualDirection,
		countryGroups,

		/** The first state, from the URL. A value the list does not know is ignored. */
		read(params: Pick<URLSearchParams, 'get' | 'getAll'>, items: T[]): ListState {
			const sort = sortFor(params.get('sort'));
			const direction = params.get('direction');
			const present = new Set(items.map((i) => String(i.kit.team.country.id)));
			return {
				search: params.get('search') ?? '',
				countries: params.getAll('country').filter((id) => present.has(id)),
				sort: sort.value,
				direction: direction === 'asc' || direction === 'desc' ? direction : sort.usual
			};
		},

		apply(items: T[], { search, countries, sort, direction }: ListState): T[] {
			const query = search.trim().toLocaleLowerCase();
			const compare = sortFor(sort).compare ?? compareTeam;
			const order = direction === 'asc' ? 1 : -1;
			return items
				.filter(
					(i) =>
						(!query || searched(i).toLocaleLowerCase().includes(query)) &&
						(countries.length === 0 || countries.includes(String(i.kit.team.country.id)))
				)
				.sort((a, b) => compare(a, b) * order || compareTeam(a, b) || b.id - a.id);
		},

		/** The URL values of a state. An empty value is a default. */
		urlValues({ search, countries, sort, direction }: ListState) {
			return {
				search: search.trim(),
				country: countries,
				sort: sort === defaultSort ? '' : sort,
				direction: direction === usualDirection(sort) ? '' : direction
			};
		}
	};
}
