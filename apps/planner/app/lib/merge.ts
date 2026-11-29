import type { Region, Text } from '@universe/planner-engine';

type Place = Region['places'][number];
type Photo = Place['photos'][number];

/** The Owner's changes to one Region, as saved in R2 (planner ADR 0001). */
export type Edits = {
	texts?: Record<string, Text>;
	places?: Record<string, { summary?: Text; tips?: Text; extra?: Place['extra'] }>;
	photos?: Record<string, Photo[]>;
};

/**
 * Layer the texts: an Owner edit wins over a written text in `texts.json`. A Key the Tree no
 * longer has drops its text and edit, and a gone Place drops its edit and photos.
 */
export function mergeRegion(region: Region, written: Record<string, Text>, edits: Edits): Region {
	const keys = new Set([
		...region.tree.stays.map((stay) => stay.textKey),
		...region.tree.ways.map((way) => way.key)
	]);
	const texts: Record<string, Text> = {};
	for (const layer of [written, edits.texts ?? {}])
		for (const [key, text] of Object.entries(layer)) if (keys.has(key)) texts[key] = text;
	const places = region.places.map((place) => {
		const edit = edits.places?.[place.id];
		const photos = edits.photos?.[place.id];
		return {
			...place,
			...(edit?.summary && { summary: edit.summary }),
			...(edit?.tips && { tips: edit.tips }),
			...(edit?.extra && { extra: edit.extra }),
			...(photos && photos.length > 0 && { photos })
		};
	});
	return { ...region, texts, places };
}
