/**
 * True when a key press belongs to a focused button or link, not to the page's key bar.
 * Enter and Space then activate that control, so the page must not also act on them.
 */
export function leavesKeyToControl(
	key: string,
	target: { closest(selector: string): unknown } | null
): boolean {
	if (key !== 'Enter' && key !== ' ') return false;
	return Boolean(target?.closest('button, a, [role="button"]'));
}
