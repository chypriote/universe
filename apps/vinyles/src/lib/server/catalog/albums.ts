import { and, eq, inArray, sql } from 'drizzle-orm';
import type { DrizzleD1Database } from 'drizzle-orm/d1';
import { albums, artists, discardedAlbums, records, wishlistItems } from '../db/schema';

/** The text as saved: no extra spaces. */
const squish = (value: string) => value.trim().replace(/\s+/g, ' ');

/** Two texts with the same key name the same Artist or title: case and extra spaces do not count. */
const key = (value: string) => squish(value).toLowerCase();

export function sameName(
	a: { artist: string; title: string },
	b: { artist: string; title: string }
) {
	return key(a.artist) === key(b.artist) && key(a.title) === key(b.title);
}

function typed(artistName: string, albumTitle: string) {
	const artist = squish(artistName);
	const title = squish(albumTitle);
	if (!artist) throw new Error('Artist is required');
	if (!title) throw new Error('Album is required');
	return { artist, title };
}

/**
 * The one rule for "the same Album". `lookUp` fills a new or renamed Album;
 * when it fails, the Album stays as not looked up and the import batches can retry it.
 */
export function buildAlbums(
	db: DrizzleD1Database,
	lookUp: (albumId: number, artist: string, title: string) => Promise<void>
) {
	/**
	 * The Artists and Albums with these names, the exact text first, then the oldest.
	 * Compared here: SQLite only folds the case of ASCII.
	 */
	async function matches(artist: string, title: string) {
		const namesakes = (await db.select().from(artists))
			.filter((a) => key(a.name) === key(artist))
			.sort((a, b) => Number(b.name === artist) - Number(a.name === artist) || a.id - b.id);
		const ids = namesakes.map((a) => a.id);
		const rows = ids.length
			? await db.select().from(albums).where(inArray(albums.artistId, ids))
			: [];
		const found = rows
			.filter((a) => key(a.title) === key(title))
			.map((a) => ({
				id: a.id,
				exact: a.title === title && namesakes.find((n) => n.id === a.artistId)!.name === artist
			}))
			.sort((a, b) => Number(b.exact) - Number(a.exact) || a.id - b.id);
		return { artists: namesakes, albums: found };
	}

	async function artistId(name: string): Promise<number> {
		await db.insert(artists).values({ name }).onConflictDoNothing();
		const [row] = await db.select({ id: artists.id }).from(artists).where(eq(artists.name, name));
		return row.id;
	}

	async function tryLookUp(albumId: number, artist: string, title: string) {
		try {
			await lookUp(albumId, artist, title);
		} catch {
			// Never blocks the Owner.
		}
	}

	/** Existing Album, or a new one that is looked up at once. */
	async function findOrCreate(artistName: string, albumTitle: string): Promise<number> {
		const { artist, title } = typed(artistName, albumTitle);
		const found = await matches(artist, title);
		if (found.albums.length) return found.albums[0].id;
		const byArtist = found.artists[0]?.id ?? (await artistId(artist));
		const created = await db
			.insert(albums)
			.values({ artistId: byArtist, title })
			.onConflictDoNothing()
			.returning({ id: albums.id });
		if (created.length) {
			await tryLookUp(created[0].id, artist, title);
			return created[0].id;
		}
		const [existing] = await db
			.select({ id: albums.id })
			.from(albums)
			.where(and(eq(albums.artistId, byArtist), eq(albums.title, title)));
		return existing.id;
	}

	/**
	 * The Album for a row (Record or Wishlist Item) of `oldId` whose Artist and title are now these.
	 * When no other row uses the old Album, it takes the new text and keeps its Cover.
	 */
	async function rename(oldId: number, artistName: string, albumTitle: string): Promise<number> {
		const { artist, title } = typed(artistName, albumTitle);
		const found = await matches(artist, title);
		const [best] = found.albums;
		const old = found.albums.find((a) => a.id === oldId);
		if (best && (best.exact || !old)) return best.id;

		const [{ uses }] = await db
			.select({
				uses: sql<number>`(select count(*) from ${records} where ${records.albumId} = ${oldId}) + (select count(*) from ${wishlistItems} where ${wishlistItems.albumId} = ${oldId})`
			})
			.from(sql`(select 1)`);
		if (uses !== 1) return old ? oldId : findOrCreate(artist, title);

		if (old) {
			// Only the case or the spaces changed: the same Artist and Album, written anew.
			const [current] = await db
				.select({ artistId: albums.artistId })
				.from(albums)
				.where(eq(albums.id, oldId));
			const exact = found.artists.find((a) => a.name === artist);
			await db.batch([
				db
					.update(albums)
					.set({ artistId: exact?.id ?? current.artistId, title })
					.where(eq(albums.id, oldId)),
				...(exact
					? []
					: [db.update(artists).set({ name: artist }).where(eq(artists.id, current.artistId))])
			]);
			return oldId;
		}

		await db
			.update(albums)
			.set({
				artistId: found.artists[0]?.id ?? (await artistId(artist)),
				title,
				releaseYear: null,
				musicbrainzId: null
			})
			.where(eq(albums.id, oldId));
		await tryLookUp(oldId, artist, title);
		return oldId;
	}

	/** The ids of the Albums with this Artist and title: a Record of one of them means it is owned. */
	async function ids(artist: string, title: string) {
		return (await matches(squish(artist), squish(title))).albums.map((a) => a.id);
	}

	/** The write that takes an Album, now owned or wanted, off the Discarded list. */
	async function undiscard(albumId: number) {
		const [album] = await db
			.select({ artist: artists.name, title: albums.title })
			.from(albums)
			.innerJoin(artists, eq(artists.id, albums.artistId))
			.where(eq(albums.id, albumId));
		const same = await ids(album.artist, album.title);
		// In an array: a query returned on its own would run when awaited.
		return [db.delete(discardedAlbums).where(inArray(discardedAlbums.albumId, same))] as const;
	}

	return { findOrCreate, rename, ids, undiscard };
}
