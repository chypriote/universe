import { useEffect, useMemo, useState } from 'react';
import {
	answer,
	configure,
	daysOf,
	gatesKey,
	goBack,
	rate,
	replay,
	view,
	type Region,
	type Trip
} from '@universe/planner-engine';
import { cloudflareContext } from '../context';
import { loadRegion } from '../lib/regions';
import { loadLang, loadTrip, saveLang, saveTrip } from '../lib/storage';
import {
	FamousSights,
	Gates,
	RatePlaces,
	TripQuestions,
	type Step
} from '../components/Configuration';
import { DebugState } from '../components/DebugState';
import { Decision } from '../components/Decision';
import { Frame } from '../components/Frame';
import { ItineraryView } from '../components/Itinerary';
import { PdfButton } from '../components/PdfButton';
import { TripFile } from '../components/TripFile';
import { Places } from '../components/Places';
import { shareMeta } from '../lib/share';
import { answerLabel, langTag, pick, type Lang } from '../lib/texts';
import type { Route } from './+types/plan';

export async function loader({ params, request, context }: Route.LoaderArgs) {
	const region = await loadRegion(params.id, context.get(cloudflareContext).env.FILES);
	if (!region) throw new Response('Unknown Region', { status: 404 });
	return { region, origin: new URL(request.url).origin, path: `/plan/${params.id}` };
}

export function meta({ loaderData }: Route.MetaArgs) {
	if (!loaderData) return [{ title: 'Planner' }];
	const { region, origin, path } = loaderData;
	return shareMeta({
		title: `${region.name.en} - Planner`,
		description: `Plan a day-by-day trip through ${region.name.en} on a map.`,
		origin,
		path
	});
}

export default function Plan({ loaderData }: Route.ComponentProps) {
	return <Planner region={loaderData.region} />;
}

function Planner({ region }: { region: Region }) {
	const [trip, setTrip] = useState<Trip | null>(null);
	const [lang, setLang] = useState<Lang>('en');
	const [notice, setNotice] = useState('');
	const [step, setStep] = useState<Step>('plan');
	const current = useMemo(() => (trip ? view(region, trip) : null), [region, trip]);

	useEffect(() => {
		const saved = loadTrip(localStorage, region);
		setTrip(saved);
		setLang(loadLang(localStorage));
		// A trip with no answer yet starts at the questions about the Visitor.
		setStep(view(region, saved).history.length === 0 ? 'trip' : 'plan');
	}, [region.id]);

	if (!trip || !current) return <Frame narrow>Loading</Frame>;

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
	const doReplay = () => {
		const result = replay(region, trip);
		run(() => result.trip);
		if (result.stoppedAt) setNotice('An earlier answer no longer fits here. Choose again.');
	};

	const hasSights = region.places.some((place) => place.famous);
	const go = (next: Step) => setStep(next === 'sights' && !hasSights ? 'rate' : next);
	const configuration = {
		region,
		trip,
		lang,
		go,
		onChange: (change: Parameters<typeof configure>[2]) => run((t) => configure(region, t, change))
	};
	const { decision, itinerary } = current;
	const length = trip.configuration.tripLength;
	const days = daysOf(itinerary.halfDays);
	const other = lang === 'en' ? 'local' : 'en';

	return (
		<Frame
			narrow={step !== 'plan' || decision?.kind === 'gates'}
			bar={
				<>
					<span className="muted">/</span>
					<span className="brand" lang={langTag(region, lang)}>
						{pick(region.name, lang)}
					</span>
					{region.name.en !== region.name.local && (
						<span className="muted" lang={langTag(region, other)}>
							{pick(region.name, other)}
						</span>
					)}
					<span className="grow" />
					{step === 'plan' && decision?.kind !== 'gates' && (
						<div className="gauge">
							<span>
								{days} {length ? `of ${length.min} to ${length.max} ` : ''}Days
							</span>
							{length && <progress value={days} max={length.max} aria-label="Days used" />}
						</div>
					)}
					<div className="bar-actions">
						<div className="seg" role="group" aria-label="Language">
							<button type="button" aria-pressed={lang === 'en'} onClick={() => changeLang('en')}>
								EN
							</button>
							<button
								type="button"
								aria-pressed={lang === 'local'}
								onClick={() => changeLang('local')}
							>
								{region.localLanguage.toUpperCase()}
							</button>
						</div>
						{step === 'plan' && (
							<button type="button" className="btn" onClick={() => setStep('trip')}>
								Configuration
							</button>
						)}
						{step === 'plan' && current.complete && (
							<PdfButton region={region} trip={trip} view={current} lang={lang} />
						)}
					</div>
				</>
			}
		>
			{notice && (
				<p role="alert" className="notice">
					{notice}
				</p>
			)}
			{step === 'trip' && (
				<>
					<TripQuestions {...configuration} />
					<TripFile
						region={region}
						trip={trip}
						lang={lang}
						only="import"
						onImport={(imported, message) => {
							update(imported);
							setStep('plan');
							setNotice(message ?? '');
						}}
						onError={setNotice}
					/>
				</>
			)}
			{step === 'sights' && <FamousSights {...configuration} />}
			{step === 'rate' && (
				<RatePlaces
					region={region}
					trip={trip}
					lang={lang}
					go={go}
					onRate={(place, value) => run((t) => rate(region, t, place, value))}
				/>
			)}
			{step === 'plan' && (
				<>
					{trip.later.length > 0 && (
						<p className="row">
							{trip.later.length} earlier answer{trip.later.length === 1 ? '' : 's'} waiting.
							<button type="button" className="btn btn-small" onClick={doReplay}>
								Replay them
							</button>
						</p>
					)}
					{current.history.length > 0 && (
						<details>
							<summary className="muted">
								Your answers ({current.history.length}). Choose one to go back to it.
							</summary>
							<ol className="answers">
								{current.history.map(({ step: at, answer: key }) => (
									<li key={at}>
										<button
											type="button"
											className="link"
											onClick={() => run((t) => goBack(region, t, at))}
										>
											{answerLabel(region, key, lang)}
										</button>
									</li>
								))}
							</ol>
						</details>
					)}
					{decision?.kind === 'gates' && (
						<Gates
							region={region}
							lang={lang}
							arrivals={decision.arrivals}
							exits={decision.exits}
							losesMustSee={decision.losesMustSee}
							previous={decision.previous}
							go={go}
							onPick={(arrival, exit) => {
								run((t) => answer(region, t, gatesKey(arrival, exit)));
								window.scrollTo({ top: 0 });
							}}
						/>
					)}
					{decision && decision.kind !== 'gates' && (
						<Decision
							key={current.history.length}
							region={region}
							trip={trip}
							itinerary={itinerary}
							decision={decision}
							lang={lang}
							onPick={(key) => {
								run((t) => answer(region, t, key));
								window.scrollTo({ top: 0 });
							}}
						/>
					)}
					{current.complete && (
						<ItineraryView
							region={region}
							trip={trip}
							view={current}
							lang={lang}
							run={run}
							onConfigure={() => setStep('trip')}
						/>
					)}
					{current.complete && (
						<Places region={region} trip={trip} itinerary={itinerary} lang={lang} run={run} />
					)}
					{current.complete && (
						<TripFile
							region={region}
							trip={trip}
							lang={lang}
							only="export"
							onImport={(imported, message) => {
								update(imported);
								setStep('plan');
								setNotice(message ?? '');
							}}
							onError={setNotice}
						/>
					)}
				</>
			)}
			{import.meta.env.DEV && (
				<DebugState
					state={{ step, decision: decision?.kind ?? null, complete: current.complete, trip }}
				/>
			)}
		</Frame>
	);
}
