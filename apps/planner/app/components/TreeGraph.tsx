import type { Region } from '@universe/planner-engine';
import { GRAPH, graphOf } from '../lib/graph';
import { nameOf } from '../lib/texts';

/** A read-only picture of the Tree. Drafts are orange; Gates have a ring. */
export function TreeGraph({ region }: { region: Region }) {
	const { nodes, edges } = graphOf(region);
	const node = (id: string) => nodes.find((n) => n.id === id)!;
	return (
		<section>
			<h2>Tree</h2>
			<p>
				{nodes.length} Hubs, {edges.length} Ways. Orange: text still to write. Ring: Gate.
			</p>
			<svg
				viewBox={`0 0 ${GRAPH.width} ${GRAPH.height}`}
				role="img"
				aria-label={`Hubs and Ways of ${region.name.en}`}
				style={{ width: '100%', maxWidth: GRAPH.width, border: '1px solid #ccc' }}
			>
				<defs>
					<marker
						id="arrow"
						viewBox="0 0 10 10"
						refX="9"
						refY="5"
						markerWidth="7"
						markerHeight="7"
						orient="auto"
					>
						<path d="M0 0L10 5L0 10z" fill="#666" />
					</marker>
				</defs>
				{edges.map((edge) => {
					const a = node(edge.from);
					const b = node(edge.to);
					// Parallel Ways bend apart so each stays visible.
					const bend = (edge.parallel + 1) * 18 * (edge.parallel % 2 === 0 ? 1 : -1);
					const mx = (a.x + b.x) / 2 - ((b.y - a.y) / Math.hypot(b.x - a.x, b.y - a.y || 1)) * bend;
					const my = (a.y + b.y) / 2 + ((b.x - a.x) / Math.hypot(b.x - a.x, b.y - a.y || 1)) * bend;
					return (
						<path
							key={edge.key}
							d={`M${a.x},${a.y} Q${mx},${my} ${b.x},${b.y}`}
							fill="none"
							stroke={edge.draft ? '#e67e22' : '#666'}
							strokeWidth={edge.draft ? 3 : 1.5}
							markerEnd="url(#arrow)"
						>
							<title>{`${edge.key}${edge.via ? ` (${edge.via} Places on the way)` : ''}${edge.draft ? ' - Draft' : ''}`}</title>
						</path>
					);
				})}
				{nodes.map((n) => (
					<g key={n.id}>
						{n.gate && (
							<circle cx={n.x} cy={n.y} r={14} fill="none" stroke="#333" strokeWidth={2} />
						)}
						<circle cx={n.x} cy={n.y} r={9} fill={n.draft ? '#e67e22' : '#2c7be5'} />
						<text x={n.x + 16} y={n.y + 5} fontSize={14}>
							{nameOf(region, n.id, 'en')}
							{n.draft ? ' (Draft)' : ''}
						</text>
					</g>
				))}
			</svg>
		</section>
	);
}
