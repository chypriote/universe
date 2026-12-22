/**
 * How far to scroll a strip so that an item sits fully inside its visible span.
 * Returns 0 when the item already fits, else the signed distance to add to `scrollLeft`.
 */
export function scrollToReveal(
	item: { left: number; right: number },
	view: { left: number; right: number }
): number {
	if (item.left < view.left) return item.left - view.left;
	if (item.right > view.right) return item.right - view.right;
	return 0;
}
