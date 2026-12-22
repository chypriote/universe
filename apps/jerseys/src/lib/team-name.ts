import type { TeamChoice, TeamInput } from '#lib/server/catalog/types';

/** The name of a Team the Owner is adding, or null for an existing Team. */
export function newTeamName(team: TeamChoice | null) {
	return team && !('teamId' in team) ? team.name.trim() || null : null;
}

/** A warning when TheSportsDB has no such Team. Null when it has one or cannot be asked. */
export async function unknownTeamMessage(team: TeamInput): Promise<string | null> {
	try {
		const query = new URLSearchParams({
			name: team.name,
			kind: team.kind,
			countryId: String(team.countryId)
		});
		const response = await fetch(`/api/teams/match?${query}`);
		if (!response.ok) return null;
		const { known } = (await response.json()) as { known: boolean };
		return known ? null : `“${team.name}” is not on TheSportsDB. Save again to add it anyway.`;
	} catch {
		return null;
	}
}
