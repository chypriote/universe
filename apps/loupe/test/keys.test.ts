import { describe, expect, it } from 'vitest';
import { leavesKeyToControl } from '../src/lib/client/keys';

const inside = { closest: () => ({}) };
const outside = { closest: () => null };

describe('leavesKeyToControl', () => {
	it('leaves Enter to a focused button or link', () => {
		expect(leavesKeyToControl('Enter', inside)).toBe(true);
	});

	it('leaves Space to a focused button or link', () => {
		expect(leavesKeyToControl(' ', inside)).toBe(true);
	});

	it('keeps Enter and Space for the page when no control has focus', () => {
		expect(leavesKeyToControl('Enter', outside)).toBe(false);
		expect(leavesKeyToControl(' ', outside)).toBe(false);
	});

	it('does not touch other keys on a control', () => {
		expect(leavesKeyToControl('k', inside)).toBe(false);
	});
});
