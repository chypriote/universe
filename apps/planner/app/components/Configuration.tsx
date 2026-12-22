import { useEffect, useRef, useState } from 'react';
import {
	INTERESTS,
	gatesKey,
	gatesOf,
	ratingOf,
	type Configuration,
	type Famous,
	type Interest,
	type Region,
	type Trip
} from '@universe/planner-engine';
import { areaName, langTag, nameOf, pick, type Lang } from '../lib/texts';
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
export const RATING = ['Not for me', 'If it is on the way', 'I want to see it', 'Do not miss'];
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

/** The steps of the Configuration. A step before the current one is done; each one is a link. */
export function Steps(props: { region: Region; current: Step; go: (step: Step) => void }) {
	const { region, current, go } = props;
	// A Region with one Gate has no Arrival and exit step to show.
	const steps = STEPS.filter(([step]) => step !== 'plan' || region.tree.gates.length > 1);
	const at = steps.findIndex(([step]) => step === current);
	return (
		<ol className="steps">
			{steps.map(([step, label], index) => (
				<li key={step}>
					<button
						type="button"
						className={index < at ? 'done' : undefined}
						aria-current={step === current ? 'step' : undefined}
						onClick={() => go(step)}
					>
						<i>{index + 1}</i>
						{label}
					</button>
				</li>
			))}
		</ol>
	);
}

/**
 * The top of each Configuration page: the steps, the title, and Back, Skip and Next. Each button
 * has its own fixed place, so none moves from one step to the next.
 */
function Head(props: {
	region: Region;
	current: Step;
	title: string;
	go: (step: Step) => void;
	back?: Step;
	skip?: Step;
	next?: Step;
	nextLabel?: string;
	onNext?: () => void;
}) {
	const { region, current, title, go, back, skip, next, nextLabel = 'Next', onNext } = props;
	const heading = useRef<HTMLHeadingElement>(null);
	// Each step mounts its own Head, so focus lands on the new title after a step change.
	useEffect(() => heading.current?.focus(), []);
	return (
		<>
			<Steps region={region} current={current} go={go} />
			<div className="row">
				<h1 className="grow" ref={heading} tabIndex={-1}>
					{title}
				</h1>
				<div className="step-nav">
					{back && (
						<button type="button" className="btn back" onClick={() => go(back)}>
							Back
						</button>
					)}
					{skip && (
						<button type="button" className="btn skip" onClick={() => go(skip)}>
							Skip
						</button>
					)}
					<button
						type="button"
						className="btn btn-primary next"
						disabled={!next && !onNext}
						onClick={onNext ?? (() => go(next!))}
					>
						{nextLabel}
					</button>
				</div>
			</div>
		</>
	);
}

/** Lucide icons (ISC): a plane that lands, a plane that takes off. */
const PLANE = {
	arrival:
		'M3.77 10.77 2 9l2-4.5 1.1.55c.55.28.9.84.9 1.45s.35 1.17.9 1.45L8 8.5l3-6 1.05.53a2 2 0 0 1 1.09 1.52l.72 5.4a2 2 0 0 0 1.09 1.52l4.4 2.2c.42.22.78.55 1.01.96l.6 1.03c.49.88-.06 1.98-1.06 2.1l-1.18.15c-.47.06-.95-.02-1.37-.24L4.29 11.15a2 2 0 0 1-.52-.38Z',
	exit: 'M6.36 17.4 4 17l-2-4 1.1-.55a2 2 0 0 1 1.8 0l.17.1a2 2 0 0 0 1.8 0L8 12 5 6l.9-.45a2 2 0 0 1 2.09.2l4.02 3a2 2 0 0 0 2.1.2l4.19-2.06a2.41 2.41 0 0 1 1.73-.17L21 7a1.4 1.4 0 0 1 .87 1.99l-.38.76c-.23.46-.6.84-1.07 1.08L7.58 17.2a2 2 0 0 1-1.22.18Z'
};

type Props = {
	region: Region;
	trip: Trip;
	lang: Lang;
	onChange: (change: Partial<Configuration>) => void;
	go: (step: Step) => void;
};

const NO_DAYS = { min: 0, max: 0 };

/** Step 1: the questions about the Visitor. */
export function TripQuestions({ region, trip, onChange, go }: Props) {
	const config = trip.configuration;
	const length = config.tripLength;
	const preset = LENGTHS.find((l) => l.min === length?.min && l.max === length?.max);
	const [exact, setExact] = useState(length !== undefined && !preset);
	// The exact Days as typed: half-typed numbers are often not a range yet, and only a range is kept.
	const [typed, setTyped] = useState(length ?? NO_DAYS);
	const isRange = ({ min, max }: typeof NO_DAYS) => min >= 0 && max > 0 && min <= max;
	const setLength = (key: 'min' | 'max', value: string) => {
		const next = { ...typed, [key]: Number(value) };
		setTyped(next);
		onChange({ tripLength: isRange(next) ? next : undefined });
	};
	return (
		<>
			<Head region={region} current="trip" title="Your trip" go={go} skip="sights" next="sights" />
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
									const next = !exact && preset?.label === label ? undefined : { min, max };
									setExact(false);
									setTyped(next ?? NO_DAYS);
									onChange({ tripLength: next });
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
									value={typed.min || ''}
									onChange={(e) => setLength('min', e.target.value)}
								/>
							</label>
							<label>
								to{' '}
								<input
									className="field"
									type="number"
									min={0}
									value={typed.max || ''}
									onChange={(e) => setLength('max', e.target.value)}
								/>{' '}
								Days
							</label>
							{typed.min > 0 && !isRange(typed) && (
								<span className="muted">Fill in the most Days too, {typed.min} or more.</span>
							)}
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
			<p className="muted small">You can change the answers at any time.</p>
		</>
	);
}

/** Step 2: the Famous sights of the Region, with photos. */
export function FamousSights({ region, trip, lang, onChange, go }: Props) {
	const famous = trip.configuration.famous;
	const other = lang === 'en' ? 'local' : 'en';
	return (
		<>
			<Head
				region={region}
				current="sights"
				title={`Famous sights of ${pick(region.name, lang)}`}
				go={go}
				back="trip"
				skip="rate"
				next="rate"
			/>
			<div className="sights">
				{region.places
					.filter((place) => place.famous)
					.map((place) => (
						<article key={place.id} className="card sight">
							<Photo region={region} places={[place.id]} />
							<div className="body">
								<h2>
									<span lang={langTag(region, lang)}>{pick(place.name, lang)}</span>{' '}
									{place.name.en !== place.name.local && (
										<span className="muted" lang={langTag(region, other)}>
											{pick(place.name, other)}
										</span>
									)}
								</h2>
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
	const [asking, setAsking] = useState(false);
	const place = places[at];
	const question = useRef<HTMLHeadingElement>(null);
	const warning = useRef<HTMLDivElement>(null);
	const unrated = places.filter((p) => trip.ratings[p.id] === undefined).length;
	// Each Place is a new question: focus its name. The warning takes focus when it opens.
	useEffect(() => question.current?.focus(), [at]);
	useEffect(() => {
		if (asking) warning.current?.focus();
	}, [asking]);
	const other = lang === 'en' ? 'local' : 'en';
	const next = () => (at + 1 < places.length ? setAt(at + 1) : go('plan'));
	const choose = (value: number) => {
		onRate(place.id, value);
		next();
	};
	useEffect(() => {
		const onKey = (event: KeyboardEvent) => {
			if (!asking && ['1', '2', '3', '4'].includes(event.key)) choose(Number(event.key));
		};
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	});
	if (!place) return null;
	const rated = ratingOf(region, trip, place.id);
	return (
		<>
			<Head
				region={region}
				current="rate"
				title="Choose where you want to go"
				go={go}
				back="sights"
				skip="plan"
				onNext={() => (unrated > 0 ? setAsking(true) : go('plan'))}
			/>
			{asking && (
				<div
					ref={warning}
					tabIndex={-1}
					className="card confirm"
					role="alertdialog"
					aria-labelledby="confirm-title"
				>
					<p id="confirm-title">
						<b>
							{unrated} of {places.length} Places {unrated === 1 ? 'is' : 'are'} not rated.
						</b>{' '}
						They keep the suggested Rating.
					</p>
					<div className="row">
						<button type="button" className="btn btn-primary" onClick={() => go('plan')}>
							Go on
						</button>
						<button type="button" className="btn" onClick={() => setAsking(false)}>
							Keep rating
						</button>
					</div>
				</div>
			)}
			<article className="card rate">
				<Photo region={region} places={[place.id]} />
				<div className="body">
					<p className="label">
						{areaName(region, place.area ?? '', lang)} · Place {at + 1} of {places.length}
					</p>
					<div>
						<h2 ref={question} tabIndex={-1} lang={langTag(region, lang)}>
							{pick(place.name, lang)}
						</h2>
						{place.name.en !== place.name.local && (
							<p className="muted" lang={langTag(region, other)}>
								{pick(place.name, other)}
							</p>
						)}
					</div>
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
						<button type="button" className="btn" disabled={at === 0} onClick={() => setAt(at - 1)}>
							Previous
						</button>
						<span className="grow" />
						<span className="muted">Keys 1 to 4 also rate.</span>
						<button type="button" className="btn" onClick={next}>
							Skip
						</button>
					</div>
				</div>
			</article>
			<progress className="rate-progress" value={at + 1} max={places.length} />
			<p className="muted small">
				Your Ratings decide which Places the planner prefers. You can stop at any time: a Place
				without your Rating keeps the suggested one.
			</p>
		</>
	);
}

/** One question of step 4: a photo card per Place, of which one is chosen. */
function GateCards(props: {
	title: string;
	name: 'arrival' | 'exit';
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
			<legend>
				<svg viewBox="0 0 24 24" aria-hidden="true">
					<path d="M2 22h20" />
					<path d={PLANE[name]} />
				</svg>
				{title}
			</legend>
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
							<b lang={langTag(region, lang)}>{nameOf(region, id, lang)}</b>
							{nameOf(region, id, other) !== nameOf(region, id, lang) && (
								<span className="muted" lang={langTag(region, other)}>
									{nameOf(region, id, other)}
								</span>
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
	losesMustSee: Record<string, string[]>;
	previous?: string;
	go: (step: Step) => void;
	onPick: (arrival: string, exit: string) => void;
}) {
	const { region, lang, arrivals, exits, losesMustSee, previous, go, onPick } = props;
	const before = gatesOf(previous);
	const [arrival, setArrival] = useState(before?.arrival ?? arrivals[0]);
	const options = exits[arrival] ?? [];
	const [exit, setExit] = useState(before?.exit ?? '');
	const chosen = options.includes(exit) ? exit : options[0];
	const lost = chosen ? (losesMustSee[gatesKey(arrival, chosen)] ?? []) : [];
	const name = (id: string) => nameOf(region, id, lang);
	return (
		<>
			<Head
				region={region}
				current="plan"
				title="Arrival and exit"
				go={go}
				back="rate"
				nextLabel="Start"
				onNext={chosen ? () => onPick(arrival, chosen) : undefined}
			/>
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
			{lost.length > 0 && (
				<p role="alert" className="notice">
					A trip from {name(arrival)} to {name(chosen)} misses a must see:{' '}
					{lost.map(name).join(', ')}
				</p>
			)}
		</>
	);
}
