import { describe, expect, it } from 'vitest';
import { optionColor } from '../app/components/leaflet';

describe('Option colours on the map', () => {
	it('gives each of nine Options its own colour', () => {
		const colours = Array.from({ length: 9 }, (_, index) => optionColor(index));
		expect(new Set(colours).size).toBe(9);
	});
});
