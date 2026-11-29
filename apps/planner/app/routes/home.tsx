import { regionIds } from '../lib/regions';

export function meta() {
	return [{ title: 'Planner' }];
}

export function loader() {
	return { regions: regionIds() };
}

export default function Home({ loaderData }: { loaderData: { regions: string[] } }) {
	return (
		<main>
			<h1>Planner</h1>
			<ul>
				{loaderData.regions.map((id) => (
					<li key={id}>
						<a href={`/regions/${id}`}>{id}</a>
					</li>
				))}
			</ul>
		</main>
	);
}
