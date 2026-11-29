const EPSILON = 1e-9;

/** Visits and Transfers fill Days in hours: a Half day is 4 hours, a Day is 8. */
export const HALF_DAY_HOURS = 4;
export const DAY_HOURS = 2 * HALF_DAY_HOURS;

/** Half days that a number of hours takes, rounded up once at the end. */
export function halfDaysOf(hours: number): number {
	return Math.max(0, Math.ceil(hours / HALF_DAY_HOURS - EPSILON));
}
