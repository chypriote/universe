import { Form, Link } from 'react-router';
import { cloudflareContext } from '../context';
import { isOwner, loginResponse, logoutResponse } from '../lib/owner';
import { regionIds } from '../lib/regions';
import type { Route } from './+types/admin';

export function meta() {
	return [{ title: 'Planner admin' }];
}

export async function loader({ request, context }: Route.LoaderArgs) {
	const { env } = context.get(cloudflareContext);
	return { owner: await isOwner(request, env), regions: regionIds() };
}

export async function action({ request, context }: Route.ActionArgs) {
	const { env } = context.get(cloudflareContext);
	const form = await request.formData();
	if (form.get('intent') === 'logout') return logoutResponse(env, '/admin');
	const response = await loginResponse(request, env, String(form.get('password') ?? ''), '/admin');
	return response ?? { error: 'Wrong password' };
}

export default function Admin({ loaderData, actionData }: Route.ComponentProps) {
	if (!loaderData.owner)
		return (
			<main>
				<h1>Planner admin</h1>
				<Form method="post">
					<label>
						Owner password <input type="password" name="password" autoComplete="current-password" />
					</label>{' '}
					<button type="submit">Log in</button>
				</Form>
				{actionData && 'error' in actionData && <p role="alert">{actionData.error}</p>}
			</main>
		);
	return (
		<main>
			<h1>Planner admin</h1>
			<ul>
				{loaderData.regions.map((id) => (
					<li key={id}>
						<Link to={`/admin/${id}`}>{id}</Link>
					</li>
				))}
			</ul>
			<Form method="post">
				<input type="hidden" name="intent" value="logout" />
				<button type="submit">Log out</button>
			</Form>
		</main>
	);
}
