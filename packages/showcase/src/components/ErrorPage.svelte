<script lang="ts">
	import { Button as UiButton } from './ui/button/index.js';

	let { status }: { status: number } = $props();

	const notFound = $derived(status === 404);
</script>

<main id="main" class="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-16 text-center">
	<h1>{notFound ? 'Page not found' : 'Something went wrong'}</h1>
	<p class="text-sm font-bold text-foreground" role="status">
		{notFound ? 'No page lives at this address.' : 'Try again from the home page.'}
	</p>
	<UiButton variant="neutral" href="/">Home</UiButton>
</main>
