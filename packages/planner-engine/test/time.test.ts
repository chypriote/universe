import { describe, expect, it } from 'vitest';
import { baseRating, bestTransfer, halfDaysOf, parseResearch } from '../src';
import { toyResearch } from './toy';

describe('Half days', () => {
	it('counts 4 hours, half of the hours a Day fills, as one Half day, rounded up past a 0.5 hour tolerance', () => {
		expect([0, 1, 4, 4.5, 4.6, 8, 12].map(halfDaysOf)).toEqual([0, 1, 1, 1, 2, 2, 3]);
	});
});

describe('bestTransfer', () => {
	const research = parseResearch(toyResearch);

	it('takes the quickest mode', () => {
		expect(bestTransfer(research.transfers, 'harbor', 'inland-town')).toMatchObject({
			mode: 'train',
			hours: 3
		});
	});

	it('uses the same row for the way back unless the way back has its own', () => {
		expect(bestTransfer(research.transfers, 'lighthouse', 'harbor')).toMatchObject({ hours: 0.5 });
		expect(bestTransfer(research.transfers, 'peak-city', 'harbor')).toMatchObject({
			mode: 'car',
			hours: 11
		});
	});

	it('returns nothing when no row links the two', () => {
		expect(bestTransfer(research.transfers, 'canyon', 'harbor')).toBeUndefined();
	});
});

describe('baseRating', () => {
	const research = parseResearch(toyResearch);

	it('keeps a Place own value and gives a City none', () => {
		expect(baseRating(research, 'lighthouse')).toBe(3);
		expect(baseRating(research, 'harbor')).toBeUndefined();
	});

	it('scales the guides listing a Place against the most any Place has', () => {
		expect(baseRating(research, 'mountain-pass')).toBe(4);
		expect(baseRating(research, 'canyon')).toBe(3);
	});
});
