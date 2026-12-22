<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { cleanMainPictures } from '#lib/clean-pictures';

	/** Owner only: removes the background of the Main Pictures that came in through the server. */
	let {
		kits
	}: { kits: { id: number; mainPictureKey: string | null; mainPictureVersion: number }[] } =
		$props();

	let running = false;

	async function clean(list: typeof kits) {
		if (running) return;
		running = true;
		let changed: number;
		try {
			({ changed } = await cleanMainPictures(list));
		} finally {
			running = false;
		}
		if (changed) await invalidateAll();
	}

	$effect(() => {
		void clean(kits);
	});
</script>
