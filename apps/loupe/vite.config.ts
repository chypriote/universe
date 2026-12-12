import { fileURLToPath } from 'node:url';
import { sveltekit } from '@sveltejs/kit/vite';
import adapter from '@sveltejs/adapter-node';
import { defineConfig } from 'vite';

export default defineConfig({
	// `#lib/x` -> src/lib/x, with no file extension (tsconfig `paths` does the same for types).
	resolve: { alias: { '#lib': fileURLToPath(new URL('./src/lib', import.meta.url)) } },
	plugins: [sveltekit({ adapter: adapter({ out: 'build' }) })],
	server: { host: '127.0.0.1', port: 5173 }
});
