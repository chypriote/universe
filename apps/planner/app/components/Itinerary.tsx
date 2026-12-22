import { useMemo, useState } from 'react';
import {
	applyFix,
	daysOf,
	fixes,
	putBack,
	remove,
	type Fix,
	type Region,
	type Trip,
	type View
} from '@universe/planner-engine';
import {
	areaName,
	dayDate,
	dayLabel,
	daysByArea,
	list,
	nameOf,
	langTag,
	pick,
	transferLine,
	warningText,
	type Lang
} from '../lib/texts';
import { Photo } from './Photo';
import { RouteMap } from './RouteMap';

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

function fixLabel(region: Region, fix: Fix, lang: Lang): string {
	const place = fix.place ? nameOf(region, fix.place, lang) : '';
	return {
		add: `Add ${place}`,
		avoid: `Avoid ${list((fix.avoids ?? []).map((id) => nameOf(region, id, lang)))}`,
		remove: `Remove ${place}`,
		shorter: 'Make the trip shorter',
		longer: 'Make the trip longer'
	}[fix.kind];
}

export function ItineraryView(props: {
	region: Region;
	trip: Trip;
	view: View;
	lang: Lang;
	run: (change: (trip: Trip) => Trip) => void;
	onConfigure?: () => void;
}) {
	const { region, trip, view, lang, run, onConfigure } = props;
	const { itinerary } = view;
	const [selected, setSelected] = useState(1);
	const [preview, setPreview] = useState<Fix | null>(null);
	const name = (id: string) => nameOf(region, id, lang);
	const available = useMemo(
		() => (view.complete ? fixes(region, trip) : []),
		[region, trip, view.complete]
	);
	const day = itinerary.days.find((d) => d.number === selected) ?? itinerary.days[0];
	const focus = useMemo(() => (day ? [...day.places, day.sleeps] : []), [day]);
	// A Stay or Way text goes with the first Day that holds one of its items.
	const texts = day
		? itinerary.segments
				.filter(
					(segment) =>
						itinerary.days.find((d) => d.items.includes(segment.items[0]))?.number === day.number
				)
				.map((segment) => pick(region.texts[segment.textKey], lang))
				.filter(Boolean)
		: [];
	const transfers = day ? day.transfers : [];
	const length = trip.configuration.tripLength;
	const days = daysOf(itinerary.halfDays);
	const short = length && view.complete && days < length.min ? Math.ceil(length.min - days) : 0;
	const hasFixes = available.length > 0 || trip.removed.length > 0;

	return (
		<>
			<div className="row">
				<h1 className="grow">Itinerary</h1>
				<span className="muted">
					{plural(daysOf(itinerary.halfDays), 'Day')} · Score {view.score}
					{daysByArea(region, itinerary).map(
						({ area, days }) => ` · ${areaName(region, area, lang)} ${days}`
					)}
				</span>
			</div>
			{view.warnings.map((warning) => (
				<p key={warning.place} role="alert" className="notice">
					{warningText(region, trip, warning, lang)}
				</p>
			))}
			{short > 0 && (
				<p className="notice">
					This trip has {plural(days, 'Day')}. The Trip length is {length?.min} to {length?.max}{' '}
					Days, so {plural(short, 'Day')} are left.
					{onConfigure && (
						<>
							{' '}
							<button type="button" className="link" onClick={onConfigure}>
								Change the Trip length
							</button>
						</>
					)}
				</p>
			)}
			{view.bestPeriod && (
				<p>
					Best period to start: {view.bestPeriod.from} to {view.bestPeriod.to}.
					{view.bestPeriod.closed.length > 0 &&
						` Closed on the best dates: ${view.bestPeriod.closed.map(name).join(', ')}.`}
				</p>
			)}
			<div className={hasFixes ? 'itinerary' : 'itinerary itinerary-full'}>
				<div className="map-wrap">
					<RouteMap
						region={region}
						trip={trip}
						itinerary={preview ? preview.after : itinerary}
						compare={preview ? preview.before : undefined}
						focus={preview ? undefined : focus}
						lang={lang}
						onRemove={(id) => run((t) => remove(region, t, id))}
					/>
					{day && (
						<article className="card day-card">
							<Photo region={region} places={focus} />
							<div className="body">
								<span className="muted">
									<b>Day {day.number}</b>
									{day.date && ` · ${dayDate(day.date)}`}
								</span>
								<h2>
									{day.places.length > 0
										? day.places.map((id, at) => (
												<span key={id} className="day-place" lang={langTag(region, lang)}>
													{at > 0 && ', '}
													{name(id)}
													<button
														type="button"
														className="btn btn-small day-remove"
														aria-label={`Remove ${name(id)}`}
														onClick={() => run((t) => remove(region, t, id))}
													>
														×
													</button>
												</span>
											))
										: dayLabel(region, day, lang)}
								</h2>
								{transfers.map((transfer) => (
									<p key={transferLine(region, transfer, lang)} className="muted">
										{transferLine(region, transfer, lang)}
									</p>
								))}
								{texts.map((text) => (
									<p key={text}>{text}</p>
								))}
								{view.flags
									.filter((flag) => flag.day === day.number)
									.map((flag) => (
										<p key={flag.place + flag.level} role="alert">
											<span className="tag">{flag.level}</span> {name(flag.place)}
											{flag.text && `: ${pick(flag.text, lang)}`}
										</p>
									))}
								<p className="muted">Sleep in {name(day.sleeps)}.</p>
							</div>
						</article>
					)}
				</div>
				{hasFixes && (
					<aside className="fixes">
						{available.length > 0 && <h2>Fixes</h2>}
						{available.map((fix, at) => (
							<div key={`${fix.kind}${fix.place ?? ''}${at}`} className="card fix">
								<b>{fixLabel(region, fix, lang)}</b>
								<span className="muted">
									{fix.days >= 0 ? '+' : '−'}
									{plural(Math.abs(fix.days), 'Day')}.
									{fix.gained.length > 0 && ` Gains ${fix.gained.map(name).join(', ')}.`}
									{fix.lost.length > 0 && ` Loses ${fix.lost.map(name).join(', ')}.`}
									{fix.changed > 0 && ` ${plural(fix.changed, 'Decision')} changed.`}
								</span>
								{fix.skipsMustSee.length > 0 && (
									<p role="alert" className="notice">
										Skips a must see: {fix.skipsMustSee.map(name).join(', ')}
									</p>
								)}
								<div className="row">
									<button
										type="button"
										className="btn btn-small"
										aria-pressed={preview === fix}
										onClick={() => setPreview(preview === fix ? null : fix)}
									>
										Show on map
									</button>
									<button
										type="button"
										className="btn btn-small btn-primary"
										onClick={() => {
											setPreview(null);
											run((t) => applyFix(region, t, fix));
										}}
									>
										Use
									</button>
								</div>
							</div>
						))}
						{trip.removed.length > 0 && (
							<>
								<span className="label">Removed Places</span>
								<ul className="plain-list">
									{trip.removed.map((id) => (
										<li key={id} className="row">
											<span className="grow">{name(id)}</span>
											<button
												type="button"
												className="btn btn-small"
												onClick={() => run((t) => putBack(region, t, id))}
											>
												Put back
											</button>
										</li>
									))}
								</ul>
							</>
						)}
					</aside>
				)}
			</div>
			<p className="muted">
				Solid line: car. Dashed: train. Dotted: plane. Numbers: nights. Hollow dots: rated Places
				the route misses.
			</p>
			<div className="strip" role="group" aria-label="Days">
				{itinerary.days.map((d) => (
					<button
						key={d.number}
						type="button"
						className="card day"
						aria-pressed={d.number === day?.number}
						onClick={() => {
							setPreview(null);
							setSelected(d.number);
						}}
					>
						<Photo region={region} places={[...d.places, d.sleeps]} />
						<span>
							<b>Day {d.number}</b>
							{dayLabel(region, d, lang)}
						</span>
					</button>
				))}
			</div>
		</>
	);
}
