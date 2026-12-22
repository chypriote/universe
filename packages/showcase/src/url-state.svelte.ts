import { goto } from '$app/navigation';
import { page } from '$app/state';
import { untrack } from 'svelte';

type Value = string | string[];

/**
 * Keeps the query of the address equal to the page's filter state. An empty value leaves its key
 * out, and the entry is replaced, so Back goes to the page before, not to the previous filter.
 * Read the first values from `page.url` when the component initialises. Call it while a component
 * initialises.
 */
export function syncQueryState(state: () => Record<string, Value>) {
	$effect(() => {
		const values = state();
		// Only the state triggers this: a changed address is the effect's own doing.
		untrack(() => {
			// A throwaway copy to edit, not state.
			// eslint-disable-next-line svelte/prefer-svelte-reactivity
			const url = new URL(page.url.href);
			for (const key of Object.keys(values)) url.searchParams.delete(key);
			for (const [key, value] of Object.entries(values))
				for (const item of [value].flat()) if (item) url.searchParams.append(key, item);
			if (url.href === page.url.href) return;
			void goto(url, { replace: true, shallow: true, state: page.state });
		});
	});
}
