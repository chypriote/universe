import { describe, expect, it } from 'vitest';
import { scrollBehavior } from './scroll-behavior';

describe('scrollBehavior', () => {
	it('scrolls smoothly when reduced motion is off', () => {
		expect(scrollBehavior(false)).toBe('smooth');
	});

	it('jumps when reduced motion is on', () => {
		expect(scrollBehavior(true)).toBe('auto');
	});
});
