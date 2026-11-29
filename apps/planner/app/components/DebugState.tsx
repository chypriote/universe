import { useState } from 'react';

/** TEMPORARY: remove when the Planner leaves development. */
export function DebugState({ state }: { state: unknown }) {
	const [copied, setCopied] = useState(false);
	const json = JSON.stringify(state);
	const copy = async () => {
		await navigator.clipboard.writeText(json);
		setCopied(true);
	};
	return (
		<details className="card panel">
			<summary className="muted">Debug state (temporary, for development)</summary>
			<p>
				<button type="button" className="btn btn-small" onClick={copy}>
					{copied ? 'Copied' : 'Copy'}
				</button>
			</p>
			<pre style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>{json}</pre>
		</details>
	);
}
