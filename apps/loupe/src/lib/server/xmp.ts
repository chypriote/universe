import { readFile, rename, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { starsFor } from '../stars';
import type { BatchState } from './state';

/**
 * The XMP sidecar of a NEF Photo (`photo.xmp` next to the NEF; ADR 0002). Loupe writes two
 * fields: xmp:Rating (-1 for Rejected, otherwise the Stars) and dc:title (the Critique title).
 * Every other field already in a sidecar is kept as it is.
 */
export interface SidecarFields {
	/** `-1` for Rejected, `1` to `5` for Stars, or `undefined` to leave the Rating alone */
	rating?: number;
	/** the Critique title, or `undefined` to leave the title alone */
	title?: string;
	/** true to remove the two fields Loupe writes (an Undecided Photo with no Critique) */
	clear?: boolean;
}

/**
 * What a photo editor is told about a Photo (ADR 0002), in a sidecar and in a copy. Rejected:
 * rating -1. Otherwise, with a Critique: the Stars and its title. Otherwise nothing.
 */
export function editorFields(
	state: Pick<BatchState, 'decisions' | 'critiques'>,
	id: string
): SidecarFields {
	const critique = state.critiques[id];
	if (state.decisions[id] === 'rejected') return { rating: -1, title: critique?.title };
	if (critique) return { rating: starsFor(critique.score), title: critique.title };
	return { clear: true };
}

/** The byte order mark the XMP packet header carries. */
const BOM = '\u{FEFF}';

const XMP_NS = 'http://ns.adobe.com/xap/1.0/';
const DC_NS = 'http://purl.org/dc/elements/1.1/';

function escapeXml(text: string): string {
	return text
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;');
}

const titleBlock = (title: string) =>
	`<dc:title>\n     <rdf:Alt>\n      <rdf:li xml:lang="x-default">${escapeXml(title)}</rdf:li>\n     </rdf:Alt>\n    </dc:title>`;

/** A sidecar as Lightroom writes one, made from nothing. */
function newSidecar(fields: SidecarFields): string {
	const rating = fields.rating === undefined ? '' : ` xmp:Rating="${fields.rating}"`;
	const title = fields.title === undefined ? '' : `\n   ${titleBlock(fields.title)}`;
	return `<?xpacket begin="${BOM}" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/" x:xmptk="Loupe">
 <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
  <rdf:Description rdf:about="" xmlns:xmp="${XMP_NS}" xmlns:dc="${DC_NS}"${rating}>${title}
  </rdf:Description>
 </rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>
`;
}

/** Applies the fields to an existing sidecar's text, leaving every other part as it is. */
export function applyFields(xml: string, fields: SidecarFields): string {
	let out = xml;
	const descStart = /<rdf:Description\b[^>]*?(\/?)>/.exec(out);
	if (!descStart) {
		throw new Error('The XMP sidecar has no rdf:Description.');
	}

	if (fields.clear) {
		out = out.replace(/\s+xmp:Rating="[^"]*"/, '');
		out = out.replace(/<dc:title>[\s\S]*?<\/dc:title>\s*/, '');
		return out;
	}

	if (fields.rating !== undefined) {
		const tag = /<rdf:Description\b[^>]*?\/?>/.exec(out)![0];
		const rated = /\sxmp:Rating="[^"]*"/.test(tag)
			? tag.replace(/\sxmp:Rating="[^"]*"/, ` xmp:Rating="${fields.rating}"`)
			: tag.replace(/(\/?>)$/, ` xmp:Rating="${fields.rating}"$1`);
		out = out.replace(tag, rated);
	}

	if (fields.title !== undefined) {
		if (/<dc:title>[\s\S]*?<\/dc:title>/.test(out)) {
			out = out.replace(/<dc:title>[\s\S]*?<\/dc:title>/, titleBlock(fields.title));
		} else {
			const tag = /<rdf:Description\b[^>]*?\/?>/.exec(out)![0];
			const opened = tag.endsWith('/>') ? tag.slice(0, -2) + '>' : tag;
			const block = `\n   ${titleBlock(fields.title)}`;
			if (tag.endsWith('/>')) {
				out = out.replace(tag, `${opened}${block}\n  </rdf:Description>`);
			} else {
				out = out.replace(/<\/rdf:Description>/, `   ${block}\n  </rdf:Description>`);
			}
		}
	}

	// The namespaces Loupe uses must be declared on the description.
	const tag = /<rdf:Description\b[^>]*?\/?>/.exec(out)![0];
	let declared = tag;
	if (!/xmlns:xmp=/.test(declared))
		declared = declared.replace(/(\/?>)$/, ` xmlns:xmp="${XMP_NS}"$1`);
	if (!/xmlns:dc=/.test(declared)) declared = declared.replace(/(\/?>)$/, ` xmlns:dc="${DC_NS}"$1`);
	return out.replace(tag, declared);
}

/** Writes the sidecar at `path`, creating it when it does not exist. */
export async function writeSidecar(path: string, fields: SidecarFields): Promise<void> {
	let existing: string | null;
	try {
		await stat(path);
		existing = await readFile(path, 'utf8');
	} catch {
		existing = null;
	}
	const next =
		existing === null ? (fields.clear ? null : newSidecar(fields)) : applyFields(existing, fields);
	if (next === null || next === existing) return;
	const tmp = `${path}.${process.pid}.tmp`;
	await writeFile(tmp, next);
	await rename(tmp, path);
}

export function sidecarPath(dir: string, rawName: string): string {
	const stem = rawName.slice(0, rawName.lastIndexOf('.'));
	return join(dir, `${stem}.xmp`);
}
