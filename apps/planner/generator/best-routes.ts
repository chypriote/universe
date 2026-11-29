import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { parseRegion, parseTrip, serialize } from '@universe/planner-engine';
import { bestRoutes, guideEntry } from './best';

const { values } = parseArgs({
	options: {
		region: { type: 'string' },
		days: { type: 'string' },
		start: { type: 'string' },
		config: { type: 'string' }
	}
});
const usage =
	'Usage: npm run best-routes -w apps/planner -- --region <id> [--days 10-14] [--start 2027-05-01] [--config <Saved trip file>]';
if (!values.region) {
	console.error(usage);
	process.exit(1);
}

const region = parseRegion(
	JSON.parse(readFileSync(join('regions', values.region, 'region.json'), 'utf8'))
);
const match = values.days?.match(/^(\d+(?:\.5)?)-(\d+(?:\.5)?)$/);
if (values.days && !match) {
	console.error(`--days is "min-max", for example 10-14.\n${usage}`);
	process.exit(1);
}
let from = values.config ? parseTrip(region, readFileSync(values.config, 'utf8')).trip : undefined;
if (values.start) {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(values.start)) {
		console.error(`--start is YYYY-MM-DD.\n${usage}`);
		process.exit(1);
	}
	const base = from ?? {
		regionId: region.id,
		configuration: { interests: [], famous: {} },
		ratings: {},
		answers: [],
		later: [],
		removed: []
	};
	from = { ...base, configuration: { ...base.configuration, startDate: values.start } };
}

const name = (id: string) => region.places.find((p) => p.id === id)?.name.en ?? id;
const results = bestRoutes(region, {
	from,
	days: match ? { min: Number(match[1]), max: Number(match[2]) } : undefined
});
if (results.length === 0) {
	console.log('No Itinerary fits.');
	process.exit(0);
}

const out = join('.best-routes', region.id);
mkdirSync(out, { recursive: true });
results.forEach((result, at) => {
	console.log(`\n#${at + 1}: ${result.days} Days, Score ${result.score}`);
	console.log(`  Places: ${result.itinerary.places.map(name).join(', ')}`);
	for (const flag of result.flags)
		console.log(`  ${flag.level}: ${name(flag.place)} on Day ${flag.day} (${flag.date})`);
	if (result.best) {
		const closed =
			result.best.closed.length > 0
				? `; closed then: ${result.best.closed.map(name).join(', ')}`
				: '';
		console.log(`  Best period to start: ${result.best.from} to ${result.best.to}${closed}`);
	}
	writeFileSync(join(out, `${at + 1}.json`), serialize(result.trip));
});
console.log(`\nSaved trip files: ${out}/<number>.json`);
console.log('\nBest as a Route guide entry:');
console.log(JSON.stringify(guideEntry(region, results[0], `best-${region.id}`), null, '\t'));
