import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

/**
 * The app data folder, per user and outside the repo: settings, the preview cache and
 * (later) the pairing token. `LOUPE_DATA_DIR` overrides it, for tests and for a second copy.
 */
export function appDataDir(): string {
	if (process.env.LOUPE_DATA_DIR) return process.env.LOUPE_DATA_DIR;
	if (process.platform === 'win32') {
		return join(process.env.APPDATA ?? join(homedir(), 'AppData', 'Roaming'), 'Loupe');
	}
	return join(process.env.XDG_DATA_HOME ?? join(homedir(), '.local', 'share'), 'loupe');
}

/** What the server remembers per folder: `D:\a` and `D:\a\` are one folder. */
export class FolderMap<T> {
	private readonly byPath = new Map<string, T>();

	get(dir: string): T | undefined {
		return this.byPath.get(resolve(dir));
	}

	set(dir: string, value: T): void {
		this.byPath.set(resolve(dir), value);
	}

	clear(): void {
		this.byPath.clear();
	}
}

export function cacheDir(root = appDataDir()): string {
	return join(root, 'cache');
}
