const EPSILON = 1e-9;

/** The daytime of a Day: 8:30 to 18:00 on a travel Day, 9:30 to 19:00 on another. */
export const DAYTIME_HOURS = 9.5;
/** Kept in each Day for meals, check-ins and waits. */
export const BREAK_HOURS = 1.5;
/** Visits and Transfers fill the rest of the daytime, in route order. */
export const DAY_HOURS = DAYTIME_HOURS - BREAK_HOURS;
export const HALF_DAY_HOURS = DAY_HOURS / 2;
/** After the daytime, 19:00 to 22:00 holds one evening Place. */
export const EVENING_HOURS = 3;

/** Half days that a number of daytime hours takes, rounded up once at the end. */
export function halfDaysOf(hours: number): number {
	return Math.max(0, Math.ceil(hours / HALF_DAY_HOURS - EPSILON));
}
