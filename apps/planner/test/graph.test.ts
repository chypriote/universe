import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { parseRegion } from '@universe/planner-engine';
import toy from '../../../packages/planner-engine/test/toy/region.json';
import { TreeGraph } from '../app/components/TreeGraph';
import { graphOf } from '../app/lib/graph';

const region = parseRegion(toy);
const stay = region.tree.stays[0];
const way = region.tree.ways[0];
const written = { en: 'a', local: 'b' };

describe('graphOf', () => {
	it('has a node for every Hub and an edge for every Way', () => {
		const { nodes, edges } = graphOf(region);
		expect(nodes.map((n) => n.id)).toEqual(region.tree.hubs);
		expect(edges.map((e) => e.key)).toEqual(region.tree.ways.map((w) => w.key));
		for (const gate of region.tree.gates) expect(nodes.find((n) => n.id === gate)!.gate).toBe(true);
	});

	it('marks a Hub or Way as Draft until both languages are written', () => {
		const draft = graphOf(region);
		expect(draft.nodes.find((n) => n.id === stay.hub)!.draft).toBe(true);
		expect(draft.edges.find((e) => e.key === way.key)!.draft).toBe(true);
		const half = { ...region, texts: { [way.key]: { en: 'a', local: '' } } };
		expect(graphOf(half).edges.find((e) => e.key === way.key)!.draft).toBe(true);
		const done = {
			...region,
			texts: {
				...Object.fromEntries(region.tree.stays.map((s) => [s.textKey, written])),
				...Object.fromEntries(region.tree.ways.map((w) => [w.key, written]))
			}
		};
		const clean = graphOf(done);
		expect(clean.nodes.some((n) => n.draft)).toBe(false);
		expect(clean.edges.some((e) => e.draft)).toBe(false);
	});

	it('keeps every Hub inside the picture', () => {
		for (const n of graphOf(region).nodes) {
			expect(n.x).toBeGreaterThanOrEqual(0);
			expect(n.y).toBeGreaterThanOrEqual(0);
		}
	});

	it('draws a read-only graph with no form', () => {
		const html = renderToStaticMarkup(createElement(TreeGraph, { region }));
		expect(html).toContain('<svg');
		expect(html).not.toContain('<form');
		expect(html).not.toContain('<button');
	});
});
