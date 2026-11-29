import koala from '@universe/universe/koala.svg?url';

/** Nico's mark (packages/universe/COMPONENTS.md). Footer only. */
export function Koala({ size = 20, label = '' }: { size?: number; label?: string }) {
	return <img src={koala} width={size} height={size} alt={label} />;
}
