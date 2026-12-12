// Starts Loupe and opens its window. Closing the window stops the server.
// If Loupe already runs on this PC, it only opens a window.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { appDataDir } from './app-data.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.LOUPE_PORT ?? 4318);
const url = `http://localhost:${port}/`;

async function isRunning() {
	try {
		const response = await fetch(`http://127.0.0.1:${port}/api/open`);
		return response.ok;
	} catch {
		return false;
	}
}

async function waitForServer(child) {
	for (let attempt = 0; attempt < 100; attempt++) {
		if (await isRunning()) return;
		if (child.exitCode !== null) throw new Error('Loupe server stopped at start.');
		await new Promise((done) => setTimeout(done, 200));
	}
	throw new Error('Loupe server did not start.');
}

/** An app-mode window of Edge or Chrome, with its own profile, so it opens as its own window. */
function browserCommand() {
	const candidates = [
		process.env.LOUPE_BROWSER,
		'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
		'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
		'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
		'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'
	].filter(Boolean);
	return (
		candidates.find((path) => existsSync(path)) ??
		(process.platform === 'win32' ? 'msedge' : 'chromium')
	);
}

async function openWindow() {
	const profile = join(appDataDir(), 'window-profile');
	const browser = spawn(
		browserCommand(),
		[`--app=${url}`, `--user-data-dir=${profile}`, '--no-first-run', '--window-size=1280,860'],
		{ stdio: 'ignore' }
	);
	await new Promise((done, fail) => {
		browser.once('error', () =>
			fail(new Error('Could not open a window. Install Edge or Chrome, or set LOUPE_BROWSER.'))
		);
		browser.once('exit', done);
	});
}

async function main() {
	if (await isRunning()) {
		await openWindow();
		return;
	}
	const server = spawn(process.execPath, [join(here, 'serve.mjs')], {
		cwd: join(here, '..'),
		stdio: 'inherit',
		env: { ...process.env, LOUPE_PORT: String(port) }
	});
	try {
		await waitForServer(server);
		await openWindow();
	} finally {
		server.kill();
	}
}

main().catch((reason) => {
	console.error(reason instanceof Error ? reason.message : reason);
	process.exitCode = 1;
});
