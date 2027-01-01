import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';

/**
 * A stand-in for `claude`. It logs its arguments, the prompt and its start and end times, waits
 * FAKE_DELAY ms, then answers: with a Critique or with Sorter picks, depending on the schema it is
 * given. FAKE_FOLDERS sets the Folder guesses of a short list call. FAKE_MODE `limit` answers like a plan limit; FAKE_SCORE sets the Critique's global Score.
 */
const SCRIPT = `import { appendFileSync } from 'node:fs';
const log = process.env.FAKE_LOG;
let prompt = '';
process.stdin.on('data', (chunk) => (prompt += chunk));
process.stdin.on('end', () => {
	const args = process.argv.slice(2);
	const schema = args[args.indexOf('--json-schema') + 1] ?? '';
	const start = Date.now();
	appendFileSync(log, JSON.stringify({ event: 'start', at: start, args, prompt }) + '\\n');
	setTimeout(() => {
		appendFileSync(log, JSON.stringify({ event: 'end', at: Date.now() }) + '\\n');
		if (process.env.FAKE_MODE === 'limit') {
			console.log(JSON.stringify({ type: 'result', is_error: true, result: 'Usage limit reached.' }));
			process.exit(1);
		}
		const structured = schema.includes('"folders"')
			? {
					picks: JSON.parse(process.env.FAKE_PICKS ?? '[]'),
					folders: JSON.parse(process.env.FAKE_FOLDERS ?? '[]')
				}
			: schema.includes('"picks"')
			? {
					picks: JSON.parse(process.env.FAKE_PICKS ?? '[]'),
					food: process.env.FAKE_FOOD === '1'
				}
			: {
					title: 'Still water',
					score: Number(process.env.FAKE_SCORE ?? 8),
					impact: { score: 8, text: 'The eye stops at the water. It stays.' },
					composition: { score: 7, text: 'The horizon sits low. The frame is balanced.' },
					originality: { score: 6, text: 'The subject is common. The light is not.' }
				};
		console.log(JSON.stringify({ type: 'result', is_error: false, result: '', structured_output: structured }));
	}, Number(process.env.FAKE_DELAY ?? 0));
});
`;

/** Writes the fake into \`dir\` and points LOUPE_CLAUDE at it. */
export async function installFakeClaude(dir: string): Promise<string> {
	const path = join(dir, 'fake-claude.mjs');
	await writeFile(path, SCRIPT);
	process.env.LOUPE_CLAUDE = path;
	return path;
}
