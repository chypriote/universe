import { RouterContextProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import { issueToken } from '@universe/owner/auth';
import { loader, action } from '../app/routes/admin.region';
import { cloudflareContext } from '../app/context';
import { applyChange, changeFromForm, draftsOf } from '../app/lib/edits';
import { isOwner, loginResponse, logoutResponse } from '../app/lib/owner';
import { loadRegion } from '../app/lib/regions';
import { parseRegion } from '@universe/planner-engine';
import toy from '../../../packages/planner-engine/test/toy/region.json';
import type { Edits } from '../app/lib/merge';

const region = parseRegion(toy);
const secrets = { OWNER_PASSWORD: 'open sesame', JWT_SECRET: 'a secret', OWNER_COOKIE_DOMAIN: '' };
const stay = region.tree.stays[0];

function bucket() {
	const files = new Map<string, string>();
	return {
		files,
		get: async (key: string) =>
			files.has(key) ? ({ json: async () => JSON.parse(files.get(key)!) } as never) : null,
		put: async (key: string, value: string) => void files.set(key, value)
	};
}

function context(files: ReturnType<typeof bucket>) {
	const context = new RouterContextProvider();
	context.set(cloudflareContext, { env: { ...secrets, FILES: files } as never, ctx: {} as never });
	return context;
}

const owner = async () => ({ Cookie: `owner=${await issueToken(secrets.JWT_SECRET)}` });
const post = async (fields: Record<string, string>, headers?: Record<string, string>) => {
	const body = new URLSearchParams(fields);
	return new Request('http://localhost/admin/toy', { method: 'POST', body, headers });
};

describe('Owner login', () => {
	it('accepts a session made by another app and refuses a Visitor', async () => {
		expect(await isOwner(new Request('http://x/', { headers: await owner() }), secrets)).toBe(true);
		expect(await isOwner(new Request('http://x/'), secrets)).toBe(false);
		expect(
			await isOwner(new Request('http://x/', { headers: { Cookie: 'owner=nope' } }), secrets)
		).toBe(false);
	});

	it('logs in with the password and logs out', async () => {
		const ok = await loginResponse(
			new Request('https://x/admin'),
			secrets,
			'open sesame',
			'/admin'
		);
		expect(ok?.status).toBe(303);
		expect(ok?.headers.get('Set-Cookie')).toContain('owner=');
		expect(
			await loginResponse(new Request('https://x/admin'), secrets, 'wrong', '/admin')
		).toBeNull();
		expect(logoutResponse(secrets, '/admin').headers.get('Set-Cookie')).toContain('Max-Age=0');
	});

	it('asks to log in at /admin/<region> without a session', async () => {
		const run = loader({
			request: new Request('http://x/admin/toy'),
			params: { id: 'toy' },
			context: context(bucket())
		} as never);
		await expect(run).rejects.toMatchObject({ status: 302 });
	});
});

describe('admin edits', () => {
	it('shows an edit on the public Region with no publish step, and a reset removes it', async () => {
		const files = bucket();
		const save = await action({
			request: await post(
				{ intent: 'text', key: stay.textKey, en: 'Edited', local: 'Edited local' },
				await owner()
			),
			params: { id: 'toy' },
			context: context(files)
		} as never);
		expect((save as Response).status).toBe(302);
		const live = await loadRegion('toy', files);
		expect(live!.texts[stay.textKey]).toEqual({ en: 'Edited', local: 'Edited local' });

		await action({
			request: await post({ intent: 'reset-text', key: stay.textKey }, await owner()),
			params: { id: 'toy' },
			context: context(files)
		} as never);
		expect((await loadRegion('toy', files))!.texts[stay.textKey]).toBeUndefined();
	});

	it('refuses a change from a Visitor', async () => {
		const files = bucket();
		const run = action({
			request: await post({ intent: 'text', key: stay.textKey, en: 'x', local: 'y' }),
			params: { id: 'toy' },
			context: context(files)
		} as never);
		await expect(run).rejects.toMatchObject({ status: 302 });
		expect(files.files.size).toBe(0);
	});

	it('edits a Place summary, tips and Extra entries and resets them one by one', () => {
		const place = region.places[0].id;
		const text = { en: 'a', local: 'b' };
		let edits: Edits = applyChange({}, { kind: 'place', id: place, field: 'summary', text });
		edits = applyChange(edits, {
			kind: 'place',
			id: place,
			field: 'extra',
			extra: [{ label: text, text }]
		});
		expect(Object.keys(edits.places![place])).toEqual(['summary', 'extra']);
		edits = applyChange(edits, { kind: 'reset-place', id: place, field: 'summary' });
		expect(Object.keys(edits.places![place])).toEqual(['extra']);
		edits = applyChange(edits, { kind: 'reset-place', id: place, field: 'extra' });
		expect(edits.places).toEqual({});
	});

	it('reads Extra rows from the form and drops empty ones', () => {
		const form = new FormData();
		form.set('intent', 'place');
		form.set('id', 'p');
		form.set('field', 'extra');
		for (const [name, values] of Object.entries({
			'label-en': ['Opening', ''],
			'label-local': ['', ''],
			'text-en': ['9 to 5', ''],
			'text-local': ['', '']
		}))
			for (const value of values) form.append(name, value);
		expect(changeFromForm(form)).toEqual({
			kind: 'place',
			id: 'p',
			field: 'extra',
			extra: [{ label: { en: 'Opening', local: '' }, text: { en: '9 to 5', local: '' } }]
		});
	});
});

describe('draftsOf', () => {
	it('lists unwritten and half-written texts, sorted by Hub, and drops a text once both languages are written', () => {
		const all = draftsOf(region);
		const hubs = all.map((d) => region.tree.hubs.indexOf(d.hub));
		expect(hubs).toEqual([...hubs].sort((a, b) => a - b));
		const half = { ...region, texts: { [stay.textKey]: { en: 'Only English', local: '' } } };
		expect(draftsOf(half).some((d) => d.key === stay.textKey)).toBe(true);
		const written = { ...region, texts: { [stay.textKey]: { en: 'a', local: 'b' } } };
		expect(draftsOf(written).some((d) => d.key === stay.textKey)).toBe(false);
	});
});
