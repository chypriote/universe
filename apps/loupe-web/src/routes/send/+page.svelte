<script lang="ts">
	/**
	 * The Send page on the phone. Choose photos; each is sent unchanged to a Day folder on the PC.
	 * Only photos are sent. The pairing token is kept on this phone, from the QR code.
	 */
	const KEY = 'loupe.token';

	let token = $state('');
	let files = $state<File[]>([]);
	let results = $state<
		{
			name: string;
			preview: string;
			status: 'waiting' | 'sending' | 'saved' | 'skipped' | 'refused';
			text: string;
		}[]
	>([]);
	let days = $state<string[]>([]);
	let sending = $state(false);
	let chosenDay = $state('');

	$effect(() => {
		const fromLink = /#t=([^&]+)/.exec(window.location.hash)?.[1];
		if (fromLink) {
			localStorage.setItem(KEY, fromLink);
			history.replaceState(null, '', window.location.pathname);
		}
		token = localStorage.getItem(KEY) ?? '';
	});

	const counts = $derived({
		saved: results.filter((r) => r.status === 'saved').length,
		skipped: results.filter((r) => r.status === 'skipped').length,
		refused: results.filter((r) => r.status === 'refused').length,
		done: results.filter((r) => r.status !== 'waiting' && r.status !== 'sending').length
	});
	const allSent = $derived(
		files.length > 0 && counts.saved + counts.skipped === files.length && !sending
	);

	function choose(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		files = Array.from(input.files ?? []);
		results = files.map((file) => ({
			name: file.name,
			preview: URL.createObjectURL(file),
			status: 'waiting',
			text: ''
		}));
		days = [];
	}

	async function send() {
		if (!token || files.length === 0 || sending) return;
		sending = true;
		for (let index = 0; index < files.length; index++) {
			results[index].status = 'sending';
			const body = new FormData();
			body.append('file', files[index]);
			body.append('modified', String(files[index].lastModified));
			body.append('day', chosenDay);
			try {
				const response = await fetch('/api/send', {
					method: 'POST',
					headers: { 'x-loupe-token': token },
					body
				});
				const data = (await response.json()) as { status?: string; day?: string; message?: string };
				if (!response.ok) {
					results[index] = {
						...results[index],
						status: 'refused',
						text: data.message ?? 'Refused.'
					};
				} else {
					if (data.day && !days.includes(data.day)) days.push(data.day);
					results[index] = {
						...results[index],
						status: data.status === 'skipped' ? 'skipped' : 'saved',
						text: data.status === 'skipped' ? 'already on the PC' : 'saved'
					};
				}
			} catch {
				results[index] = { ...results[index], status: 'refused', text: 'No connection to the PC.' };
			}
		}
		sending = false;
	}

	function forget() {
		localStorage.removeItem(KEY);
		token = '';
	}
</script>

<svelte:head><title>Send · Loupe</title></svelte:head>

<main>
	<h1 class="brand">[ LOUPE ] · SEND</h1>

	{#if !token}
		<p class="notice">This phone is not paired. Scan the QR code on the PC (Settings).</p>
	{:else}
		<details class="token">
			<summary>Token for the Loupe app</summary>
			<code>{token}</code>
		</details>
		<section>
			<label class="choose" for="photos">Choose photos</label>
			<input
				id="photos"
				type="file"
				accept="image/*,.heic,.dng,.nef"
				multiple
				onchange={choose}
				disabled={sending}
			/>
			<label class="date">
				Date (empty: capture date)
				<input type="date" bind:value={chosenDay} disabled={sending} />
			</label>
			<button class="send" onclick={send} disabled={files.length === 0 || sending || allSent}>
				{sending ? 'Sending…' : allSent ? 'Done' : `Send ${files.length || ''}`.trim()}
			</button>
		</section>

		{#if results.length > 0}
			<section>
				<div
					class="meter"
					role="progressbar"
					aria-label="Progress"
					aria-valuemin="0"
					aria-valuemax={results.length}
					aria-valuenow={counts.done}
				>
					{#each results as item, index (index)}
						<span
							class:on={item.status === 'saved' || item.status === 'skipped'}
							class:bad={item.status === 'refused'}
						></span>
					{/each}
				</div>
				<ul class="thumbs">
					{#each results as item, index (index)}
						<li class:sent={item.status === 'saved' || item.status === 'skipped'}>
							<img src={item.preview} alt={item.name} />
							{#if item.status === 'saved' || item.status === 'skipped'}<span class="check">
									✓
								</span>{/if}
						</li>
					{/each}
				</ul>
				<ul class="list">
					{#each results as item, index (index)}
						<li class:refused={item.status === 'refused'}>
							<span class="mark">
								{item.status === 'saved' || item.status === 'skipped'
									? '✓'
									: item.status === 'refused'
										? '✕'
										: ''}
							</span>
							<span class="name">{item.name}</span>
							<span class="state">{item.text}</span>
						</li>
					{/each}
				</ul>
				<dl class="counts">
					<div>
						<dt>Day folders</dt>
						<dd>{days.join(', ') || '—'}</dd>
					</div>
					<div>
						<dt>Saved</dt>
						<dd>{counts.saved}</dd>
					</div>
					<div>
						<dt>Already on the PC</dt>
						<dd>{counts.skipped}</dd>
					</div>
					<div>
						<dt>Refused</dt>
						<dd>{counts.refused}</dd>
					</div>
				</dl>
			</section>
		{/if}

		<button class="forget" onclick={forget}>Unpair this phone</button>
	{/if}
</main>

<style>
	.token {
		margin-bottom: 16px;
		overflow-wrap: anywhere;
		user-select: text;
	}
	:global(body) {
		background: var(--black);
		color: var(--text);
		font-family: 'JetBrains Mono', ui-monospace, monospace;
	}
	main {
		max-width: 520px;
		margin: 0 auto;
		padding: 16px;
		display: grid;
		gap: 24px;
	}
	.brand {
		margin: 0;
		font-size: 16px;
		color: var(--amber);
		letter-spacing: 0.06em;
	}
	section {
		display: grid;
		gap: 12px;
		position: relative;
	}
	.choose {
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 44px;
		border: 1px solid var(--rule-strong);
		color: var(--text);
		text-transform: uppercase;
		letter-spacing: 0.06em;
		cursor: pointer;
	}
	input[type='file'] {
		position: absolute;
		width: 1px;
		height: 1px;
		opacity: 0;
		overflow: hidden;
	}
	section:has(#photos:focus-visible) .choose {
		outline: 2px solid var(--amber);
		outline-offset: 2px;
	}
	section:has(#photos:disabled) .choose {
		opacity: 0.4;
		cursor: default;
	}
	.date {
		display: grid;
		gap: 4px;
		font-size: 11px;
		text-transform: uppercase;
		color: var(--muted);
	}
	.date input {
		min-height: 44px;
		border: 1px solid var(--rule-strong);
		background: transparent;
		color: var(--text);
		font: inherit;
		font-size: 16px;
		color-scheme: dark;
	}
	button {
		min-height: 44px;
		border: 1px solid var(--rule-strong);
		background: transparent;
		color: inherit;
		font: inherit;
		text-transform: uppercase;
		letter-spacing: 0.06em;
	}
	button.send {
		background: var(--amber);
		border-color: var(--amber);
		color: var(--on-amber);
	}
	button:disabled {
		opacity: 0.4;
	}
	.notice {
		border: 1px solid var(--rule-strong);
		padding: 16px;
		margin: 0;
	}
	.meter {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(8px, 1fr));
		gap: 2px;
	}
	.meter span {
		height: 8px;
		background: var(--meter-off);
	}
	.meter span.on {
		background: var(--amber);
	}
	.meter span.bad {
		background: var(--muted);
	}
	.thumbs {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 8px;
	}
	.thumbs li {
		position: relative;
		aspect-ratio: 1;
		border: 1px solid var(--rule);
	}
	.thumbs img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}
	.thumbs .check {
		position: absolute;
		right: 4px;
		bottom: 4px;
		background: var(--amber);
		color: var(--on-amber);
		padding: 0 4px;
	}
	.list {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.list li {
		display: grid;
		grid-template-columns: 20px 1fr auto;
		gap: 8px;
		padding: 8px 0;
		border-bottom: 1px solid var(--rule);
		font-size: 12px;
	}
	.list li.refused {
		color: var(--muted);
	}
	.mark {
		color: var(--amber);
	}
	.name {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.state {
		color: var(--muted);
		font-size: 11px;
		text-transform: uppercase;
	}
	.counts {
		display: grid;
		grid-template-columns: repeat(2, 1fr);
		gap: 8px 16px;
		margin: 0;
	}
	.counts div {
		display: grid;
	}
	.counts dt {
		font-size: 11px;
		text-transform: uppercase;
		color: var(--muted);
	}
	.counts dd {
		margin: 0;
		color: var(--amber);
		font-size: 16px;
	}
	.forget {
		color: var(--muted);
		font-size: 11px;
	}
</style>
