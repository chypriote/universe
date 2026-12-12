import { join } from 'node:path';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { afterAll, beforeEach, afterEach, describe, expect, it } from 'vitest';
import { exiftool } from 'exiftool-vendored';
import { applyFields } from '../src/lib/server/xmp';
import { critiquePhoto } from '../src/lib/server/critique';
import { setDecision } from '../src/lib/server/batch';
import { clearHistory } from '../src/lib/server/history';
import { installFakeClaude } from './fake-claude';
import { makeJpeg, makeRaw, removeFolder, tempFolder } from './helpers';

afterAll(() => exiftool.end());

let dir: string;
let root: string;

beforeEach(async () => {
	root = await tempFolder();
	process.env.LOUPE_DATA_DIR = join(root, 'data');
	process.env.FAKE_LOG = join(root, 'calls.log');
	process.env.FAKE_MODE = 'ok';
	delete process.env.FAKE_SCORE;
	await installFakeClaude(root);
	dir = await tempFolder();
	clearHistory();
	await makeRaw(join(dir, 'DSC_0001.NEF'), '2026:12:01 10:00:01');
	// A JPEG with the same base name: the preview comes from it, as in a real RAW + JPEG pair.
	await makeJpeg(join(dir, 'DSC_0001.JPG'), '2026:12:01 10:00:01');
	await makeJpeg(join(dir, 'IMG_0002.jpg'), '2026:12:01 10:00:02');
});

afterEach(async () => {
	delete process.env.LOUPE_CLAUDE;
	delete process.env.LOUPE_DATA_DIR;
	await removeFolder(root);
	await removeFolder(dir);
});

const sidecar = () => readFile(join(dir, 'DSC_0001.xmp'), 'utf8');

describe('XMP sidecar of a NEF Photo', () => {
	it('writes Rating -1 for a Rejected Photo, and removes it again when undecided', async () => {
		await setDecision(dir, 'DSC_0001', 'rejected');
		expect(await sidecar()).toContain('xmp:Rating="-1"');
		await setDecision(dir, 'DSC_0001', null);
		const after = await readdir(dir);
		expect(after).toContain('DSC_0001.xmp');
		expect(await sidecar()).not.toContain('xmp:Rating');
	});

	it('writes the Stars and the Critique title after a Critique', async () => {
		await critiquePhoto(dir, 'DSC_0001');
		const xml = await sidecar();
		expect(xml).toContain('xmp:Rating="4"');
		expect(xml).toContain('<rdf:li xml:lang="x-default">Still water</rdf:li>');
	});

	it('keeps the other fields of an existing sidecar', async () => {
		await writeFile(
			join(dir, 'DSC_0001.xmp'),
			`<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
 <rdf:Description rdf:about="" xmlns:xmp="http://ns.adobe.com/xap/1.0/" xmlns:crs="http://ns.adobe.com/camera-raw-settings/1.0/" xmp:Rating="2" crs:Exposure2012="+0.35">
  <dc:title xmlns:dc="http://purl.org/dc/elements/1.1/"><rdf:Alt><rdf:li xml:lang="x-default">Old title</rdf:li></rdf:Alt></dc:title>
 </rdf:Description>
</rdf:RDF></x:xmpmeta>`
		);
		await setDecision(dir, 'DSC_0001', 'rejected');
		const xml = await sidecar();
		expect(xml).toContain('xmp:Rating="-1"');
		expect(xml).toContain('crs:Exposure2012="+0.35"');
		expect(xml).toContain('Old title');
	});

	it('writes no sidecar for an undecided Photo with no Critique, nor for a JPEG alone', async () => {
		await setDecision(dir, 'IMG_0002', 'kept');
		await setDecision(dir, 'DSC_0001', null);
		expect((await readdir(dir)).filter((name) => name.endsWith('.xmp'))).toEqual([]);
	});
});

describe('applyFields', () => {
	it('adds the namespaces and turns a self-closing description into one with a title', () => {
		const xml = applyFields(
			'<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about=""/></rdf:RDF></x:xmpmeta>',
			{ rating: 3, title: 'Dune & sea' }
		);
		expect(xml).toContain('xmp:Rating="3"');
		expect(xml).toContain('xmlns:xmp="http://ns.adobe.com/xap/1.0/"');
		expect(xml).toContain('Dune &amp; sea');
		expect(xml).toContain('</rdf:Description>');
	});
});
