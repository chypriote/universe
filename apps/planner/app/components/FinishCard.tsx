import { daysOf, type Itinerary, type Region, type Trip } from '@universe/planner-engine';
import { coverOf } from '../lib/places';
import { routeOf, type LatLng } from '../lib/route';
import { areaName, daysByArea, nameOf, type Lang } from '../lib/texts';

const WIDTH = 600;
const HEIGHT = 130;
const PAD = 14;

/** Fits the points in the header box; longitude is shrunk by the latitude. */
function project(points: LatLng[]): (point: LatLng) => [number, number] {
	const meanLat = points.reduce((sum, p) => sum + p[0], 0) / (points.length || 1);
	const xs = points.map((p) => p[1] * Math.cos((meanLat * Math.PI) / 180));
	const ys = points.map((p) => -p[0]);
	const [x0, y0] = [Math.min(...xs), Math.min(...ys)];
	const scale = Math.min(
		(WIDTH - 2 * PAD) / (Math.max(...xs) - x0 || 1),
		(HEIGHT - 2 * PAD) / (Math.max(...ys) - y0 || 1)
	);
	const dx = (WIDTH - scale * (Math.max(...xs) - x0)) / 2;
	const dy = (HEIGHT - scale * (Math.max(...ys) - y0)) / 2;
	return (point) => [
		dx + scale * (point[1] * Math.cos((meanLat * Math.PI) / 180) - x0),
		dy + scale * (-point[0] - y0)
	];
}

/** The last card of a Decision at the exit Hub: the route on the exit city, and the trip in numbers. */
export function FinishCard(props: {
	region: Region;
	trip: Trip;
	itinerary: Itinerary;
	hub: string;
	lang: Lang;
	onPick: () => void;
}) {
	const { region, trip, itinerary, hub, lang, onPick } = props;
	const photo = coverOf(region, [hub]);
	const route = routeOf(region, itinerary, trip);
	const end = region.places.find((p) => p.id === hub);
	const points: LatLng[] = [
		...route.legs.flatMap((leg) => leg.line),
		...(end ? [[end.lat, end.lng] as LatLng] : [])
	];
	const at = points.length > 0 ? project(points) : undefined;
	const areas = daysByArea(region, itinerary);
	return (
		<article className="card option finish">
			<div
				className={photo ? 'finish-photo' : 'finish-photo no-photo'}
				style={photo ? { backgroundImage: `url(${photo.url})` } : undefined}
			>
				{at && end && (
					<svg
						viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
						preserveAspectRatio="xMidYMid meet"
						aria-hidden="true"
					>
						{route.legs.map((leg, index) => (
							<line
								key={index}
								className="finish-line"
								x1={at(leg.line[0])[0]}
								y1={at(leg.line[0])[1]}
								x2={at(leg.line[1])[0]}
								y2={at(leg.line[1])[1]}
							/>
						))}
						{route.nights.map((stop) => (
							<circle
								key={stop.place}
								className="finish-dot"
								r="5"
								cx={at(stop.point)[0]}
								cy={at(stop.point)[1]}
							/>
						))}
						<circle
							className="finish-end"
							r="11"
							cx={at([end.lat, end.lng])[0]}
							cy={at([end.lat, end.lng])[1]}
						/>
						<path
							className="finish-check"
							d={`M${at([end.lat, end.lng])[0] - 3} ${at([end.lat, end.lng])[1]}l2.5 2.5 4-5`}
						/>
					</svg>
				)}
			</div>
			<div className="body">
				<h3>Finish the trip in {nameOf(region, hub, lang)}</h3>
				<dl className="finish-stats">
					<div>
						<dd>{daysOf(itinerary.halfDays)}</dd>
						<dt className="label">Days</dt>
					</div>
					<div>
						<dd>{Math.max(0, itinerary.days.length - 1)}</dd>
						<dt className="label">Nights</dt>
					</div>
					<div>
						<dd>{itinerary.places.length}</dd>
						<dt className="label">Places</dt>
					</div>
					<div>
						<dd>{areas.length}</dd>
						<dt className="label">Areas</dt>
					</div>
				</dl>
				<div className="finish-bar" role="img" aria-label="Days by Area">
					{areas.map((a) => (
						<span
							key={a.area}
							style={{
								flex: a.days,
								background: region.areas.find((r) => r.id === a.area)?.color ?? 'var(--muted)'
							}}
						/>
					))}
				</div>
				<ul className="finish-legend" aria-label="Days by Area">
					{areas.map((a) => (
						<li key={a.area}>
							<span
								className="swatch"
								style={{
									background: region.areas.find((r) => r.id === a.area)?.color ?? 'var(--muted)'
								}}
							/>
							{areaName(region, a.area, lang)} {a.days}
						</li>
					))}
				</ul>
				<div className="foot">
					<span className="muted" />
					<button type="button" className="btn btn-primary" onClick={onPick}>
						Finish
					</button>
				</div>
			</div>
		</article>
	);
}
