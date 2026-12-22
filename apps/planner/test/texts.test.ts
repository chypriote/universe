import { describe, expect, it } from 'vitest';
import type { DayTransfer, Region } from '@universe/planner-engine';
import { daysText, transferLine } from '../app/lib/texts';

const region = {
	places: [
		{ id: 'kashgar', name: { en: 'Kashgar', local: '喀什' } },
		{ id: 'baisha', name: { en: 'Baisha Lake', local: '白沙湖' } }
	]
} as unknown as Region;

const transfer = (mode: DayTransfer['mode']): DayTransfer =>
	({ from: 'kashgar', to: 'baisha', mode, hours: 2.5 }) as DayTransfer;

describe('Day count wording', () => {
	it('uses the singular for one Day', () => {
		expect(daysText(1)).toBe('1 Day');
	});

	it('uses the plural for other counts', () => {
		expect(daysText(0)).toBe('0 Days');
		expect(daysText(2)).toBe('2 Days');
	});
});

describe('Transfer line', () => {
	it('starts with a capital letter', () => {
		expect(transferLine(region, transfer('car'), 'en')).toBe('Car Kashgar to Baisha Lake (2.5 h)');
	});

	it('capitalises every mode', () => {
		expect(transferLine(region, transfer('train'), 'en')).toMatch(/^Train /);
		expect(transferLine(region, transfer('plane'), 'en')).toMatch(/^Plane /);
	});
});
