import type { KitType, TeamChoice, TeamInput } from '#lib/server/catalog/types';
import type { Outcome } from './forms';
import { newTeamName, unknownTeamMessage } from './team-name';

/**
 * Sends a save that may add a Team. Warns once about a new Team TheSportsDB does not know: a second
 * Save adds it anyway. A call while one runs does nothing and answers null.
 */
export function createTeamSave(ask = unknownTeamMessage) {
	let warned = '';
	let running = false;
	return async (team: TeamInput | null, send: () => Promise<Outcome>): Promise<Outcome | null> => {
		if (running) return null;
		running = true;
		try {
			if (team && team.name !== warned) {
				warned = team.name;
				const message = await ask(team);
				if (message) return { ok: false, error: message };
			}
			return await send();
		} finally {
			running = false;
		}
	};
}

export interface KitFieldValues {
	team: TeamChoice;
	season: string;
	kitType: KitType;
	comment: string;
	mainPicture: File | null;
	mainPictureUrl: string;
}

/** The save of a Kit form. `extra` is what the form adds to the Kit fields. */
export function createKitSave({
	upload,
	post,
	ask
}: {
	upload: (file: File | null) => Promise<Blob | string | null>;
	post: (action: string, payload: unknown, mainPicture: Blob | null) => Promise<Outcome>;
	ask?: typeof unknownTeamMessage;
}) {
	const save = createTeamSave(ask);
	return (action: string, fields: KitFieldValues, extra: object = {}) => {
		const { team, season, kitType, comment, mainPicture, mainPictureUrl } = fields;
		const name = newTeamName(team);
		return save(name && !('teamId' in team) ? { ...team, name } : null, async () => {
			const picture = await upload(mainPicture);
			if (typeof picture === 'string') return { ok: false, error: picture };
			const input = {
				...extra,
				team,
				season,
				kitType,
				comment: comment.trim() || undefined,
				mainPictureUrl: mainPictureUrl.trim() || undefined
			};
			return post(action, input, picture);
		});
	};
}
