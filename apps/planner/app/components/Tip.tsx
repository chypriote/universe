import type { ReactNode } from 'react';

/** An icon with a tooltip on hover and keyboard focus. `label` is also its accessible name. */
export function Tip({
	label,
	tone,
	children
}: {
	label: string;
	tone?: 'warn';
	children: ReactNode;
}) {
	return (
		<span className={`tip${tone ? ` tip-${tone}` : ''}`} role="img" aria-label={label} tabIndex={0}>
			{children}
			<span className="tip-text" aria-hidden="true">
				{label}
			</span>
		</span>
	);
}

const ICON = {
	width: 16,
	height: 16,
	viewBox: '0 0 24 24',
	fill: 'none',
	stroke: 'currentColor',
	strokeWidth: 2,
	strokeLinecap: 'round',
	strokeLinejoin: 'round',
	'aria-hidden': true
} as const;

/** Information you can skip. */
export function InfoIcon({ label }: { label: string }) {
	return (
		<Tip label={label}>
			<svg {...ICON}>
				<circle cx="12" cy="12" r="9" />
				<path d="M12 11v6M12 7.5v.01" />
			</svg>
		</Tip>
	);
}

/** A warning: act now or lose it. */
export function WarnIcon({ label }: { label: string }) {
	return (
		<Tip label={label} tone="warn">
			<svg {...ICON}>
				<path d="M12 3.5l9.5 16.5h-19z" />
				<path d="M12 10v4.5M12 17.5v.01" />
			</svg>
		</Tip>
	);
}
