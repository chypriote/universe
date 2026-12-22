import type {
	DecisionView,
	Itinerary,
	Note as NoteType,
	OptionView,
	Region,
	Trip
} from '@universe/planner-engine';
import { useEffect, useRef } from 'react';
import { daysText, langTag, nameOf, textFor, type Lang } from '../lib/texts';
import { optionColor } from './leaflet';
import { FinishCard } from './FinishCard';
import { OptionsMap, optionLetter } from './OptionsMap';
import { Photo } from './Photo';
import { RatingStar } from './RatingStar';
import { InfoIcon, WarnIcon } from './Tip';

/** A Place note as an icon: information you may skip, or a warning. */
function Note({ note }: { note: NoteType }) {
	if (note === 'last-chance') return <WarnIcon label="Last chance to see it" />;
	if (note === 'similar-later') return <InfoIcon label="A similar Place comes later" />;
	if (note === 'seen') return <InfoIcon label="Already seen" />;
	return null;
}
const FLAG = { degraded: 'Degraded', closed: 'Closed' };

export function Decision(props: {
	region: Region;
	trip: Trip;
	itinerary: Itinerary;
	decision: Extract<DecisionView, { kind: 'stay' | 'way' }>;
	lang: Lang;
	onPick: (key: string) => void;
}) {
	const { region, trip, itinerary, decision, lang, onPick } = props;
	const question = useRef<HTMLHeadingElement>(null);
	// A new question takes focus, so a keyboard user does not start again from the top.
	useEffect(() => question.current?.focus(), []);
	return (
		<>
			<h1 ref={question} tabIndex={-1}>
				{decision.kind === 'way'
					? 'Where to go from '
					: decision.options.some((option) => option.kind === 'way')
						? 'Where to stay in or go from '
						: 'Where to stay in '}
				<span lang={langTag(region, lang)}>{nameOf(region, decision.hub, lang)}</span>
			</h1>
			<OptionsMap
				region={region}
				trip={trip}
				itinerary={itinerary}
				hub={decision.hub}
				options={decision.options}
				lang={lang}
			/>
			<div className="options">
				{decision.options.map((option, index) =>
					option.kind === 'finish' ? (
						<FinishCard
							key={option.key}
							region={region}
							trip={trip}
							itinerary={itinerary}
							hub={decision.hub}
							lang={lang}
							onPick={() => onPick(option.key)}
						/>
					) : (
						<Option
							key={option.key}
							region={region}
							option={option}
							index={index}
							lang={lang}
							marked={decision.previous === option.key}
							onPick={() => onPick(option.key)}
						/>
					)
				)}
			</div>
		</>
	);
}

function Option(props: {
	region: Region;
	option: Exclude<OptionView, { kind: 'finish' }>;
	index: number;
	lang: Lang;
	marked: boolean;
	onPick: () => void;
}) {
	const { region, option, index, lang, marked, onPick } = props;
	const { title, body } = textFor(region, option, lang);
	const letter = optionLetter(index);
	const place = (id: string) => nameOf(region, id, lang);
	return (
		<article className="card option">
			{marked && <span className="earlier">Your earlier answer</span>}
			<Photo
				region={region}
				places={[...option.gains.map((gain) => gain.place), ...[...option.route].reverse()]}
			/>
			<div className="body">
				<h2>
					<span className="badge" style={{ background: optionColor(index) }}>
						{letter}
					</span>
					{title}
				</h2>
				<p>
					{body} <b>{daysText(option.days)}.</b>
				</p>
				{option.losesMustSee.length > 0 && (
					<p role="alert" className="notice">
						Misses a must see: {option.losesMustSee.map(place).join(', ')}
					</p>
				)}
				<div className="gains-misses">
					<div>
						<span className="label gains">Gains</span>
						<ul aria-label="Gains">
							{option.gains.length === 0 && <li className="muted">Nothing</li>}
							{option.gains.map((gain) => (
								<li key={gain.place}>
									{place(gain.place)}
									{gain.rating !== undefined && <RatingStar rating={gain.rating} />}{' '}
									<Note note={gain.note} />{' '}
									{gain.flag && <span className="tag">{FLAG[gain.flag]}</span>}
								</li>
							))}
						</ul>
					</div>
					<div>
						<span className="label misses">Misses</span>
						<ul aria-label="Misses">
							{option.misses.length === 0 && <li className="muted">Nothing</li>}
							{option.misses.map((miss) => (
								<li key={miss.place}>
									{place(miss.place)}
									{miss.rating !== undefined && <RatingStar rating={miss.rating} />}{' '}
									{miss.mustSee && <span className="tag tag-bad">Must see</span>}{' '}
									<Note note={miss.note} />
								</li>
							))}
						</ul>
					</div>
				</div>
				<div className="foot">
					<span className="muted">
						{option.shortestTrip === undefined
							? 'No full trip after this.'
							: `Shortest full trip after this: ${daysText(option.shortestTrip)}.`}
					</span>
					<button type="button" className="btn btn-primary" onClick={onPick}>
						Choose {letter}
					</button>
				</div>
			</div>
		</article>
	);
}
