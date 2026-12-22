import { describe, expect, it } from 'vitest';
import { pressesFocusedControl } from '../src/lib/client/keys';

const element = (tagName: string) => ({ tagName }) as unknown as EventTarget;

describe('the Batch keys on a focused control', () => {
	it('leaves Enter and Space to a focused button or link', () => {
		expect(pressesFocusedControl(element('BUTTON'), 'Enter')).toBe(true);
		expect(pressesFocusedControl(element('BUTTON'), ' ')).toBe(true);
		expect(pressesFocusedControl(element('A'), 'Enter')).toBe(true);
	});

	it('keeps the keys for the page when nothing or another element has focus', () => {
		expect(pressesFocusedControl(element('BODY'), 'Enter')).toBe(false);
		expect(pressesFocusedControl(null, ' ')).toBe(false);
		expect(pressesFocusedControl(element('BUTTON'), 'k')).toBe(false);
		expect(pressesFocusedControl(element('BUTTON'), 'ArrowRight')).toBe(false);
	});
});
