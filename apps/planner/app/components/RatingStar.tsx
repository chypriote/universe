import { RATING } from './Configuration';
import { Tip } from './Tip';

/** Clip widths that fill 0, 1/3, 2/3 and all of the star's area, left to right. */
const FILLED = [0, 9.7, 14.3, 24];

/** A Rating from 1 to 4 as one star: empty, a third, two thirds, full. */
export function RatingStar({ rating }: { rating: number }) {
	const level = Math.min(4, Math.max(1, rating));
	const id = `star-${level}`;
	return (
		<Tip label={`Rating ${level} of 4: ${RATING[level - 1]}`}>
			<svg className="rating-star" viewBox="0 0 24 24" aria-hidden="true">
				<defs>
					<clipPath id={id}>
						<rect x="0" y="0" width={FILLED[level - 1]} height="24" />
					</clipPath>
				</defs>
				<path
					d="M12 2.5l2.9 6.2 6.8.8-5 4.7 1.3 6.7L12 17.5 6 20.9l1.3-6.7-5-4.7 6.8-.8z"
					fill="none"
					stroke="currentColor"
					strokeWidth="1.8"
					strokeLinejoin="round"
				/>
				<path
					d="M12 2.5l2.9 6.2 6.8.8-5 4.7 1.3 6.7L12 17.5 6 20.9l1.3-6.7-5-4.7 6.8-.8z"
					fill="currentColor"
					clipPath={`url(#${id})`}
				/>
			</svg>
		</Tip>
	);
}
