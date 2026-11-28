// Loads the private labels file (`code: word` per line) into the remote D1. The file is git-ignored.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const source = '.wrangler/import/labels.yaml';
const rows = [];
for (const [index, line] of readFileSync(source, 'utf8').split(/\r?\n/).entries()) {
	if (line.trim() === '' || line.trim().startsWith('#')) continue;
	const match = line.match(/^([^\s:][^:]*?):\s+(.*)$/);
	if (!match) throw new Error(`${source} line ${index + 1}: expected "code: word"`);
	const word = match[2].trim().replace(/^(['"])(.*)\1$/, '$2');
	rows.push(`('${match[1].replaceAll("'", "''")}','${word.replaceAll("'", "''")}')`);
}

const file = join(mkdtempSync(join(tmpdir(), 'labels-')), 'labels.sql');
writeFileSync(
	file,
	`INSERT OR REPLACE INTO labels (code_name, word) VALUES\n${rows.join(',\n')};\n`
);
const result = spawnSync('npx', ['wrangler', 'd1', 'execute', 'DB', '--remote', '--file', file], {
	shell: true,
	stdio: 'inherit'
});
process.exit(result.status ?? 1);
