import { readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

/**
 * Perceptual hash (pHash): 64 bits as 16 hex digits. A 32x32 grey image, a 2D DCT, the top-left
 * 8x8 block of low frequencies, and one bit per value above their median.
 */
export async function computePHash(jpegPath: string): Promise<string> {
	const pixels = await sharp(jpegPath).greyscale().resize(32, 32, { fit: 'fill' }).raw().toBuffer();
	const size = 32;
	const block = 8;
	const cosine = (k: number, n: number) => Math.cos(((2 * n + 1) * k * Math.PI) / (2 * size));

	// Row transform for the first 8 frequencies, then column transform.
	const rows: number[][] = [];
	for (let y = 0; y < size; y++) {
		const row: number[] = [];
		for (let u = 0; u < block; u++) {
			let sum = 0;
			for (let x = 0; x < size; x++) sum += pixels[y * size + x] * cosine(u, x);
			row.push(sum);
		}
		rows.push(row);
	}
	const coefficients: number[] = [];
	for (let v = 0; v < block; v++) {
		for (let u = 0; u < block; u++) {
			let sum = 0;
			for (let y = 0; y < size; y++) sum += rows[y][u] * cosine(v, y);
			coefficients.push(sum);
		}
	}

	const sorted = [...coefficients].sort((a, b) => a - b);
	const median = (sorted[31] + sorted[32]) / 2;
	let bits = 0n;
	for (const value of coefficients) {
		bits = (bits << 1n) | (value > median ? 1n : 0n);
	}
	return bits.toString(16).padStart(16, '0');
}

/** Number of bits that differ between two pHashes (0 to 64). */
export function hammingDistance(a: string, b: string): number {
	let diff = BigInt('0x' + a) ^ BigInt('0x' + b);
	let count = 0;
	while (diff > 0n) {
		count += Number(diff & 1n);
		diff >>= 1n;
	}
	return count;
}

/** Cached next to the preview: `<preview>.phash`. */
export async function cachedPHash(previewPath: string): Promise<string> {
	const cacheFile = `${previewPath}.phash`;
	try {
		return (await readFile(cacheFile, 'utf8')).trim();
	} catch {
		// not cached yet
	}
	const hash = await computePHash(previewPath);
	await writeFile(cacheFile, hash);
	return hash;
}
