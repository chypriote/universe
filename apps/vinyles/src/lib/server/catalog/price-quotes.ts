/**
 * The rules of a Price Quote. Its source is one of three: typed by the Owner (stored without a url),
 * read from a Product Link page, or found by a Store search.
 */
import { and, eq, exists, isNotNull, isNull } from 'drizzle-orm';
import type { DrizzleD1Database } from 'drizzle-orm/d1';
import { priceQuotes, productLinks } from '../db/schema';
import type { PriceQuote, Store } from './types';

/** A price the Refresh read, and the page it read it from. */
export interface ReadPrice {
	priceCents: number;
	url: string;
}

export function toPriceQuote(row: {
	store: Store;
	priceCents: number;
	url: string | null;
	foundAt: string | null;
}): PriceQuote {
	return {
		store: row.store,
		priceCents: row.priceCents,
		typed: !row.url,
		...(row.url ? { url: row.url } : {}),
		...(row.foundAt ? { foundAt: row.foundAt } : {})
	};
}

/** A Store search price links to the product, or to the search when the Store gives no product page. */
export function searchPrice(
	match: { priceCents: number; url: string | null },
	searchUrl: string
): ReadPrice {
	return { priceCents: match.priceCents, url: match.url ?? searchUrl };
}

const at = (wishlistItemId: number, storeId: number) =>
	and(eq(priceQuotes.wishlistItemId, wishlistItemId), eq(priceQuotes.storeId, storeId));

/** Saves a price the Refresh read. It never replaces a price the Owner typed. */
export function saveReadPrice(
	db: DrizzleD1Database,
	wishlistItemId: number,
	storeId: number,
	price: ReadPrice,
	foundAt: string
) {
	return db
		.insert(priceQuotes)
		.values({ wishlistItemId, storeId, ...price, foundAt })
		.onConflictDoUpdate({
			target: [priceQuotes.wishlistItemId, priceQuotes.storeId],
			set: { ...price, foundAt },
			setWhere: isNotNull(priceQuotes.url)
		});
}

/** Saves a price the Owner typed, over any price at the Store. */
export function saveTypedPrice(
	db: DrizzleD1Database,
	wishlistItemId: number,
	storeId: number,
	priceCents: number
) {
	return db
		.insert(priceQuotes)
		.values({ wishlistItemId, storeId, priceCents })
		.onConflictDoUpdate({
			target: [priceQuotes.wishlistItemId, priceQuotes.storeId],
			set: { priceCents, url: null, foundAt: null }
		});
}

export function removeTypedPrice(db: DrizzleD1Database, wishlistItemId: number, storeId: number) {
	return db.delete(priceQuotes).where(and(at(wishlistItemId, storeId), isNull(priceQuotes.url)));
}

/**
 * The price that goes away with a Product Link: any read price at its Store, while the link is there.
 * Run it before the link is deleted.
 */
export function removeLinkedPrice(db: DrizzleD1Database, wishlistItemId: number, storeId: number) {
	const link = db
		.select()
		.from(productLinks)
		.where(and(eq(productLinks.wishlistItemId, wishlistItemId), eq(productLinks.storeId, storeId)));
	return db
		.delete(priceQuotes)
		.where(and(at(wishlistItemId, storeId), isNotNull(priceQuotes.url), exists(link)));
}
