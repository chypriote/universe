import type { Region, Trip, View } from '@universe/planner-engine';
import { downloadPdf, pdfModel } from '../lib/pdf';
import type { Lang } from '../lib/texts';

export function PdfButton(props: { region: Region; trip: Trip; view: View; lang: Lang }) {
	const { region, trip, view, lang } = props;
	return (
		<button
			type="button"
			className="btn btn-amber"
			onClick={() => downloadPdf(pdfModel(region, trip, view, lang), `itinerary-${region.id}.pdf`)}
		>
			Download the PDF
		</button>
	);
}
