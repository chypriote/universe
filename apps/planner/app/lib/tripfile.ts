import { TripError, parseTrip, serialize, type Region, type Trip } from '@universe/planner-engine';
import { answerLabel, type Lang } from './texts';

/** Read a Saved trip file for this Region. The message names the first answer that no longer fits. */
export function importTrip(
	region: Region,
	text: string,
	lang: Lang
): { trip: Trip; message?: string } | { error: string } {
	try {
		const { trip, stoppedAt } = parseTrip(region, text);
		return stoppedAt
			? {
					trip,
					message: `The file stopped at Decision ${stoppedAt.step + 1}: "${answerLabel(region, stoppedAt.answer, lang)}" no longer fits. Choose again from here.`
				}
			: { trip };
	} catch (error) {
		if (error instanceof TripError) return { error: error.message };
		throw error;
	}
}

export const exportTrip = (trip: Trip): string => serialize(trip);
export const exportName = (trip: Trip) => `planner-${trip.regionId}.json`;
