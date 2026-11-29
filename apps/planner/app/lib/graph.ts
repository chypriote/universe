import type { Region } from '@universe/planner-engine';
import { draftsOf } from './edits';
import { project } from './pdf';

export type GraphNode = { id: string; x: number; y: number; gate: boolean; draft: boolean };
export type GraphEdge = {
	key: string;
	from: string;
	to: string;
	via: number;
	draft: boolean;
	/** Another Way runs between the same two Hubs. */
	parallel: number;
};

export const GRAPH = { width: 900, height: 600, margin: 60 };

/**
 * The Tree as a graph: every Hub at its place on the map and every Way between Hubs. A Hub or Way
 * is a Draft when its text is not written in both languages. Nothing here changes the Tree.
 */
export function graphOf(region: Region): { nodes: GraphNode[]; edges: GraphEdge[] } {
	const drafts = draftsOf(region);
	const draftKeys = new Set(drafts.map((d) => d.key));
	const point = (id: string): [number, number] => {
		const place = region.places.find((p) => p.id === id);
		return [place?.lat ?? 0, place?.lng ?? 0];
	};
	const hubs = region.tree.hubs;
	const at = project(hubs.map(point), {
		x: GRAPH.margin,
		y: GRAPH.margin,
		w: GRAPH.width - 2 * GRAPH.margin,
		h: GRAPH.height - 2 * GRAPH.margin
	});
	const nodes = hubs.map((id) => {
		const [x, y] = at(point(id));
		return {
			id,
			x,
			y,
			gate: region.tree.gates.includes(id),
			draft: region.tree.stays.some((stay) => stay.hub === id && draftKeys.has(stay.textKey))
		};
	});
	const seen = new Map<string, number>();
	const edges = region.tree.ways.map((way) => {
		const pair = [way.from, way.to].sort().join('>');
		const parallel = seen.get(pair) ?? 0;
		seen.set(pair, parallel + 1);
		return {
			key: way.key,
			from: way.from,
			to: way.to,
			via: way.places.length,
			draft: draftKeys.has(way.key),
			parallel
		};
	});
	return { nodes, edges };
}
