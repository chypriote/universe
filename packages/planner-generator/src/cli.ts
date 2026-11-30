import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { DAY_HOURS } from '@universe/planner-engine';
import { estimatedLegs, generate } from './generate';

const { values, positionals } = parseArgs({
	allowPositionals: true,
	options: { dir: { type: 'string' } }
});
const [id] = positionals;
if (!id) {
	console.error('Usage: npm run generate -w apps/planner -- <region id> [--dir <research folder>]');
	process.exit(1);
}
const dir = values.dir ?? join('regions', id);
const read = (name: string) => JSON.parse(readFileSync(join(dir, `${name}.json`), 'utf8'));

const region = generate({
	...read('places'),
	transfers: read('transfers'),
	guides: read('guides'),
	timing: read('timing'),
	sources: read('sources')
});
const legs = estimatedLegs(region);
// An estimate is a guess from a straight line: a leg that fills a Day needs a real Transfer row.
const long = legs.filter((leg) => leg.hours > DAY_HOURS);
if (long.length > 0) {
	for (const leg of long)
		console.error(
			`Error: no Transfer row from ${leg.from} to ${leg.to}, and the car estimate of ${leg.hours.toFixed(1)} h is over ${DAY_HOURS} h. Add a Transfer row.`
		);
	process.exit(1);
}
writeFileSync(join(dir, 'region.json'), JSON.stringify(region, null, '\t') + '\n');
console.log(
	`${region.id}: ${region.tree.hubs.length} Hubs, ${region.tree.stays.length} Stays, ${region.tree.ways.length} Ways, ${region.tree.decisions.length} Decisions`
);
for (const leg of legs)
	console.log(
		`No Transfer row: ${leg.from} to ${leg.to}, estimated ${leg.hours.toFixed(1)} h by car`
	);
