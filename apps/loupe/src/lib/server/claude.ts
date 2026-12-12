import { spawn } from 'node:child_process';

/** Command that runs Claude Code. `LOUPE_CLAUDE` replaces it, for tests. */
export function claudeCommand(): string {
	return process.env.LOUPE_CLAUDE ?? 'claude';
}

export interface ClaudeCall {
	model: 'sonnet' | 'haiku';
	prompt: string;
	schema: object;
	/** folder Claude may read from (the preview cache) */
	readFrom: string;
	timeoutMs?: number;
}

/**
 * Runs `claude -p` as the Owner's own user (ADR 0001) and returns its `structured_output`.
 * The prompt goes in on stdin. Tools: Read only. Any failure (a plan limit too) throws with the
 * message Claude gave.
 */
export function runClaude(call: ClaudeCall): Promise<unknown> {
	const args = [
		'-p',
		'--model',
		call.model,
		'--output-format',
		'json',
		'--json-schema',
		JSON.stringify(call.schema),
		'--allowedTools',
		'Read',
		'--add-dir',
		call.readFrom
	];
	return new Promise((resolve, reject) => {
		const command = claudeCommand();
		// A test stand-in is a script: run it with Node, which also works on Windows.
		const [program, leading] = /\.m?js$/.test(command)
			? [process.execPath, [command]]
			: [command, []];
		const child = spawn(program, [...leading, ...args], { stdio: ['pipe', 'pipe', 'pipe'] });
		let out = '';
		let err = '';
		const timer = setTimeout(() => child.kill(), call.timeoutMs ?? 240_000);
		child.stdout.on('data', (chunk: Buffer) => (out += chunk.toString()));
		child.stderr.on('data', (chunk: Buffer) => (err += chunk.toString()));
		child.on('error', (reason) => {
			clearTimeout(timer);
			reject(new Error(`Could not run Claude Code: ${reason.message}`));
		});
		child.on('close', (code) => {
			clearTimeout(timer);
			try {
				const result = JSON.parse(out) as {
					is_error?: boolean;
					result?: string;
					structured_output?: unknown;
				};
				if (code !== 0 || result.is_error || result.structured_output === undefined) {
					reject(new Error(result.result ?? (err.trim() || `Claude Code stopped (${code}).`)));
					return;
				}
				resolve(result.structured_output);
			} catch {
				reject(
					new Error((err.trim() || out.trim() || `Claude Code stopped (${code}).`).slice(0, 300))
				);
			}
		});
		child.stdin.end(call.prompt);
	});
}
