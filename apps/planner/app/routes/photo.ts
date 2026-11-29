import { cloudflareContext } from '../context';
import type { Route } from './+types/photo';

/** An uploaded Place photo from R2. The file name holds a random id, so it never changes. */
export async function loader({ params, context }: Route.LoaderArgs) {
	const { env } = context.get(cloudflareContext);
	const file = await env.FILES.get(`photos/${params.region}/${params.place}/${params.file}`);
	if (!file) throw new Response('Not found', { status: 404 });
	return new Response(file.body, {
		headers: {
			'Content-Type': file.httpMetadata?.contentType ?? 'application/octet-stream',
			'Cache-Control': 'public, max-age=31536000, immutable'
		}
	});
}
