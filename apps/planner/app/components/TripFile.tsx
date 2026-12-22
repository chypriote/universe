import type { Region, Trip } from '@universe/planner-engine';
import { exportName, exportTrip, importTrip } from '../lib/tripfile';
import type { Lang } from '../lib/texts';

export function TripFile(props: {
	region: Region;
	trip: Trip;
	lang: Lang;
	onImport: (trip: Trip, message?: string) => void;
	onError: (message: string) => void;
	/** Show only one of the two actions. */
	only?: 'import' | 'export';
}) {
	const { region, trip, lang, onImport, onError, only } = props;
	const download = () => {
		const url = URL.createObjectURL(new Blob([exportTrip(trip)], { type: 'application/json' }));
		const link = document.createElement('a');
		link.href = url;
		link.download = exportName(trip);
		link.click();
		URL.revokeObjectURL(url);
	};
	const load = async (file: File | undefined) => {
		if (!file) return;
		const result = importTrip(region, await file.text(), lang);
		if ('error' in result) onError(result.error);
		else onImport(result.trip, result.message);
	};
	return (
		<section className="card panel">
			<h2>Saved trip</h2>
			<div className="row">
				{only !== 'import' && (
					<button type="button" className="btn" onClick={download}>
						Export
					</button>
				)}
				{only !== 'export' && (
					<label className="btn file-btn">
						Import a Saved trip file (replaces the trip in this browser)
						<input
							type="file"
							accept="application/json,.json"
							onChange={(e) => load(e.target.files?.[0])}
						/>
					</label>
				)}
			</div>
		</section>
	);
}
