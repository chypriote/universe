// Same folder as src/lib/server/paths.ts, for the launcher (plain Node, no build step).
import { homedir } from 'node:os';
import { join } from 'node:path';

export function appDataDir() {
	if (process.env.LOUPE_DATA_DIR) return process.env.LOUPE_DATA_DIR;
	if (process.platform === 'win32') {
		return join(process.env.APPDATA ?? join(homedir(), 'AppData', 'Roaming'), 'Loupe');
	}
	return join(process.env.XDG_DATA_HOME ?? join(homedir(), '.local', 'share'), 'loupe');
}
