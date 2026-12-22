import { describe, expect, it } from 'vitest';
import { newTeamName } from './team-name';

describe('newTeamName', () => {
	it('answers the trimmed name of a new Team only', () => {
		expect(newTeamName({ name: ' Odense ', kind: 'club', countryId: 1 })).toBe('Odense');
		expect(newTeamName({ teamId: 3 })).toBeNull();
		expect(newTeamName(null)).toBeNull();
	});
});
