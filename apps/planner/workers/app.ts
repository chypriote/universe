import { RouterContextProvider, createRequestHandler } from 'react-router';
import { cloudflareContext } from '../app/context';

const handler = createRequestHandler(() => import('virtual:react-router/server-build'));

export default {
	async fetch(request, env, ctx) {
		const context = new RouterContextProvider();
		context.set(cloudflareContext, { env, ctx });
		return handler(request, context);
	}
} satisfies ExportedHandler<Env>;
