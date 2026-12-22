import type { Itinerary, OptionView, Region, Trip } from '@universe/planner-engine';
import { optionShape, routeOf, type LatLng } from '../lib/route';
import { nameOf, type Lang } from '../lib/texts';
import { MAP_COLORS, badge, optionColor, useLeaflet } from './leaflet';

export const optionLetter = (index: number) => String.fromCharCode(65 + index);

/** The Options of a Decision on one map, each with its letter and colour, over the route so far. */
export function OptionsMap(props: {
	region: Region;
	trip: Trip;
	itinerary: Itinerary;
	hub: string;
	options: OptionView[];
	lang: Lang;
}) {
	const { region, trip, itinerary, hub, options, lang } = props;
	const { element } = useLeaflet(
		(L, map) => {
			const name = (id: string) => nameOf(region, id, lang);
			const point = (id: string): LatLng => {
				const place = region.places.find((p) => p.id === id)!;
				return [place.lat, place.lng];
			};
			const label = { permanent: true, direction: 'right', className: 'map-label' } as const;
			// Names of the other Places show on hover only, so they do not cover the Option letters.
			const hover = { permanent: false, direction: 'right', className: 'map-label' } as const;
			const bounds = L.latLngBounds([point(hub)]);

			for (const leg of routeOf(region, itinerary, trip).legs)
				L.polyline(leg.line, { color: MAP_COLORS.before, weight: 2, opacity: 0.7 }).addTo(map);

			options.forEach((option, index) => {
				const color = optionColor(index);
				const shape = optionShape(region, option);
				const spots = shape.places.filter((id) => id !== hub);
				if (shape.line.length > 1) L.polyline(shape.line, { color, weight: 5 }).addTo(map);
				else
					for (const id of spots)
						L.polyline([point(hub), point(id)], { color, weight: 3, dashArray: '4 6' }).addTo(map);
				for (const id of spots) {
					const end = option.kind === 'way' && id === option.to;
					L.circleMarker(point(id), {
						radius: end ? 7 : 5,
						color: MAP_COLORS.ink,
						fillColor: MAP_COLORS.surface,
						fillOpacity: 1,
						weight: 2.5
					})
						.bindTooltip(
							name(id),
							end ? { ...label, offset: [8, 0] } : { ...hover, offset: [8, 0] }
						)
						.addTo(map);
					bounds.extend(point(id));
				}
				if (option.kind === 'finish') return;
				const line = shape.line.length > 1 ? shape.line : spots.map(point);
				const at: LatLng =
					line.length > 1
						? [(line[0][0] + line[1][0]) / 2, (line[0][1] + line[1][1]) / 2]
						: (line[0] ?? point(hub));
				const icon = badge(L, optionLetter(index), color);
				// Stays without a day trip share the Hub: put their letters side by side.
				if (line.length === 0) icon.options.iconAnchor = [-18 - index * 30, 0];
				L.marker(at, { interactive: false, icon }).addTo(map);
			});

			L.circleMarker(point(hub), {
				radius: 9,
				color: MAP_COLORS.ink,
				fillColor: MAP_COLORS.ink,
				fillOpacity: 1
			})
				.bindTooltip(name(hub), { ...label, direction: 'top', offset: [0, -10] })
				.addTo(map);
			map.fitBounds(bounds, { padding: [40, 40], maxZoom: 9 });
		},
		[region, trip, itinerary, hub, options, lang]
	);

	return (
		<div
			ref={element}
			className="map map-band"
			role="region"
			aria-label={`Map of the Options from ${nameOf(region, hub, lang)}`}
		/>
	);
}
