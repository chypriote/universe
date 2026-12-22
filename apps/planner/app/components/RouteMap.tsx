import { useEffect, useRef } from 'react';
import type { Itinerary, Region, Trip } from '@universe/planner-engine';
import { LEG_STYLE, bearing, routeOf } from '../lib/route';
import { nameOf, type Lang } from '../lib/texts';
import { MAP_COLORS, badge, useLeaflet } from './leaflet';

export function RouteMap(props: {
	region: Region;
	trip: Trip;
	itinerary: Itinerary;
	/** A route to draw faintly under this one, such as the route before a Fix. */
	compare?: Itinerary;
	/** Places to ring, such as the Places of the selected Day. */
	focus?: string[];
	lang: Lang;
	onRemove: (placeId: string) => void;
}) {
	const { region, trip, itinerary, compare, focus, lang, onRemove } = props;
	const removeRef = useRef(onRemove);
	removeRef.current = onRemove;

	const { element, map, leaflet, drawn } = useLeaflet(
		(L, map) => {
			const name = (id: string) => nameOf(region, id, lang);
			const bounds = L.latLngBounds([]);

			if (compare) {
				for (const leg of routeOf(region, compare, trip).legs)
					L.polyline(leg.line, { color: MAP_COLORS.before, weight: 2, opacity: 0.7 }).addTo(map);
			}
			const route = routeOf(region, itinerary, trip);
			for (const leg of route.legs) {
				const style = LEG_STYLE[leg.mode];
				L.polyline(leg.line, { color: MAP_COLORS.route, ...style }).addTo(map);
				const middle: [number, number] = [
					(leg.line[0][0] + leg.line[1][0]) / 2,
					(leg.line[0][1] + leg.line[1][1]) / 2
				];
				L.marker(middle, {
					interactive: false,
					icon: L.divIcon({
						className: '',
						iconSize: [14, 14],
						html: `<div style="transform:rotate(${bearing(leg.line)}deg);color:${MAP_COLORS.route};font-size:14px;line-height:14px">&#9650;</div>`
					})
				}).addTo(map);
				bounds.extend(leg.line);
			}
			for (const place of route.places) {
				const marker = L.circleMarker(place.point, {
					radius: place.kind === 'seen' ? 7 : 5,
					color: place.color,
					fillColor: place.kind === 'seen' ? place.color : MAP_COLORS.surface,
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
				// The route can end where the Visitor does not sleep: a name with no badge.
				const icon =
					stop.nights > 0
						? badge(L, String(stop.nights))
						: L.divIcon({ className: '', iconSize: [0, 0] });
				L.marker(stop.point, { interactive: false, icon })
					.bindTooltip(name(stop.place), {
						permanent: true,
						direction: 'right',
						offset: [14, 0],
						className: 'map-label'
					})
					.addTo(map);
			}
			if (bounds.isValid()) map.fitBounds(bounds, { padding: [40, 40] });
			else map.setView([0, 0], 2);
		},
		[region, trip, itinerary, compare, lang]
	);

	useEffect(() => {
		const L = leaflet.current;
		if (!L || !map.current || !focus) return;
		const rings = L.layerGroup().addTo(map.current);
		for (const id of focus) {
			const place = region.places.find((p) => p.id === id);
			if (place)
				L.circleMarker([place.lat, place.lng], {
					radius: 13,
					color: MAP_COLORS.ink,
					weight: 3,
					fill: false,
					interactive: false
				}).addTo(rings);
		}
		return () => void rings.remove();
	}, [drawn, focus, region, map, leaflet]);

	return <div ref={element} className="map" role="region" aria-label="Map of the route" />;
}
