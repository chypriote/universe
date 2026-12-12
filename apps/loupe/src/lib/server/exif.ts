import { stat } from 'node:fs/promises';
import { ExifDateTime, exiftool } from 'exiftool-vendored';

export interface CaptureTime {
	date: Date;
	/** false when the file had no EXIF time and the file time is used instead */
	fromExif: boolean;
}

/** EXIF DateTimeOriginal with SubSecTimeOriginal; file modification time when missing. */
export async function readCaptureTime(file: string): Promise<CaptureTime> {
	try {
		const tags = await exiftool.read(file, ['-DateTimeOriginal', '-SubSecTimeOriginal']);
		const original = tags.DateTimeOriginal;
		if (original instanceof ExifDateTime) {
			const date = original.toDate();
			const sub = typeof tags.SubSecTimeOriginal === 'string' ? tags.SubSecTimeOriginal : '';
			if (/^\d+$/.test(sub)) {
				date.setMilliseconds(Math.floor(Number(`0.${sub}`) * 1000));
			}
			return { date, fromExif: true };
		}
	} catch {
		// An unreadable EXIF block counts as no EXIF time.
	}
	const info = await stat(file);
	return { date: info.mtime, fromExif: false };
}
