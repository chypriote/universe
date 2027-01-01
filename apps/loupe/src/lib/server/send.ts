import { randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdir, stat, rename, rm, writeFile } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { readCaptureDay } from './exif';
import { readSettings, writeSettings } from './settings';

const PHOTO_EXTENSIONS = new Set(['.jpg', '.jpeg', '.heic', '.dng', '.nef']);
const VIDEO_EXTENSIONS = new Set(['.mp4', '.mov', '.m4v', '.3gp', '.avi', '.mkv', '.webm']);

export type SendOutcome =
	{ status: 'saved'; name: string; day: string } | { status: 'skipped'; name: string; day: string };

/** A new pairing token. Setting it unpairs the phone that held the old one. */
export async function newPairingToken(root?: string): Promise<string> {
	const token = randomBytes(24).toString('base64url');
	const settings = await readSettings(root);
	await writeSettings({ ...settings, pairedToken: token }, root);
	return token;
}

export async function currentPairingToken(root?: string): Promise<string | null> {
	return (await readSettings(root)).pairedToken ?? null;
}

/** True when `provided` is the paired token. Compared in constant time. */
export async function isPaired(provided: string | null, root?: string): Promise<boolean> {
	const token = await currentPairingToken(root);
	if (!token || !provided) return false;
	const a = Buffer.from(token);
	const b = Buffer.from(provided);
	return a.length === b.length && timingSafeEqual(a, b);
}

/** Day folder name for a date: the local date, `YYYY-MM-DD`. */
export function dayFolderName(date = new Date()): string {
	const y = date.getFullYear();
	const m = String(date.getMonth() + 1).padStart(2, '0');
	const d = String(date.getDate()).padStart(2, '0');
	return `${y}-${m}-${d}`;
}

function withSuffix(name: string, n: number): string {
	const dot = name.lastIndexOf('.');
	return `${name.slice(0, dot)}-${n}${name.slice(dot)}`;
}

/**
 * Saves one phone photo unchanged in the Day folder of its capture date under `dayRoot`. Without an
 * EXIF time, the date of the file on the phone (`modified`) counts. A `chosenDay` from the Owner
 * replaces both. A file with the same name and
 * size is skipped. Another size under the same name is saved with a suffix (`-2`, `-3`…).
 * Videos and other files are refused.
 */
export async function saveSend(
	dayRoot: string,
	name: string,
	bytes: Buffer,
	modified = new Date(),
	chosenDay?: string
): Promise<SendOutcome> {
	const extension = extname(name).toLowerCase();
	if (VIDEO_EXTENSIONS.has(extension)) throw new SendError(`${name}: videos are not sent.`);
	if (!PHOTO_EXTENSIONS.has(extension)) throw new SendError(`${name}: not a photo.`);
	if (chosenDay && !/^\d{4}-\d{2}-\d{2}$/.test(chosenDay)) {
		throw new SendError(`${chosenDay}: not a date.`);
	}
	const safe = name.replace(/[\\/:*?"<>|]/g, '_');

	// exiftool reads a file, so the photo lands beside the Day folders first.
	await mkdir(dayRoot, { recursive: true });
	const tmp = join(dayRoot, `.${randomBytes(8).toString('hex')}.tmp`);
	try {
		await writeFile(tmp, bytes);
		const day = chosenDay || ((await readCaptureDay(tmp)) ?? dayFolderName(modified));
		const folder = join(dayRoot, day);
		await mkdir(folder, { recursive: true });

		for (let n = 1; n < 1000; n++) {
			const candidate = join(folder, n === 1 ? safe : withSuffix(safe, n));
			let existing: number | null;
			try {
				existing = (await stat(candidate)).size;
			} catch {
				existing = null;
			}
			if (existing === null) {
				await rename(tmp, candidate);
				return { status: 'saved', name: candidate.slice(folder.length + 1), day };
			}
			if (existing === bytes.length) {
				return { status: 'skipped', name: candidate.slice(folder.length + 1), day };
			}
		}
		throw new SendError(`${name}: too many files with that name.`);
	} finally {
		await rm(tmp, { force: true });
	}
}

export class SendError extends Error {}
