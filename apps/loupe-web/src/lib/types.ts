import type { PhotoView } from './server/photos';
import type { Critique, Decision } from './server/state';
import type { GroupMembership } from './server/groups';

export type { PhotoView, Decision };

export interface BatchPhoto extends PhotoView {
	decision: Decision | null;
	/** its place in `BatchView.groups` (`group` is the 1-based number), or null in no Group */
	group: (GroupMembership & { group: number }) | null;
	critique: Critique | null;
	/** the Sorter's Suggestion for this Photo, if any (never a Decision) */
	suggestion: { reason: string } | null;
}

export interface BatchGroup {
	/** names the Group by its Photos: another set of Photos is another key */
	key: string;
	/** Photo ids, in capture order */
	photos: string[];
}

export interface BatchView {
	dir: string;
	name: string;
	photos: BatchPhoto[];
	counts: { kept: number; rejected: number; undecided: number; total: number };
	/** the Groups (two or more Photos), in Batch order */
	groups: BatchGroup[];
}
