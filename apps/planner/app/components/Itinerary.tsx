import { useMemo } from 'react';
import {
	applyFix,
	fixes,
	putBack,
	remove,
	type Fix,
	type Item,
	type Region,
	type Trip,
	type View
} from '@universe/planner-engine';
import { nameOf, pick, type Lang } from '../lib/texts';

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

function lineOf(region: Region, item: Item, lang: Lang): string {
	const name = (id: string) => nameOf(region, id, lang);
	return item.kind === 'transfer'
		? `${item.mode} ${name(item.from)} to ${name(item.to)} (${item.hours} h)`
		: name(item.place);
}

function fixLabel(region: Region, fix: Fix, lang: Lang): string {
	const place = fix.place ? nameOf(region, fix.place, lang) : '';
	return {
		add: `Add ${place}`,
		avoid: `Avoid ${place}`,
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
	/** Show a Fix's route on the map before the Visitor uses it. */
	onPreview?: (fix: Fix | null) => void;
}) {
	const { region, trip, view, lang, run, onPreview } = props;
	const { itinerary } = view;
	const name = (id: string) => nameOf(region, id, lang);
	const length = trip.configuration.tripLength;
	const days = itinerary.halfDays / 2;
	const available = useMemo(
		() => (view.complete ? fixes(region, trip) : []),
		[region, trip, view.complete]
	);
	// A Stay or Way text goes above the first Day that holds one of its items.
	const textAbove = new Map<number, string[]>();
	for (const segment of itinerary.segments) {
		const first = itinerary.days.find((day) => day.items.includes(segment.items[0]));
		const text = pick(region.texts[segment.textKey], lang);
		if (first && text) textAbove.set(first.number, [...(textAbove.get(first.number) ?? []), text]);
	}

	return (
		<section>
			<h2>Itinerary</h2>
			<p>
				{plural(days, 'Day')}
				{length && ` (Trip length ${length.min} to ${length.max})`}. Score {view.score}.
			</p>
			{view.warnings.map((warning) => (
				<p key={warning.place} role="alert">
					You excluded {name(warning.place)}, but this trip keeps it.
				</p>
			))}
			<ol>
				{itinerary.days.map((day) => (
					<li key={day.number}>
						{textAbove.get(day.number)?.map((text) => (
							<p key={text}>{text}</p>
						))}
						<strong>
							Day {day.number}
							{day.date && ` (${day.date})`}
						</strong>
						: {day.items.map((item) => lineOf(region, item, lang)).join(', ')}. Sleep in{' '}
						{name(day.sleeps)}.
						{view.flags
							.filter((flag) => flag.day === day.number)
							.map((flag) => (
								<p key={flag.place + flag.level} role="alert">
									{name(flag.place)} is {flag.level} on this Day.
									{flag.text && ` ${pick(flag.text, lang)}`}
								</p>
							))}
					</li>
				))}
			</ol>
			{view.bestPeriod && (
				<p>
					Best period to start: {view.bestPeriod.from} to {view.bestPeriod.to}.
					{view.bestPeriod.closed.length > 0 &&
						` Closed on the best dates: ${view.bestPeriod.closed.map(name).join(', ')}.`}
				</p>
			)}
			<h3>Places on the route</h3>
			<ul>
				{itinerary.places.map((id) => (
					<li key={id}>
						{name(id)}{' '}
						<button type="button" onClick={() => run((t) => remove(region, t, id))}>
							Remove
						</button>
					</li>
				))}
			</ul>
			{trip.removed.length > 0 && (
				<>
					<h3>Removed</h3>
					<ul>
						{trip.removed.map((id) => (
							<li key={id}>
								{name(id)}{' '}
								<button type="button" onClick={() => run((t) => putBack(region, t, id))}>
									Put back
								</button>
							</li>
						))}
					</ul>
				</>
			)}
			{available.length > 0 && (
				<>
					<h3>Fixes</h3>
					<ul>
						{available.map((fix, at) => (
							<li key={`${fix.kind}${fix.place ?? ''}${at}`}>
								{fixLabel(region, fix, lang)}: {fix.days >= 0 ? '+' : ''}
								{fix.days} Days
								{fix.gained.length > 0 && `, gains ${fix.gained.map(name).join(', ')}`}
								{fix.lost.length > 0 && `, loses ${fix.lost.map(name).join(', ')}`}
								{fix.changed > 0 && `, ${plural(fix.changed, 'Decision')} changed`}{' '}
								{onPreview && (
									<button type="button" onClick={() => onPreview(fix)}>
										Show on map
									</button>
								)}{' '}
								<button
									type="button"
									onClick={() => {
										onPreview?.(null);
										run((t) => applyFix(region, t, fix));
									}}
								>
									Use
								</button>
							</li>
						))}
					</ul>
				</>
			)}
		</section>
	);
}
