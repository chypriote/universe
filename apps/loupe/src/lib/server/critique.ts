import { join } from 'node:path';
import critiquePrompt from '../../../prompts/critique.md?raw';
import { runClaude } from './claude';
export { starsFor } from './stars';
import { imageFor } from './images';
import { cacheDir } from './paths';
import { listPhotoFiles } from './photos';
import { updateState, type Critique } from './state';
import { sidecarsAfterWrite } from './sidecars';

const score = { type: 'integer', minimum: 1, maximum: 10 } as const;
const criterion = {
	type: 'object',
	properties: { score, text: { type: 'string' } },
	required: ['score', 'text'],
	additionalProperties: false
} as const;

export const CRITIQUE_SCHEMA = {
	type: 'object',
	properties: {
		title: { type: 'string' },
		score,
		impact: criterion,
		composition: criterion,
		originality: criterion
	},
	required: ['title', 'score', 'impact', 'composition', 'originality'],
	additionalProperties: false
} as const;

/**
 * The Critique of one Photo: Claude reads its preview with the Sonnet model. A new Critique
 * replaces the old one. A failure throws and leaves the old Critique in place.
 */
export async function critiquePhoto(dir: string, id: string): Promise<void> {
	const photo = (await listPhotoFiles(dir)).find((p) => p.id === id);
	if (!photo) throw new Error('No such Photo in this Batch.');
	const preview = await imageFor(
		{ path: join(dir, photo.source), kind: photo.sourceKind },
		'preview',
		cacheDir()
	);
	const output = (await runClaude({
		model: 'sonnet',
		prompt: `${critiquePrompt}${preview}\n`,
		schema: CRITIQUE_SCHEMA,
		readFrom: cacheDir()
	})) as Omit<Critique, 'createdAt'>;

	const critique: Critique = {
		title: output.title,
		score: output.score,
		impact: output.impact,
		composition: output.composition,
		originality: output.originality,
		createdAt: new Date().toISOString()
	};
	await updateState(
		dir,
		(state) => ({ ...state, critiques: { ...state.critiques, [id]: critique } }),
		sidecarsAfterWrite(dir)
	);
}
