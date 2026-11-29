const DESCRIPTION = 'Answer a few questions on a map and get a day-by-day trip itinerary.';

type Share = { title: string; description?: string; origin: string; path: string };

export function shareMeta({ title, description = DESCRIPTION, origin, path }: Share) {
	return [
		{ title },
		{ name: 'description', content: description },
		{ property: 'og:type', content: 'website' },
		{ property: 'og:title', content: title },
		{ property: 'og:description', content: description },
		{ property: 'og:url', content: `${origin}${path}` },
		{ property: 'og:image', content: `${origin}/og.png` },
		{ name: 'twitter:card', content: 'summary_large_image' }
	];
}
