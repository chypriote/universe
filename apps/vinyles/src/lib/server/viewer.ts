import { ownerToken } from '@universe/owner/cookie';
import type { Cookies } from '@sveltejs/kit';
import type {
	Acquisition,
	Catalog,
	HiddenAcquisition,
	ListRecordsResult,
	RecordView
} from './catalog/types';

export async function isOwnerRequest(catalog: Catalog, cookies: Cookies): Promise<boolean> {
	const token = ownerToken(cookies);
	return token !== '' && (await catalog.verifyToken(token));
}

/** Only the Owner gets Acquisition kind, Store, price and giver, and the total spent. */
export function forViewer(
	result: ListRecordsResult,
	isOwner: boolean
): {
	records: (Omit<RecordView, 'acquisition'> & { acquisition: Acquisition | HiddenAcquisition })[];
	totals: { recordCount: number; totalSpentCents?: number };
} {
	if (isOwner) return result;
	return {
		records: result.records.map(
			(r): Omit<RecordView, 'acquisition'> & { acquisition: HiddenAcquisition } => ({
				...r,
				acquisition: { kind: 'hidden', date: r.acquisition.date }
			})
		),
		totals: { recordCount: result.totals.recordCount }
	};
}
