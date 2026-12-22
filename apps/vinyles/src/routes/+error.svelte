<script lang="ts">
	import { page } from '$app/state';
	import ErrorPage from '@universe/showcase/components/ErrorPage.svelte';
</script>

<ErrorPage status={page.status} />
