import { cloudflareContext } from '../context';
import { Frame } from '../components/Frame';
import { homeCard, loadRegion, regionIds } from '../lib/regions';
import { shareMeta } from '../lib/share';
import type { Route } from './+types/home';

export function meta({ loaderData }: Route.MetaArgs) {
	return shareMeta({ title: 'Planner', origin: loaderData.origin, path: '/' });
}

export async function loader({ request, context }: Route.LoaderArgs) {
	const files = context.get(cloudflareContext).env.FILES;
	const regions = await Promise.all(regionIds().map((id) => loadRegion(id, files)));
	return {
		regions: regions.flatMap((region) => (region ? [homeCard(region)] : [])),
		origin: new URL(request.url).origin
	};
}

export default function Home({ loaderData }: Route.ComponentProps) {
	return (
		<Frame narrow>
			<h1>Where do you go?</h1>
			<ul className="plain-list">
				{loaderData.regions.map((region) => (
					<li key={region.id}>
						<a href={`/plan/${region.id}`} className="card panel region">
							{region.photo ? (
								<img src={region.photo.url} alt="" title={region.photo.credit} loading="lazy" />
							) : (
								<div className="no-photo" />
							)}
							<span className="region-name">
								{region.name}
								<span lang="zh" className="region-local">
									{region.local}
								</span>
							</span>
						</a>
					</li>
				))}
			</ul>
		</Frame>
	);
}
