/** Stars: the global Score divided by 2, rounded up (1 to 5). */
export function starsFor(globalScore: number): number {
	return Math.ceil(globalScore / 2);
}
