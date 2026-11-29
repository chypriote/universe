import type { Region } from '@universe/planner-engine';
import { coverOf } from '../lib/places';

/** The cover photo of the first of these Places that has one, or an empty block. */
export function Photo({ region, places }: { region: Region; places: string[] }) {
	const photo = coverOf(region, places);
	return photo ? (
		<img src={photo.url} alt="" title={photo.credit} loading="lazy" />
	) : (
		<div className="no-photo" />
	);
}
