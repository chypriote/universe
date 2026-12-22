import { describe, expect, it } from 'vitest';
import { scrollToReveal } from '../src/lib/client/strip';

const view = { left: 100, right: 500 };

describe('scrollToReveal', () => {
	it('does not scroll an item that is already inside the view', () => {
		expect(scrollToReveal({ left: 120, right: 200 }, view)).toBe(0);
	});

	it('scrolls left by the distance an item hangs off the left edge', () => {
		expect(scrollToReveal({ left: 70, right: 150 }, view)).toBe(-30);
	});

	it('scrolls right by the distance an item hangs off the right edge', () => {
		expect(scrollToReveal({ left: 460, right: 540 }, view)).toBe(40);
	});

	it('scrolls an item that is wider than the view so its left edge shows', () => {
		expect(scrollToReveal({ left: 50, right: 600 }, view)).toBe(-50);
	});
});
