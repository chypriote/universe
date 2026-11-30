# 2. A framework-free engine package, and the app in React

Date: 2026-11-29. Decided by Nico.

All planning rules live in `packages/planner-engine`: plain TypeScript with no region, UI framework, storage, fetch or platform API. Its only state is the Saved trip, and its calls are pure and synchronous. It runs in the browser, in Node and in a Worker, so any layer can sit on top of it: the page, the local best-route tool, a later Zhongguo layer.

`apps/planner` keeps everything else: the pages, browser storage, file download and upload, map and PDF drawing, the Worker route that merges Owner edits (ADR 0001), the admin. The generator script lives in `packages/planner-generator`. The app is React with React Router in framework mode on Cloudflare, one app for pages, Region route and admin. It needs one more thin adapter in `packages/owner` for the cookie of a React app on a Worker; `auth.ts` and `session.ts` stay as they are.

The planner is the first React app in the repo. It is small, so it is the cheap place to start; later apps that are more interactive or data heavy will probably use React too.

## Considered options

- **SvelteKit, like Aviary**: reuses the Owner cookie helper and the Showcase Svelte parts, but the planner brings its own look and later apps are expected to use React.
- **Astro with islands, like Zhongguo**: the whole planner is interactive, so the islands would be the whole app.
- **Vite single-page app with a separate Worker**: two things to deploy and wire.
- **Engine inside `apps/planner`**: the best-route tool and any later layer would import from an app.
