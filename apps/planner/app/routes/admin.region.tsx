import { Form, Link, redirect } from 'react-router';
import type { Region, Text } from '@universe/planner-engine';
import { cloudflareContext } from '../context';
import { applyChange, changeFromForm, draftsOf, writeEdits } from '../lib/edits';
import { isOwner } from '../lib/owner';
import { savePhotoChange } from '../lib/photoAction';
import { loadRegion, readEdits } from '../lib/regions';
import { TreeGraph } from '../components/TreeGraph';
import { nameOf } from '../lib/texts';
import type { Route } from './+types/admin.region';

export async function loader({ request, params, context }: Route.LoaderArgs) {
	const { env } = context.get(cloudflareContext);
	if (!(await isOwner(request, env))) throw redirect('/admin');
	const region = await loadRegion(params.id, env.FILES);
	if (!region) throw new Response('Unknown Region', { status: 404 });
	return { region, edits: await readEdits(env.FILES, params.id), drafts: draftsOf(region) };
}

export async function action({ request, params, context }: Route.ActionArgs) {
	const { env } = context.get(cloudflareContext);
	if (!(await isOwner(request, env))) throw redirect('/admin');
	const form = await request.formData();
	if (String(form.get('intent')).startsWith('photo-')) {
		await savePhotoChange(env.FILES, params.id, form);
		return redirect(`/admin/${params.id}`);
	}
	const change = changeFromForm(form);
	await writeEdits(
		env.FILES,
		params.id,
		applyChange(await readEdits(env.FILES, params.id), change)
	);
	return redirect(`/admin/${params.id}`);
}

function TextFields({ text }: { text: Text | undefined }) {
	return (
		<>
			<label>
				English <textarea name="en" defaultValue={text?.en ?? ''} rows={3} cols={50} />
			</label>
			<label>
				Local language <textarea name="local" defaultValue={text?.local ?? ''} rows={3} cols={50} />
			</label>
		</>
	);
}

export default function AdminRegion({ loaderData }: Route.ComponentProps) {
	const { region, edits, drafts } = loaderData;
	const items: { key: string; label: string; hub: string }[] = [
		...region.tree.stays
			.filter((stay, at, all) => all.findIndex((s) => s.textKey === stay.textKey) === at)
			.map((stay) => ({
				key: stay.textKey,
				label: `Stay in ${nameOf(region, stay.hub, 'en')}`,
				hub: stay.hub
			})),
		...region.tree.ways.map((way) => ({
			key: way.key,
			label: `Way ${nameOf(region, way.from, 'en')} to ${nameOf(region, way.to, 'en')} (${way.key})`,
			hub: way.from
		}))
	];
	return (
		<main>
			<p>
				<Link to="/admin">Admin</Link>
			</p>
			<h1>{region.name.en}</h1>
			<TreeGraph region={region} />
			<section>
				<h2>Texts still to write ({drafts.length})</h2>
				<ul>
					{drafts.map((draft) => (
						<li key={draft.key}>
							<a href={`#${draft.key}`}>{draft.key}</a> ({nameOf(region, draft.hub, 'en')})
						</li>
					))}
				</ul>
			</section>
			<section>
				<h2>Stay and Way texts</h2>
				{items.map((item) => (
					<Form method="post" key={item.key} id={item.key}>
						<h3>{item.label}</h3>
						<input type="hidden" name="key" value={item.key} />
						<TextFields text={region.texts[item.key]} />
						<button type="submit" name="intent" value="text">
							Save
						</button>
						{edits.texts?.[item.key] && (
							<button type="submit" name="intent" value="reset-text">
								Reset
							</button>
						)}
					</Form>
				))}
			</section>
			<section>
				<h2>Places</h2>
				{region.places.map((place) => (
					<PlaceForms
						key={place.id}
						region={region}
						id={place.id}
						edits={edits.places?.[place.id]}
					/>
				))}
			</section>
		</main>
	);
}

function PlaceForms(props: {
	region: Region;
	id: string;
	edits: { summary?: Text; tips?: Text; extra?: unknown } | undefined;
}) {
	const { region, id, edits } = props;
	const place = region.places.find((p) => p.id === id)!;
	const rows = [...place.extra, { label: { en: '', local: '' }, text: { en: '', local: '' } }];
	return (
		<details>
			<summary>{nameOf(region, id, 'en')}</summary>
			{(['summary', 'tips'] as const).map((field) => (
				<Form method="post" key={field}>
					<h4>{field}</h4>
					<input type="hidden" name="id" value={id} />
					<input type="hidden" name="field" value={field} />
					<TextFields text={place[field]} />
					<button type="submit" name="intent" value="place">
						Save
					</button>
					{edits?.[field] && (
						<button type="submit" name="intent" value="reset-place">
							Reset
						</button>
					)}
				</Form>
			))}
			<PhotoForms id={id} photos={place.photos} />
			<Form method="post">
				<h4>Extra entries</h4>
				<input type="hidden" name="id" value={id} />
				<input type="hidden" name="field" value="extra" />
				{rows.map((row, at) => (
					<div key={at}>
						<input name="label-en" placeholder="Label (English)" defaultValue={row.label.en} />
						<input name="label-local" placeholder="Label (local)" defaultValue={row.label.local} />
						<input name="text-en" placeholder="Text (English)" defaultValue={row.text.en} />
						<input name="text-local" placeholder="Text (local)" defaultValue={row.text.local} />
					</div>
				))}
				<button type="submit" name="intent" value="place">
					Save
				</button>
				{edits?.extra !== undefined && (
					<button type="submit" name="intent" value="reset-place">
						Reset
					</button>
				)}
			</Form>
		</details>
	);
}

function PhotoForms({ id, photos }: { id: string; photos: { url: string; credit: string }[] }) {
	const ids = (index?: number) => (
		<>
			<input type="hidden" name="id" value={id} />
			{index !== undefined && <input type="hidden" name="index" value={index} />}
		</>
	);
	const move = (index: number, to: number, label: string) => (
		<Form method="post">
			{ids(index)}
			<input type="hidden" name="to" value={to} />
			<button type="submit" name="intent" value="photo-move">
				{label}
			</button>
		</Form>
	);
	return (
		<div>
			<h4>Photos (the first is the cover)</h4>
			{photos.map((photo, index) => (
				<figure key={photo.url}>
					<img src={photo.url} alt="" width={160} loading="lazy" />
					<Form method="post">
						{ids(index)}
						<input name="credit" defaultValue={photo.credit} aria-label="Credit" />
						<button type="submit" name="intent" value="photo-credit">
							Save credit
						</button>
						<button type="submit" name="intent" value="photo-remove">
							Remove
						</button>
					</Form>
					{index > 0 && move(index, index - 1, 'Move up')}
					{index < photos.length - 1 && move(index, index + 1, 'Move down')}
					<Form method="post" encType="multipart/form-data">
						{ids(index)}
						<input type="file" name="file" accept="image/jpeg,image/png,image/webp" />
						<button type="submit" name="intent" value="photo-replace">
							Replace
						</button>
					</Form>
				</figure>
			))}
			<Form method="post" encType="multipart/form-data">
				{ids()}
				<input type="file" name="file" accept="image/jpeg,image/png,image/webp" />
				<input name="credit" placeholder="Credit" aria-label="New photo credit" />
				<button type="submit" name="intent" value="photo-add">
					Add photo
				</button>
			</Form>
		</div>
	);
}
