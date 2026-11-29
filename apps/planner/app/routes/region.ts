import { cloudflareContext } from '../context';
import { loadRegion } from '../lib/regions';
import type { Route } from './+types/region';

export async function loader({ params, context }: Route.LoaderArgs) {
	const region = await loadRegion(params.id, context.get(cloudflareContext).env.FILES);
	if (!region) throw new Response('Unknown Region', { status: 404 });
	return Response.json(region, { headers: { 'Cache-Control': 'no-cache' } });
}
