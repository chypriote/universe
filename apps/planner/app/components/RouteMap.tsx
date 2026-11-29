import { useEffect, useRef } from 'react';
import type { Itinerary, Region, Trip } from '@universe/planner-engine';
import { LEG_STYLE, bearing, daysText, routeOf } from '../lib/route';
import { nameOf, type Lang } from '../lib/texts';

/** Free OpenStreetMap tiles. */
const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

export function RouteMap(props: {
	region: Region;
	trip: Trip;
	itinerary: Itinerary;
	/** A route to draw faintly under this one, such as the route before a Fix. */
	compare?: Itinerary;
	lang: Lang;
	onRemove: (placeId: string) => void;
}) {
	const { region, trip, itinerary, compare, lang, onRemove } = props;
	const element = useRef<HTMLDivElement>(null);
	const removeRef = useRef(onRemove);
	removeRef.current = onRemove;

	useEffect(() => {
		let map: import('leaflet').Map | undefined;
		let cancelled = false;
		void (async () => {
			const L = await import('leaflet');
			await import('leaflet/dist/leaflet.css');
			if (cancelled || !element.current) return;
			map = L.map(element.current);
			L.tileLayer(TILES, { attribution: ATTRIBUTION, maxZoom: 18 }).addTo(map);
			const name = (id: string) => nameOf(region, id, lang);
			const bounds = L.latLngBounds([]);

			if (compare) {
				for (const leg of routeOf(region, compare, trip).legs)
					L.polyline(leg.line, { color: '#999', weight: 2, opacity: 0.6 }).addTo(map);
			}
			const route = routeOf(region, itinerary, trip);
			for (const leg of route.legs) {
				const style = LEG_STYLE[leg.mode];
				L.polyline(leg.line, { color: '#c0392b', ...style }).addTo(map);
				const middle: [number, number] = [
					(leg.line[0][0] + leg.line[1][0]) / 2,
					(leg.line[0][1] + leg.line[1][1]) / 2
				];
				L.marker(middle, {
					interactive: false,
					icon: L.divIcon({
						className: '',
						iconSize: [14, 14],
						html: `<div style="transform:rotate(${bearing(leg.line)}deg);color:#c0392b;font-size:14px;line-height:14px">&#9650;</div>`
					})
				}).addTo(map);
				bounds.extend(leg.line);
			}
			for (const place of route.places) {
				const marker = L.circleMarker(place.point, {
					radius: place.kind === 'seen' ? 7 : 5,
					color: place.color,
					fillColor: place.kind === 'seen' ? place.color : '#fff',
					fillOpacity: 1,
					weight: place.kind === 'seen' ? 2 : 3,
					dashArray: place.kind === 'missed' ? '3 3' : undefined
				}).addTo(map);
				const popup = document.createElement('div');
				popup.appendChild(
					document.createTextNode(`${name(place.id)}${place.kind === 'missed' ? ' (missed)' : ''}`)
				);
				if (place.kind === 'seen') {
					const button = document.createElement('button');
					button.type = 'button';
					button.textContent = 'Remove';
					button.onclick = () => removeRef.current(place.id);
					popup.appendChild(document.createElement('br'));
					popup.appendChild(button);
				}
				marker.bindPopup(popup);
				bounds.extend(place.point);
			}
			for (const stop of route.nights) {
				L.marker(stop.point, {
					icon: L.divIcon({
						className: '',
						iconSize: [0, 0],
						html: `<div style="transform:translate(8px,-22px);background:#fff;border:1px solid #333;padding:0 4px;font:12px sans-serif;white-space:nowrap">${daysText(stop.days)}</div>`
					})
				}).addTo(map);
			}
			if (bounds.isValid()) map.fitBounds(bounds, { padding: [30, 30] });
			else map.setView([0, 0], 2);
		})();
		return () => {
			cancelled = true;
			map?.remove();
		};
	}, [region, trip, itinerary, compare, lang]);

	return (
		<section>
			<h2>Map</h2>
			<div ref={element} style={{ height: 420 }} />
			<p>
				Solid line: car. Dashed: train. Dotted: plane. Numbers: Days spent the night. Hollow dots:
				rated Places the route misses.
			</p>
		</section>
	);
}
