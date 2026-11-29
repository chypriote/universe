import type { Mode } from './schema';

const EPSILON = 1e-9;

/** Half days a Transfer takes: car up to 1 h 30 none, up to 4 h one; train and plane up to 3 h one; longer a Day (two). */
export function transferHalfDays(mode: Mode, hours: number): number {
	if (mode === 'car') return hours <= 1.5 + EPSILON ? 0 : hours <= 4 + EPSILON ? 1 : 2;
	return hours <= 3 + EPSILON ? 1 : 2;
}

/** Half days a visit takes: 4 hours of visit is one. */
export function visitHalfDays(hours: number): number {
	return Math.max(0, Math.ceil(hours / 4 - EPSILON));
}

/**
 * Lay items end to end in route order. A full Day (two Half days or more) starts in a morning, so a
 * lone Half day before it is free time. `end` is the length in Half days; Days = end / 2.
 */
export function pack(lengths: number[]): { starts: number[]; end: number } {
	const starts: number[] = [];
	let cursor = 0;
	for (const length of lengths) {
		if (length >= 2 && cursor % 2 === 1) cursor += 1;
		starts.push(cursor);
		cursor += length;
	}
	return { starts, end: cursor };
}
