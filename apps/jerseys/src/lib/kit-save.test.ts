import { describe, expect, it, vi } from 'vitest';
import { createKitSave } from './kit-save';

const fields = {
	team: { name: ' Odense ', kind: 'club', countryId: 1 },
	season: '2024',
	kitType: 'home',
	comment: ' ',
	mainPicture: null,
	mainPictureUrl: ' '
} as const;

const setup = (warning: string | null) => {
	const ask = vi.fn(async () => warning);
	const post = vi.fn(async () => ({ ok: true, alreadyOwned: false }) as const);
	const upload = vi.fn(async () => null);
	return { ask, post, save: createKitSave({ ask, post, upload }) };
};

describe('createKitSave', () => {
	it('warns once about a new Team, then sends on the second Save', async () => {
		const { ask, post, save } = setup('Not on TheSportsDB');
		expect(await save('?/addKit', fields)).toEqual({ ok: false, error: 'Not on TheSportsDB' });
		expect(post).not.toHaveBeenCalled();
		expect(await save('?/addKit', fields)).toMatchObject({ ok: true });
		expect(ask.mock.calls).toEqual([[{ name: 'Odense', kind: 'club', countryId: 1 }]]);
		expect(post).toHaveBeenCalledWith(
			'?/addKit',
			{
				team: fields.team,
				season: '2024',
				kitType: 'home',
				comment: undefined,
				mainPictureUrl: undefined
			},
			null
		);
	});

	it('does nothing on a second Save during the check', async () => {
		const { post, save } = setup('Not on TheSportsDB');
		const first = save('?/addKit', fields);
		expect(await save('?/addKit', fields)).toBeNull();
		expect(await first).toEqual({ ok: false, error: 'Not on TheSportsDB' });
		expect(post).not.toHaveBeenCalled();
	});
});
