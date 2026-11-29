import { useEffect, useMemo, useState } from 'react';
import {
	answer,
	configure,
	gatesKey,
	goBack,
	remove,
	replay,
	view,
	type Configuration,
	type Famous,
	type Fix,
	type Interest,
	type OptionView,
	type Region,
	type Trip,
	INTERESTS
} from '@universe/planner-engine';
import { cloudflareContext } from '../context';
import { loadRegion } from '../lib/regions';
import { loadLang, loadTrip, saveLang, saveTrip } from '../lib/storage';
import { ItineraryView } from '../components/Itinerary';
import { PdfButton } from '../components/PdfButton';
import { RouteMap } from '../components/RouteMap';
import { TripFile } from '../components/TripFile';
import { Places } from '../components/Places';
import { answerLabel, areaName, daysByArea, nameOf, pick, textFor, type Lang } from '../lib/texts';
import type { Route } from './+types/plan';

export async function loader({ params, context }: Route.LoaderArgs) {
	const region = await loadRegion(params.id, context.get(cloudflareContext).env.FILES);
	if (!region) throw new Response('Unknown Region', { status: 404 });
	return { region };
}

export function meta({ loaderData }: Route.MetaArgs) {
	return [{ title: loaderData ? `${loaderData.region.name.en} - Planner` : 'Planner' }];
}

export default function Plan({ loaderData }: Route.ComponentProps) {
	return <Planner region={loaderData.region} />;
}

function Planner({ region }: { region: Region }) {
	const [trip, setTrip] = useState<Trip | null>(null);
	const [lang, setLang] = useState<Lang>('en');
	const [notice, setNotice] = useState('');
	const [preview, setPreview] = useState<Fix | null>(null);
	const current = useMemo(() => (trip ? view(region, trip) : null), [region, trip]);

	useEffect(() => {
		setTrip(loadTrip(localStorage, region.id));
		setLang(loadLang(localStorage));
	}, [region.id]);

	if (!trip || !current) return <p>Loading</p>;

	const update = (next: Trip) => {
		setTrip(next);
		saveTrip(localStorage, next);
		setNotice('');
	};
	const run = (change: (current: Trip) => Trip) => {
		try {
			update(change(trip));
		} catch (error) {
			setNotice(error instanceof Error ? error.message : 'This change did not work');
		}
	};
	const changeLang = (next: Lang) => {
		setLang(next);
		saveLang(localStorage, next);
	};

	return (
		<main>
			<header>
				<a href="/">Planner</a>
				<h1>{pick(region.name, lang)}</h1>
				<label>
					Language{' '}
					<select value={lang} onChange={(e) => changeLang(e.target.value as Lang)}>
						<option value="en">English</option>
						<option value="local">{region.localLanguage}</option>
					</select>
				</label>
			</header>
			{notice && <p role="alert">{notice}</p>}
			<ConfigurationForm
				region={region}
				trip={trip}
				lang={lang}
				onChange={(change) => run((t) => configure(region, t, change))}
			/>
			<Walk region={region} trip={trip} lang={lang} run={run} setNotice={setNotice} />
			<ItineraryView
				region={region}
				trip={trip}
				view={current}
				lang={lang}
				run={run}
				onPreview={setPreview}
			/>
			<RouteMap
				region={region}
				trip={trip}
				itinerary={preview ? preview.after : current.itinerary}
				compare={preview ? preview.before : undefined}
				lang={lang}
				onRemove={(id) => run((t) => remove(region, t, id))}
			/>
			<PdfButton region={region} trip={trip} view={current} lang={lang} />
			<TripFile
				region={region}
				trip={trip}
				lang={lang}
				onImport={(imported, message) => {
					update(imported);
					setNotice(message ?? '');
				}}
				onError={setNotice}
			/>
			<Places region={region} trip={trip} itinerary={current.itinerary} lang={lang} run={run} />
		</main>
	);
}

function ConfigurationForm(props: {
	region: Region;
	trip: Trip;
	lang: Lang;
	onChange: (change: Partial<Configuration>) => void;
}) {
	const { region, trip, lang, onChange } = props;
	const config = trip.configuration;
	const famous = region.places.filter((place) => place.famous);
	const length = config.tripLength;
	const setLength = (key: 'min' | 'max', value: string) => {
		const next = { min: length?.min ?? 0, max: length?.max ?? 0, [key]: Number(value) };
		onChange({ tripLength: value === '' && !length ? undefined : next });
	};
	return (
		<details open={trip.answers.length === 0}>
			<summary>Configuration (every question can be skipped)</summary>
			<fieldset>
				<legend>Is this your first time here?</legend>
				{[
					['yes', true],
					['no', false]
				].map(([label, value]) => (
					<label key={String(label)}>
						<input
							type="radio"
							name="first-time"
							checked={config.firstTime === value}
							onChange={() => onChange({ firstTime: value as boolean })}
						/>{' '}
						{label}
					</label>
				))}
				<button type="button" onClick={() => onChange({ firstTime: undefined })}>
					Skip
				</button>
			</fieldset>
			<fieldset>
				<legend>What do you like?</legend>
				{INTERESTS.map((interest) => (
					<label key={interest}>
						<input
							type="checkbox"
							checked={config.interests.includes(interest)}
							onChange={(e) =>
								onChange({
									interests: e.target.checked
										? [...config.interests, interest as Interest]
										: config.interests.filter((i) => i !== interest)
								})
							}
						/>{' '}
						{interest}
					</label>
				))}
			</fieldset>
			<fieldset>
				<legend>Trip length in Days</legend>
				<label>
					From{' '}
					<input
						type="number"
						min={0}
						value={length?.min ?? ''}
						onChange={(e) => setLength('min', e.target.value)}
					/>
				</label>{' '}
				<label>
					to{' '}
					<input
						type="number"
						min={0}
						value={length?.max ?? ''}
						onChange={(e) => setLength('max', e.target.value)}
					/>
				</label>
				<button type="button" onClick={() => onChange({ tripLength: undefined })}>
					Skip
				</button>
			</fieldset>
			<fieldset>
				<legend>Start date</legend>
				<input
					type="date"
					value={config.startDate ?? ''}
					onChange={(e) => onChange({ startDate: e.target.value || undefined })}
				/>
			</fieldset>
			{famous.length > 0 && (
				<fieldset>
					<legend>Famous sights of {pick(region.name, lang)}</legend>
					{famous.map((place) => (
						<label key={place.id} style={{ display: 'block' }}>
							{pick(place.name, lang)}{' '}
							<select
								value={config.famous[place.id] ?? 'open'}
								onChange={(e) =>
									onChange({
										famous: { ...config.famous, [place.id]: e.target.value as Famous }
									})
								}
							>
								<option value="must">Must see</option>
								<option value="open">Open</option>
								<option value="excluded">Not for me</option>
							</select>
						</label>
					))}
				</fieldset>
			)}
		</details>
	);
}

function Walk(props: {
	region: Region;
	trip: Trip;
	lang: Lang;
	run: (change: (trip: Trip) => Trip) => void;
	setNotice: (text: string) => void;
}) {
	const { region, trip, lang, run, setNotice } = props;
	const current = view(region, trip);
	const decision = current.decision;
	const max = trip.configuration.tripLength?.max;
	const days = current.itinerary.halfDays / 2;

	const doReplay = () => {
		const result = replay(region, trip);
		run(() => result.trip);
		if (result.stoppedAt) setNotice('An earlier answer no longer fits here. Choose again.');
	};

	return (
		<section>
			<Gauge region={region} view={current} lang={lang} max={max} days={days} />
			{trip.later.length > 0 && (
				<p>
					{trip.later.length} earlier answer{trip.later.length === 1 ? '' : 's'} waiting.{' '}
					<button type="button" onClick={doReplay}>
						Replay them
					</button>
				</p>
			)}
			{current.history.length > 0 && (
				<ol>
					{current.history.map(({ step, answer: key }) => (
						<li key={step}>
							{answerLabel(region, key, lang)}{' '}
							<button type="button" onClick={() => run((t) => goBack(region, t, step))}>
								Go back here
							</button>
						</li>
					))}
				</ol>
			)}
			{current.complete && (
				<p>
					Trip complete: {days} Days, Score {current.score}.
				</p>
			)}
			{decision?.kind === 'gates' && (
				<Gates
					region={region}
					lang={lang}
					arrivals={decision.arrivals}
					exits={decision.exits}
					previous={decision.previous}
					onPick={(arrival, exit) => run((t) => answer(region, t, gatesKey(arrival, exit)))}
				/>
			)}
			{decision && decision.kind !== 'gates' && (
				<div>
					<h2>
						{decision.kind === 'stay' ? 'Where to stay in ' : 'Where to go from '}
						{nameOf(region, decision.hub, lang)}
					</h2>
					{decision.options.map((option) => (
						<Option
							key={option.key}
							region={region}
							option={option}
							lang={lang}
							marked={decision.previous === option.key}
							onPick={() => run((t) => answer(region, t, option.key))}
						/>
					))}
				</div>
			)}
		</section>
	);
}

function Gauge(props: {
	region: Region;
	view: ReturnType<typeof view>;
	lang: Lang;
	max?: number;
	days: number;
}) {
	const { region, view: current, lang, max, days } = props;
	return (
		<div>
			<p>
				Days: {days}
				{max !== undefined && ` of ${max}`}. Score {current.score}.
			</p>
			<ul>
				{daysByArea(region, current.itinerary).map(({ area, days: count }) => (
					<li key={area}>
						{areaName(region, area, lang)}: {count}
					</li>
				))}
			</ul>
			{max !== undefined && <progress value={days} max={max} />}
		</div>
	);
}

function Gates(props: {
	region: Region;
	lang: Lang;
	arrivals: string[];
	exits: Record<string, string[]>;
	previous?: string;
	onPick: (arrival: string, exit: string) => void;
}) {
	const { region, lang, arrivals, exits, previous, onPick } = props;
	const [saved] = (previous ?? '').split('>');
	const [arrival, setArrival] = useState(saved || arrivals[0]);
	const options = exits[arrival] ?? [];
	const [exit, setExit] = useState(previous?.split('>')[1] ?? '');
	const chosen = options.includes(exit) ? exit : options[0];
	return (
		<div>
			<h2>Arrival and exit</h2>
			<label>
				Arrive in{' '}
				<select value={arrival} onChange={(e) => setArrival(e.target.value)}>
					{arrivals.map((id) => (
						<option key={id} value={id}>
							{nameOf(region, id, lang)}
						</option>
					))}
				</select>
			</label>{' '}
			<label>
				Leave from{' '}
				<select value={chosen} onChange={(e) => setExit(e.target.value)}>
					{options.map((id) => (
						<option key={id} value={id}>
							{nameOf(region, id, lang)}
						</option>
					))}
				</select>
			</label>{' '}
			<button type="button" disabled={!chosen} onClick={() => onPick(arrival, chosen)}>
				Start
			</button>
		</div>
	);
}

function Option(props: {
	region: Region;
	option: OptionView;
	lang: Lang;
	marked: boolean;
	onPick: () => void;
}) {
	const { region, option, lang, marked, onPick } = props;
	const { title, body } = textFor(region, option, lang);
	if (option.kind === 'finish')
		return (
			<article>
				<button type="button" onClick={onPick}>
					{title}
				</button>
			</article>
		);
	const place = (id: string) => nameOf(region, id, lang);
	return (
		<article>
			<h3>
				{title}
				{marked && ' (your earlier answer)'}
			</h3>
			{body && <p>{body}</p>}
			{option.losesMustSee.length > 0 && (
				<p role="alert">Misses a must see: {option.losesMustSee.map(place).join(', ')}</p>
			)}
			<p>
				{option.days} Days. Score {option.scoreChange >= 0 ? '+' : ''}
				{option.scoreChange}.{' '}
				{option.shortestTrip === undefined
					? 'No full trip after this.'
					: `Shortest full trip after this: ${option.shortestTrip} Days.`}
			</p>
			{option.gains.length > 0 && (
				<ul aria-label="Gains">
					{option.gains.map((gain) => (
						<li key={gain.place}>
							+ {place(gain.place)}
							{gain.rating !== undefined && ` (${gain.rating})`}{' '}
							{gain.note !== 'later' && gain.note}
							{gain.flag && ` ${gain.flag}`}
						</li>
					))}
				</ul>
			)}
			{option.misses.length > 0 && (
				<ul aria-label="Misses">
					{option.misses.map((miss) => (
						<li key={miss.place}>
							- {miss.mustSee && 'Must see: '}
							{place(miss.place)}
							{miss.rating !== undefined && ` (${miss.rating})`}{' '}
							{miss.note !== 'later' && miss.note}
						</li>
					))}
				</ul>
			)}
			<button type="button" onClick={onPick}>
				Choose
			</button>
		</article>
	);
}
