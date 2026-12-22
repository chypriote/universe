import type { Region, Text } from '@universe/planner-engine';
import { mergeRegion, type Edits } from './merge';
import { coverOf } from './places';

type Source = { regions: Record<string, Region>; texts: Record<string, Record<string, Text>> };

const idOf = (path: string) => path.split('/').at(-2)!;
const byRegion = <T>(files: Record<string, { default: T }>) =>
	Object.fromEntries(Object.entries(files).map(([path, file]) => [idOf(path), file.default]));

/** The Regions in the repo. */
const source: Source = {
	regions: byRegion<Region>({
		...import.meta.glob('../../regions/*/region.json', { eager: true }),
		// The engine's toy Region is for tests and local work, never for the live site.
		...(import.meta.env.DEV
			? import.meta.glob('../../../../packages/planner-engine/test/toy/region.json', {
					eager: true
				})
			: {})
	}),
	texts: byRegion<Record<string, Text>>(
		import.meta.glob('../../regions/*/texts.json', { eager: true })
	)
};

export const regionIds = (from: Source = source) => Object.keys(from.regions);

export async function readEdits(files: Pick<R2Bucket, 'get'>, id: string): Promise<Edits> {
	return (await (await files.get(`edits/${id}.json`))?.json<Edits>()) ?? {};
}

/** One public Region: the repo file, its written texts, then the Owner's edits from R2. */
export async function loadRegion(
	id: string,
	files: Pick<R2Bucket, 'get'>,
	from: Source = source
): Promise<Region | null> {
	const region = from.regions[id];
	if (!region) return null;
	return mergeRegion(region, from.texts[id] ?? {}, await readEdits(files, id));
}

/** What the home page shows for one Region: its names and the first photo of its Places. */
export function homeCard(region: Region) {
	const photo = coverOf(
		region,
		region.places.map((place) => place.id)
	);
	return { id: region.id, name: region.name.en, local: region.name.local, photo };
}
