import { describe, expect, it } from 'vitest';
import {
	baseRating,
	bestTransfer,
	pack,
	parseResearch,
	transferHalfDays,
	visitHalfDays
} from '../src';
import { toyResearch } from './toy';

describe('Half days', () => {
	it('counts car, train and plane Transfers by their own thresholds', () => {
		expect([1.5, 1.6, 4, 4.1].map((h) => transferHalfDays('car', h))).toEqual([0, 1, 1, 2]);
		expect([0.5, 3, 3.1].map((h) => transferHalfDays('train', h))).toEqual([1, 1, 2]);
		expect([3, 3.5].map((h) => transferHalfDays('plane', h))).toEqual([1, 2]);
	});

	it('counts four hours of visit as one Half day', () => {
		expect([0, 1, 4, 4.5, 8].map(visitHalfDays)).toEqual([0, 1, 1, 2, 2]);
	});

	it('starts a full Day in a morning and leaves a lone Half day free', () => {
		expect(pack([1, 1, 2])).toEqual({ starts: [0, 1, 2], end: 4 });
		expect(pack([1, 2])).toEqual({ starts: [0, 2], end: 4 });
		expect(pack([2, 1])).toEqual({ starts: [0, 2], end: 3 });
	});
});

describe('bestTransfer', () => {
	const research = parseResearch(toyResearch);

	it('takes the quickest mode in Half days', () => {
		expect(bestTransfer(research.transfers, 'harbor', 'inland-town')).toMatchObject({
			mode: 'train',
			halfDays: 1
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
