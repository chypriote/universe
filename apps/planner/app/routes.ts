import { index, route, type RouteConfig } from '@react-router/dev/routes';

export default [
	index('routes/home.tsx'),
	route('regions/:id', 'routes/region.ts')
] satisfies RouteConfig;
