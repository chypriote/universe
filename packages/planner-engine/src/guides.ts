import type { Guide, Place } from './schema';

/**
 * Where a Route guide sleeps after each of its Days. At the Day's last Place when the next Day starts
 * there. Otherwise in the Day's last City: a Place after it is a Day trip. A Day with no City is a Day
 * trip from the City of the night before when the next Day with a City comes back to it; otherwise
 * the guide sleeps at the Day's last Place.
 */
export function guideNights(places: Pick<Place, 'id' | 'city'>[], guide: Guide): string[] {
	const cities = new Set(places.filter((place) => place.city).map((place) => place.id));
	const hasCity = (ids: string[]) => ids.some((id) => cities.has(id));
	const nights: string[] = [];
	guide.days.forEach((day, index) => {
		const last = day.places.at(-1)!;
		const city = day.places.filter((id) => cities.has(id)).at(-1);
		const before = nights.at(-1);
		if (guide.days[index + 1]?.places[0] === last) nights.push(last);
		else if (city) nights.push(city);
		else {
			const next = guide.days.slice(index + 1).find((later) => hasCity(later.places));
			const back = before && cities.has(before) && (!next || next.places.includes(before));
			nights.push(back ? before : last);
		}
	});
	return nights;
}
