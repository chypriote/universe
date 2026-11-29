import { index, route, type RouteConfig } from '@react-router/dev/routes';

export default [
	index('routes/home.tsx'),
	route('plan/:id', 'routes/plan.tsx'),
	route('admin', 'routes/admin.tsx'),
	route('photos/:region/:place/:file', 'routes/photo.ts'),
	route('admin/:id', 'routes/admin.region.tsx'),
	route('regions/:id', 'routes/region.ts')
] satisfies RouteConfig;
