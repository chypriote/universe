import type { PhotoView } from './server/photos';
import type { Decision } from './server/state';

export type { PhotoView, Decision };

export interface BatchPhoto extends PhotoView {
	decision: Decision | null;
}

export interface BatchView {
	dir: string;
	name: string;
	photos: BatchPhoto[];
	counts: { kept: number; rejected: number; undecided: number; total: number };
}
