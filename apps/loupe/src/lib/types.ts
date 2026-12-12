import type { PhotoView } from './server/photos';
import type { Critique, Decision } from './server/state';
import type { GroupMembership } from './server/groups';

export type { PhotoView, Decision };

export interface BatchPhoto extends PhotoView {
	decision: Decision | null;
	group: GroupMembership | null;
	critique: Critique | null;
	/** the Sorter's Suggestion for this Photo, if any (never a Decision) */
	suggestion: { reason: string } | null;
}

export interface BatchView {
	dir: string;
	name: string;
	photos: BatchPhoto[];
	counts: { kept: number; rejected: number; undecided: number; total: number };
	/** number of Groups (two or more Photos) in the Batch */
	groups: number;
}
