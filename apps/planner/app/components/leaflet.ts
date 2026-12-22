import { useEffect, useRef, useState, type DependencyList } from 'react';

type Leaflet = typeof import('leaflet');
type LeafletMap = import('leaflet').Map;

/** Free OpenStreetMap tiles. */
const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

/** Colours the map draws with; Leaflet cannot read CSS variables (see DESIGN.md). */
export const MAP_COLORS = {
	route: '#b4541a',
	before: '#8c8676',
	ink: '#1d2b27',
	surface: '#fffcf5',
	options: [
		'#b4541a',
		'#1f6f8b',
		'#6d4c9c',
		'#5f6b1e',
		'#a3305f',
		'#3d4a8f',
		'#2f7d4a',
		'#8a6312',
		'#4f5b66'
	]
};

export const optionColor = (index: number) => MAP_COLORS.options[index % MAP_COLORS.options.length];

/** A badge on the map, such as an Option letter or the nights at a stop. */
export function badge(L: Leaflet, text: string, color: string = MAP_COLORS.ink) {
	const element = document.createElement('span');
	element.className = 'badge';
	element.style.background = color;
	element.textContent = text;
	return L.divIcon({ className: '', iconSize: [0, 0], html: element });
}

/**
 * A Leaflet map in a div. `draw` runs on a new map each time `deps` change.
 * `drawn` counts the draws, for an effect that adds to the same map.
 */
export function useLeaflet(draw: (L: Leaflet, map: LeafletMap) => void, deps: DependencyList) {
	const element = useRef<HTMLDivElement>(null);
	const map = useRef<LeafletMap | undefined>(undefined);
	const leaflet = useRef<Leaflet | undefined>(undefined);
	const [drawn, setDrawn] = useState(0);

	useEffect(() => {
		let cancelled = false;
		void (async () => {
			const L = await import('leaflet');
			await import('leaflet/dist/leaflet.css');
			if (cancelled || !element.current) return;
			leaflet.current = L;
			map.current = L.map(element.current, { scrollWheelZoom: false });
			L.tileLayer(TILES, { attribution: ATTRIBUTION, maxZoom: 18 }).addTo(map.current);
			draw(L, map.current);
			setDrawn((count) => count + 1);
		})();
		return () => {
			cancelled = true;
			map.current?.remove();
			map.current = undefined;
		};
	}, deps);

	return { element, map, leaflet, drawn };
}
