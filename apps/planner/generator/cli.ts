import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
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
writeFileSync(join(dir, 'region.json'), JSON.stringify(region, null, '\t') + '\n');
console.log(
	`${region.id}: ${region.tree.hubs.length} Hubs, ${region.tree.stays.length} Stays, ${region.tree.ways.length} Ways, ${region.tree.decisions.length} Decisions`
);
for (const leg of estimatedLegs(region))
	console.log(
		`No Transfer row: ${leg.from} to ${leg.to}, estimated ${leg.hours.toFixed(1)} h by car`
	);
