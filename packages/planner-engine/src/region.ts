import type { ZodType } from 'zod';
import { transferOrEstimate } from './transfers';
import { regionSchema, researchSchema, type Region, type Research } from './schema';

export class RegionError extends Error {
	constructor(readonly problems: string[]) {
		super(problems.join('\n'));
		this.name = 'RegionError';
	}
}

type Issue = { path: PropertyKey[]; message: string };

function pathText(path: PropertyKey[]): string {
	return path.reduce<string>(
		(text, part) =>
			typeof part === 'number'
				? `${text}[${part}]`
				: text
					? `${text}.${String(part)}`
					: String(part),
		''
	);
}

function run<T>(schema: ZodType<T>, json: unknown, check: (value: T) => Issue[]): T {
	const parsed = schema.safeParse(json);
	if (!parsed.success) {
		throw new RegionError(
			parsed.error.issues.map((issue) => `${pathText(issue.path) || 'region'}: ${issue.message}`)
		);
	}
	const problems = check(parsed.data).map((issue) => `${pathText(issue.path)}: ${issue.message}`);
	if (problems.length > 0) throw new RegionError(problems);
	return parsed.data;
}

function duplicates(issues: Issue[], list: string, ids: string[]) {
	const seen = new Set<string>();
	ids.forEach((value, index) => {
		if (seen.has(value)) issues.push({ path: [list, index], message: `duplicate id "${value}"` });
		seen.add(value);
	});
}

function checkResearch(data: Research): Issue[] {
	const issues: Issue[] = [];
	const placeIds = new Set(data.places.map((place) => place.id));
	const areaIds = new Set(data.areas.map((area) => area.id));
	const sourceIds = new Set(data.sources.map((source) => source.id));
	duplicates(
		issues,
		'places',
		data.places.map((place) => place.id)
	);
	duplicates(
		issues,
		'areas',
		data.areas.map((area) => area.id)
	);
	duplicates(
		issues,
		'sources',
		data.sources.map((source) => source.id)
	);
	duplicates(
		issues,
		'guides',
		data.guides.map((guide) => guide.id)
	);

	data.places.forEach((place, index) => {
		if (place.area && !areaIds.has(place.area))
			issues.push({ path: ['places', index, 'area'], message: `unknown area "${place.area}"` });
		place.sources.forEach((sourceId, at) => {
			if (!sourceIds.has(sourceId))
				issues.push({
					path: ['places', index, 'sources', at],
					message: `unknown source "${sourceId}"`
				});
		});
	});
	data.transfers.forEach((transfer, index) => {
		for (const end of ['from', 'to'] as const) {
			if (!placeIds.has(transfer[end]))
				issues.push({
					path: ['transfers', index, end],
					message: `unknown place "${transfer[end]}"`
				});
		}
		if (transfer.from === transfer.to)
			issues.push({
				path: ['transfers', index, 'to'],
				message: 'a Transfer needs two different places'
			});
		if (transfer.source !== 'not checked' && !sourceIds.has(transfer.source))
			issues.push({
				path: ['transfers', index, 'source'],
				message: `unknown source "${transfer.source}" (use a source id or "not checked")`
			});
	});
	data.guides.forEach((guide, index) => {
		if (!sourceIds.has(guide.source))
			issues.push({
				path: ['guides', index, 'source'],
				message: `unknown source "${guide.source}"`
			});
		guide.days.forEach((day, dayIndex) =>
			day.places.forEach((placeId, at) => {
				if (!placeIds.has(placeId))
					issues.push({
						path: ['guides', index, 'days', dayIndex, 'places', at],
						message: `unknown place "${placeId}"`
					});
			})
		);
	});
	for (const placeId of Object.keys(data.timing)) {
		if (!placeIds.has(placeId))
			issues.push({ path: ['timing', placeId], message: `unknown place "${placeId}"` });
	}
	return issues;
}

function checkRegion(data: Region): Issue[] {
	const issues = checkResearch(data);
	const placeIds = new Set(data.places.map((place) => place.id));
	const { tree } = data;
	const hubs = new Set(tree.hubs);
	const hasTransfer = (a: string, b: string) =>
		transferOrEstimate(data.transfers, data.places, a, b) !== undefined;

	for (const list of ['gates', 'hubs'] as const) {
		tree[list].forEach((placeId, index) => {
			if (!placeIds.has(placeId))
				issues.push({ path: ['tree', list, index], message: `unknown place "${placeId}"` });
		});
	}
	tree.gates.forEach((placeId, index) => {
		if (!hubs.has(placeId))
			issues.push({ path: ['tree', 'gates', index], message: `gate "${placeId}" is not a Hub` });
	});

	const keys = new Set<string>();
	const claim = (list: string, index: number, value: string) => {
		if (keys.has(value))
			issues.push({ path: ['tree', list, index, 'key'], message: `duplicate key "${value}"` });
		keys.add(value);
	};
	tree.stays.forEach((stay, index) => {
		claim('stays', index, stay.key);
		if (!hubs.has(stay.hub))
			issues.push({ path: ['tree', 'stays', index, 'hub'], message: `"${stay.hub}" is not a Hub` });
		stay.places.forEach((placeId, at) => {
			if (!placeIds.has(placeId))
				issues.push({
					path: ['tree', 'stays', index, 'places', at],
					message: `unknown place "${placeId}"`
				});
			else if (!hasTransfer(stay.hub, placeId))
				issues.push({
					path: ['tree', 'stays', index, 'places', at],
					message: `no Transfer between "${stay.hub}" and "${placeId}"`
				});
		});
	});
	tree.ways.forEach((way, index) => {
		claim('ways', index, way.key);
		for (const end of ['from', 'to'] as const) {
			if (!hubs.has(way[end]))
				issues.push({ path: ['tree', 'ways', index, end], message: `"${way[end]}" is not a Hub` });
		}
		const chain = [way.from, ...way.places, way.to];
		chain.forEach((placeId, at) => {
			if (
				at > 0 &&
				placeIds.has(placeId) &&
				placeIds.has(chain[at - 1]) &&
				!hasTransfer(chain[at - 1], placeId)
			)
				issues.push({
					path: ['tree', 'ways', index, 'places'],
					message: `no Transfer between "${chain[at - 1]}" and "${placeId}"`
				});
			if (at > 0 && at < chain.length - 1 && !placeIds.has(placeId))
				issues.push({
					path: ['tree', 'ways', index, 'places', at - 1],
					message: `unknown place "${placeId}"`
				});
		});
	});
	const stayKeys = new Map(tree.stays.map((stay) => [stay.key, stay]));
	const wayKeys = new Map(tree.ways.map((way) => [way.key, way]));
	const decided = new Set<string>();
	tree.decisions.forEach((decision, index) => {
		claim('decisions', index, decision.key);
		const slot = `${decision.kind} ${decision.hub}`;
		if (decided.has(slot))
			issues.push({
				path: ['tree', 'decisions', index],
				message: `Hub "${decision.hub}" already has a ${decision.kind} Decision`
			});
		decided.add(slot);
		decision.options.forEach((optionKey, at) => {
			const target = decision.kind === 'stay' ? stayKeys.get(optionKey) : wayKeys.get(optionKey);
			const origin = target && ('hub' in target ? target.hub : target.from);
			if (!target)
				issues.push({
					path: ['tree', 'decisions', index, 'options', at],
					message: `unknown ${decision.kind} "${optionKey}"`
				});
			else if (origin !== decision.hub)
				issues.push({
					path: ['tree', 'decisions', index, 'options', at],
					message: `"${optionKey}" does not start at Hub "${decision.hub}"`
				});
		});
	});
	// The reach checks read the Ways and the Options read the Decisions: the two must agree.
	const offeredWays = new Set(
		tree.decisions.flatMap((decision) => (decision.kind === 'way' ? decision.options : []))
	);
	tree.ways.forEach((way, index) => {
		if (!offeredWays.has(way.key))
			issues.push({
				path: ['tree', 'ways', index],
				message: `"${way.key}" is in no "Which way?" Decision`
			});
	});
	const textKeys = new Set([...tree.stays.map((stay) => stay.textKey), ...wayKeys.keys()]);
	for (const key of Object.keys(data.texts)) {
		if (!textKeys.has(key)) issues.push({ path: ['texts', key], message: `unknown key "${key}"` });
	}
	return issues;
}

/** Validate the research files (places, transfers, guides, timing, sources) a generator reads. */
export function parseResearch(json: unknown): Research {
	return run(researchSchema, json, checkResearch);
}

/** Validate a Region file. Throws a `RegionError` that names every bad field. */
export function parseRegion(json: unknown): Region {
	return run(regionSchema, json, checkRegion);
}
