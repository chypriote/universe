import { describe, expect, it } from 'vitest';
import { parseRegion, type Region } from '@universe/planner-engine';
import toy from '../../../packages/planner-engine/test/toy/region.json';
import { homeCard } from '../app/lib/regions';

const region: Region = parseRegion(toy);
const photo = { url: '/photos/toy/first/cover.jpg', credit: 'Someone' };

function withPhotos(placeIndex: number) {
	const places = region.places.map((place, index) => ({
		...place,
		photos: index === placeIndex ? [photo] : []
	}));
	return { ...region, places };
}

describe('homeCard', () => {
	it('shows the English and local names of the Region', () => {
		const card = homeCard({ ...region, name: { en: 'Hexi Corridor', local: '青甘大环线' } });
		expect(card).toMatchObject({ id: region.id, name: 'Hexi Corridor', local: '青甘大环线' });
	});

	it('uses the first photo of the Region in place order', () => {
		const card = homeCard(withPhotos(1));
		expect(card.photo).toEqual(photo);
	});

	it('has no photo when no Place has one', () => {
		expect(homeCard(region).photo).toBeUndefined();
	});
});
