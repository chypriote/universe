import { Frame } from '../components/Frame';
import { regionIds } from '../lib/regions';
import { shareMeta } from '../lib/share';
import type { Route } from './+types/home';

export function meta({ loaderData }: Route.MetaArgs) {
	return shareMeta({ title: 'Planner', origin: loaderData.origin, path: '/' });
}

export function loader({ request }: Route.LoaderArgs) {
	return { regions: regionIds(), origin: new URL(request.url).origin };
}

export default function Home({ loaderData }: Route.ComponentProps) {
	return (
		<Frame narrow>
			<h1>Where do you go?</h1>
			<ul className="plain-list">
				{loaderData.regions.map((id) => (
					<li key={id}>
						<a href={`/plan/${id}`} className="card panel">
							{id}
						</a>
					</li>
				))}
			</ul>
		</Frame>
	);
}
