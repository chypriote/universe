// Starts the built server on localhost. The launcher (scripts/launch.mjs) opens the window.
import { createServer } from 'node:http';
import { handler } from '../build/handler.js';

const port = Number(process.env.LOUPE_PORT ?? 4318);
const server = createServer(handler);
server.listen(port, '127.0.0.1', () => {
	console.log(`Loupe on http://localhost:${port}`);
});
