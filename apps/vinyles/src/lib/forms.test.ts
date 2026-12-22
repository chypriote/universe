import { describe, expect, it, vi } from 'vitest';
import { emptyAcquisition, toAcquisitionInput } from './forms';

// SvelteKit's virtual modules do not exist in the test runtime.
vi.mock('$app/forms', () => ({}));
vi.mock('$app/navigation', () => ({}));

const gift = (date: string) =>
	toAcquisitionInput({ ...emptyAcquisition(), kind: 'gift' as const, date });

describe('toAcquisitionInput date', () => {
	const message = 'Date must be a real date, like 2024-05-12';
	it('refuses a year alone', () => {
		expect(gift('2024')).toBe(message);
	});
	it('refuses a wrong date', () => {
		expect(gift('2024-02-31')).toBe(message);
		expect(gift('12/05/2024')).toBe(message);
	});
	it('accepts a correct date', () => {
		expect(gift('2024-05-12')).toEqual({ kind: 'gift', date: '2024-05-12', giver: null });
	});
});
