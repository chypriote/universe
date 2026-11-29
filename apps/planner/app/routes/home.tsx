import { Frame } from '../components/Frame';
import { regionIds } from '../lib/regions';

export function meta() {
	return [{ title: 'Planner' }];
}

export function loader() {
	return { regions: regionIds() };
}

export default function Home({ loaderData }: { loaderData: { regions: string[] } }) {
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
