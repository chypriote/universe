const EPSILON = 1e-9;

/** Visits and Transfers fill the daytime of Days in hours: 8:30 to 18:00 or 9:30 to 19:00. */
export const DAY_HOURS = 9.5;
export const HALF_DAY_HOURS = DAY_HOURS / 2;
/** After the daytime, 19:00 to 22:00 holds one evening Place. */
export const EVENING_HOURS = 3;

/** Half days that a number of daytime hours takes, rounded up once at the end. */
export function halfDaysOf(hours: number): number {
	return Math.max(0, Math.ceil(hours / HALF_DAY_HOURS - EPSILON));
}
