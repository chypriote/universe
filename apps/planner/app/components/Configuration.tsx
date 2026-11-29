import { useEffect, useState } from 'react';
import {
	INTERESTS,
	ratingOf,
	type Configuration,
	type Famous,
	type Interest,
	type Region,
	type Trip
} from '@universe/planner-engine';
import { areaName, nameOf, pick, type Lang } from '../lib/texts';
import { Photo } from './Photo';

export type Step = 'trip' | 'sights' | 'rate' | 'plan';

const STEPS: [Step, string][] = [
	['trip', 'Your trip'],
	['sights', 'Famous sights'],
	['rate', 'Rate the Places'],
	['plan', 'Arrival and exit']
];
const INTEREST: Record<Interest, string> = {
	nature: 'Nature',
	history: 'History',
	modern: 'Modern city',
	show: 'Show'
};
const RATING = ['Not for me', 'If it is on the way', 'I want to see it', 'Do not miss'];
const FAMOUS: [Famous, string][] = [
	['must', 'Must see'],
	['open', 'Maybe'],
	['excluded', 'Not for me']
];

/** Trip length choices, as a range of Days around each number of weeks. */
const LENGTHS = [1, 2, 3, 4].map((weeks) => ({
	label: `${weeks} week${weeks === 1 ? '' : 's'}`,
	min: weeks * 7 - 2,
	max: weeks * 7 + 2
}));

export function Steps({ current }: { current: Step }) {
	return (
		<ol className="steps">
			{STEPS.map(([step, label], index) => (
				<li key={step} aria-current={step === current ? 'step' : undefined}>
					<i>{index + 1}</i>
					{label}
				</li>
			))}
		</ol>
	);
}

type Props = {
	region: Region;
	trip: Trip;
	lang: Lang;
	onChange: (change: Partial<Configuration>) => void;
	go: (step: Step) => void;
};

/** Step 1: the questions about the Visitor. */
export function TripQuestions({ trip, onChange, go }: Props) {
	const config = trip.configuration;
	const length = config.tripLength;
	const preset = LENGTHS.find((l) => l.min === length?.min && l.max === length?.max);
	const [exact, setExact] = useState(length !== undefined && !preset);
	const setLength = (key: 'min' | 'max', value: string) => {
		const next = { min: length?.min ?? 0, max: length?.max ?? 0, [key]: Number(value) };
		onChange({ tripLength: next.min === 0 && next.max === 0 ? undefined : next });
	};
	return (
		<>
			<Steps current="trip" />
			<div>
				<h1>Your trip</h1>
				<p className="muted">You can change the answers at any time.</p>
			</div>
			<div>
				<fieldset className="question">
					<legend>Is this your first time here?</legend>
					<div className="seg">
						{(
							[
								['Yes', true],
								['No', false]
							] as const
						).map(([label, value]) => (
							<button
								key={label}
								type="button"
								aria-pressed={config.firstTime === value}
								onClick={() =>
									onChange({ firstTime: config.firstTime === value ? undefined : value })
								}
							>
								{label}
							</button>
						))}
					</div>
				</fieldset>
				<fieldset className="question">
					<legend>What do you like?</legend>
					<div className="seg">
						{INTERESTS.map((interest) => {
							const on = config.interests.includes(interest);
							return (
								<button
									key={interest}
									type="button"
									aria-pressed={on}
									onClick={() =>
										onChange({
											interests: on
												? config.interests.filter((i) => i !== interest)
												: [...config.interests, interest]
										})
									}
								>
									{INTEREST[interest]}
								</button>
							);
						})}
					</div>
				</fieldset>
				<fieldset className="question">
					<legend>How long is your trip?</legend>
					<div className="seg">
						{LENGTHS.map(({ label, min, max }) => (
							<button
								key={label}
								type="button"
								aria-pressed={!exact && preset?.label === label}
								onClick={() => {
									setExact(false);
									onChange({
										tripLength: !exact && preset?.label === label ? undefined : { min, max }
									});
								}}
							>
								{label}
							</button>
						))}
						<button type="button" aria-pressed={exact} onClick={() => setExact(!exact)}>
							Exact Days
						</button>
					</div>
					{exact && (
						<p className="row exact">
							<label>
								From{' '}
								<input
									className="field"
									type="number"
									min={0}
									value={length?.min || ''}
									onChange={(e) => setLength('min', e.target.value)}
								/>
							</label>
							<label>
								to{' '}
								<input
									className="field"
									type="number"
									min={0}
									value={length?.max || ''}
									onChange={(e) => setLength('max', e.target.value)}
								/>{' '}
								Days
							</label>
						</p>
					)}
				</fieldset>
				<div className="question">
					<label className="name" htmlFor="start-date">
						Start date
					</label>
					<input
						id="start-date"
						className="field"
						type="date"
						value={config.startDate ?? ''}
						onChange={(e) => onChange({ startDate: e.target.value || undefined })}
					/>
				</div>
			</div>
			<div className="row">
				<span className="grow" />
				<button type="button" className="btn" onClick={() => go('sights')}>
					Skip these questions
				</button>
				<button type="button" className="btn btn-primary" onClick={() => go('sights')}>
					Next: Famous sights
				</button>
			</div>
		</>
	);
}

/** Step 2: the Famous sights of the Region, with photos. */
export function FamousSights({ region, trip, lang, onChange, go }: Props) {
	const famous = trip.configuration.famous;
	const other = lang === 'en' ? 'local' : 'en';
	return (
		<>
			<Steps current="sights" />
			<div className="row">
				<div className="grow">
					<h1>Famous sights of {pick(region.name, lang)}</h1>
				</div>
				<button type="button" className="btn" onClick={() => go('trip')}>
					Back
				</button>
				<button type="button" className="btn" onClick={() => go('rate')}>
					Skip
				</button>
				<button type="button" className="btn btn-primary" onClick={() => go('rate')}>
					Next: rate the Places
				</button>
			</div>
			<div className="sights">
				{region.places
					.filter((place) => place.famous)
					.map((place) => (
						<article key={place.id} className="card sight">
							<Photo region={region} places={[place.id]} />
							<div className="body">
								<h3>
									{pick(place.name, lang)}{' '}
									{place.name.en !== place.name.local && (
										<span className="muted">{pick(place.name, other)}</span>
									)}
								</h3>
								<p className="muted">{pick(place.summary, lang)}</p>
								<div className="seg" role="group" aria-label={pick(place.name, lang)}>
									{FAMOUS.map(([value, label]) => (
										<button
											key={value}
											type="button"
											aria-pressed={(famous[place.id] ?? 'open') === value}
											onClick={() => onChange({ famous: { ...famous, [place.id]: value } })}
										>
											{label}
										</button>
									))}
								</div>
							</div>
						</article>
					))}
			</div>
			<ul className="legend muted">
				<li>
					<b>Must see</b>: every Itinerary includes it.
				</li>
				<li>
					<b>Maybe</b>: the Decisions settle it.
				</li>
				<li>
					<b>Not for me</b>: the planner does not add it by choice.
				</li>
			</ul>
		</>
	);
}

/** Step 3: the Visitor rates the Places one by one. A Place left alone keeps its Suggested rating. */
export function RatePlaces(props: {
	region: Region;
	trip: Trip;
	lang: Lang;
	go: (step: Step) => void;
	onRate: (place: string, value: number) => void;
}) {
	const { region, trip, lang, go, onRate } = props;
	const places = region.places.filter((place) => !place.city);
	const [at, setAt] = useState(0);
	const place = places[at];
	const other = lang === 'en' ? 'local' : 'en';
	const next = () => (at + 1 < places.length ? setAt(at + 1) : go('plan'));
	const choose = (value: number) => {
		onRate(place.id, value);
		next();
	};
	useEffect(() => {
		const onKey = (event: KeyboardEvent) => {
			if (['1', '2', '3', '4'].includes(event.key)) choose(Number(event.key));
		};
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	});
	if (!place) return null;
	const rated = ratingOf(region, trip, place.id);
	return (
		<>
			<Steps current="rate" />
			<div className="row">
				<div className="grow">
					<h1>Rate the Places</h1>
					<p className="muted">
						Your Ratings decide which Places the planner prefers. You can stop at any time: a Place
						without your Rating keeps the suggested one.
					</p>
				</div>
				<button type="button" className="btn" onClick={() => go('plan')}>
					Use the suggested Ratings
				</button>
			</div>
			<article className="card rate">
				<Photo region={region} places={[place.id]} />
				<div className="body">
					<p className="label">
						{areaName(region, place.area ?? '', lang)} · Place {at + 1} of {places.length}
					</p>
					<h2>
						{pick(place.name, lang)}{' '}
						{place.name.en !== place.name.local && (
							<span className="muted">{pick(place.name, other)}</span>
						)}
					</h2>
					<p>{pick(place.summary, lang)}</p>
					{pick(place.tips, lang) && <p className="muted">Tips: {pick(place.tips, lang)}</p>}
					<div className="rate-values" role="group" aria-label="Rating">
						{RATING.map((label, index) => (
							<button
								key={label}
								type="button"
								className={rated.suggested && rated.value === index + 1 ? 'btn suggested' : 'btn'}
								aria-pressed={trip.ratings[place.id] === index + 1}
								onClick={() => choose(index + 1)}
							>
								<b>{index + 1}</b> {label}
								{rated.suggested && rated.value === index + 1 && (
									<span className="muted"> (suggested)</span>
								)}
							</button>
						))}
					</div>
					<div className="row">
						<button
							type="button"
							className="btn"
							onClick={() => (at > 0 ? setAt(at - 1) : go('sights'))}
						>
							Back
						</button>
						<span className="grow" />
						<span className="muted">Keys 1 to 4 also rate.</span>
						<button type="button" className="btn" onClick={next}>
							Skip this Place
						</button>
					</div>
				</div>
			</article>
			<progress className="rate-progress" value={at + 1} max={places.length} />
		</>
	);
}

/** One question of step 4: a photo card per Place, of which one is chosen. */
function GateCards(props: {
	title: string;
	name: string;
	region: Region;
	lang: Lang;
	ids: string[];
	value: string;
	onChange: (id: string) => void;
}) {
	const { title, name, region, lang, ids, value, onChange } = props;
	const other = lang === 'en' ? 'local' : 'en';
	return (
		<fieldset className="gates">
			<legend>{title}</legend>
			<div className="gate-cards">
				{ids.map((id) => (
					<label key={id} className="card gate">
						<Photo region={region} places={[id]} />
						<span className="body">
							<input
								type="radio"
								name={name}
								checked={id === value}
								onChange={() => onChange(id)}
							/>
							<b>{nameOf(region, id, lang)}</b>
							{nameOf(region, id, other) !== nameOf(region, id, lang) && (
								<span className="muted">{nameOf(region, id, other)}</span>
							)}
						</span>
					</label>
				))}
			</div>
		</fieldset>
	);
}

/** Step 4: the first Decision, where the trip starts and ends. */
export function Gates(props: {
	region: Region;
	lang: Lang;
	arrivals: string[];
	exits: Record<string, string[]>;
	previous?: string;
	onBack: () => void;
	onPick: (arrival: string, exit: string) => void;
}) {
	const { region, lang, arrivals, exits, previous, onBack, onPick } = props;
	const [saved] = (previous ?? '').split('>');
	const [arrival, setArrival] = useState(saved || arrivals[0]);
	const options = exits[arrival] ?? [];
	const [exit, setExit] = useState(previous?.split('>')[1] ?? '');
	const chosen = options.includes(exit) ? exit : options[0];
	return (
		<>
			<Steps current="plan" />
			<h1>Arrival and exit</h1>
			<GateCards
				title="Arrive in"
				name="arrival"
				region={region}
				lang={lang}
				ids={arrivals}
				value={arrival}
				onChange={setArrival}
			/>
			<GateCards
				title="Leave from"
				name="exit"
				region={region}
				lang={lang}
				ids={options}
				value={chosen}
				onChange={setExit}
			/>
			<div className="row">
				<span className="grow" />
				<button type="button" className="btn" onClick={onBack}>
					Back
				</button>
				<button
					type="button"
					className="btn btn-primary"
					disabled={!chosen}
					onClick={() => onPick(arrival, chosen)}
				>
					Start
				</button>
			</div>
		</>
	);
}
