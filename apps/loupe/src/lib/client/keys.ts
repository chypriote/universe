/**
 * True when Enter or Space would press the focused button or link, so the Batch keys must not take them.
 */
export function pressesFocusedControl(target: EventTarget | null, key: string): boolean {
	const tag = (target as Partial<Element> | null)?.tagName;
	return (key === 'Enter' || key === ' ') && (tag === 'BUTTON' || tag === 'A');
}
