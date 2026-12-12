<script lang="ts">
	/**
	 * The Send page on the phone. Choose photos; each is sent unchanged to the PC's Day folder.
	 * Only photos are sent. The pairing token is kept on this phone, from the QR code.
	 */
	const KEY = 'loupe.token';

	let token = $state('');
	let files = $state<File[]>([]);
	let results = $state<
		{
			name: string;
			status: 'waiting' | 'sending' | 'saved' | 'skipped' | 'refused';
			text: string;
		}[]
	>([]);
	let day = $state('');
	let sending = $state(false);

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

	function choose(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		files = Array.from(input.files ?? []);
		results = files.map((file) => ({ name: file.name, status: 'waiting', text: '' }));
		day = '';
	}

	async function send() {
		if (!token || files.length === 0 || sending) return;
		sending = true;
		for (let index = 0; index < files.length; index++) {
			results[index].status = 'sending';
			const body = new FormData();
			body.append('file', files[index]);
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
					day = data.day ?? day;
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

<main>
	<h1 class="brand">[ LOUPE ] · SEND</h1>

	{#if !token}
		<p class="notice">This phone is not paired. Scan the QR code on the PC (Settings).</p>
	{:else}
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
			<button class="send" onclick={send} disabled={files.length === 0 || sending}>
				{sending ? 'Sending…' : `Send ${files.length || ''}`.trim()}
			</button>
		</section>

		{#if results.length > 0}
			<section>
				<div class="meter" aria-label="Progress">
					{#each results as item, index (index)}
						<span
							class:on={item.status === 'saved' || item.status === 'skipped'}
							class:bad={item.status === 'refused'}
						></span>
					{/each}
				</div>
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
						<dt>Day folder</dt>
						<dd>{day || '—'}</dd>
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
	:global(body) {
		background: #000;
		color: #d6d6d6;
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
		color: #f0a830;
		letter-spacing: 0.06em;
	}
	section {
		display: grid;
		gap: 12px;
	}
	.choose {
		font-size: 11px;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: #8c8c8c;
	}
	input[type='file'] {
		color: #d6d6d6;
	}
	button {
		min-height: 44px;
		border: 1px solid #4a4a4a;
		background: transparent;
		color: inherit;
		font: inherit;
		text-transform: uppercase;
		letter-spacing: 0.06em;
	}
	button.send {
		background: #f0a830;
		border-color: #f0a830;
		color: #000;
	}
	button:disabled {
		opacity: 0.4;
	}
	.notice {
		border: 1px solid #4a4a4a;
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
		background: #2e2e2e;
	}
	.meter span.on {
		background: #f0a830;
	}
	.meter span.bad {
		background: #8c8c8c;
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
		border-bottom: 1px solid #262626;
		font-size: 12px;
	}
	.list li.refused {
		color: #8c8c8c;
	}
	.mark {
		color: #f0a830;
	}
	.name {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.state {
		color: #8c8c8c;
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
		color: #8c8c8c;
	}
	.counts dd {
		margin: 0;
		color: #f0a830;
		font-size: 16px;
	}
	.forget {
		color: #8c8c8c;
		font-size: 11px;
	}
</style>
