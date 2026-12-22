import { rate, ratingOf, type Itinerary, type Region, type Trip } from '@universe/planner-engine';
import { placesByArea, timingText } from '../lib/places';
import { areaName, langTag, pick, type Lang } from '../lib/texts';

export function Places(props: {
	region: Region;
	trip: Trip;
	itinerary: Itinerary;
	lang: Lang;
	run: (change: (trip: Trip) => Trip) => void;
}) {
	const { region, trip, itinerary, lang, run } = props;
	return (
		<section className="card panel">
			<h2>Places</h2>
			{placesByArea(region, itinerary).map(({ area, places }) => (
				<div key={area}>
					<h3 className="label" lang={langTag(region, lang)}>
						{areaName(region, area, lang)}
					</h3>
					{places.map((place) => {
						const rated = ratingOf(region, trip, place.id);
						const timing = timingText(region, place.id, lang);
						return (
							<details key={place.id} className="place">
								<summary>
									<span lang={langTag(region, lang)}>{pick(place.name, lang)}</span>{' '}
									{rated.value !== undefined &&
										`${rated.value}${rated.suggested ? ' (suggested)' : ''}`}
								</summary>
								{!place.city && (
									<p className="row">
										Rating{' '}
										<span className="seg">
											{[1, 2, 3, 4].map((value) => (
												<button
													key={value}
													type="button"
													aria-pressed={trip.ratings[place.id] === value}
													onClick={() => run((t) => rate(region, t, place.id, value))}
												>
													{value}
												</button>
											))}
										</span>
										<button
											type="button"
											className="btn btn-small"
											onClick={() => run((t) => rate(region, t, place.id, undefined))}
										>
											Suggested
										</button>
									</p>
								)}
								{pick(place.summary, lang) && <p>{pick(place.summary, lang)}</p>}
								{pick(place.tips, lang) && <p>Tips: {pick(place.tips, lang)}</p>}
								{place.extra.map((entry) => (
									<p key={entry.label.en}>
										{pick(entry.label, lang)}: {pick(entry.text, lang)}
									</p>
								))}
								{timing.map((line) => (
									<p key={line}>{line}</p>
								))}
								{place.photos.map((photo) => (
									<figure key={photo.url}>
										<img src={photo.url} alt={pick(place.name, lang)} loading="lazy" width={320} />
										<figcaption>{photo.credit}</figcaption>
									</figure>
								))}
							</details>
						);
					})}
				</div>
			))}
		</section>
	);
}
