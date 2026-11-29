import { z } from 'zod';

const id = z
	.string()
	.regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'must be lower case letters, digits and dashes');
const key = z
	.string()
	.regex(/^[a-z0-9]+([.-][a-z0-9]+)*$/, 'must be lower case letters, digits, dots and dashes');
const text = z.object({ en: z.string(), local: z.string() });
const named = z.object({ en: z.string().min(1), local: z.string().min(1) });
const extra = z.array(z.object({ label: text, text }));
const rating = z.number().int().min(1).max(4);
const monthDay = z.string().regex(/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, 'must be MM-DD');

export const MODES = ['car', 'train', 'plane'] as const;
export const INTERESTS = ['nature', 'history', 'modern', 'show'] as const;

const area = z.object({
	id,
	name: named,
	color: z.string().regex(/^#[0-9a-f]{6}$/i, 'must be a #rrggbb colour'),
	character: text.default({ en: '', local: '' }),
	note: text.default({ en: '', local: '' }),
	extra: extra.default([])
});

const photo = z.object({ url: z.string().min(1), credit: z.string().min(1) });

const place = z.object({
	id,
	name: named,
	lat: z.number().min(-90).max(90),
	lng: z.number().min(-180).max(180),
	city: z.boolean(),
	capital: z.string().min(1).optional(),
	/** A way into or out of the Region, such as an international airport. Set by hand. */
	gate: z.boolean().optional(),
	durationHours: z.number().min(0),
	interests: z.array(z.enum(INTERESTS)).min(1),
	themes: z.array(z.string().min(1)).default([]),
	famous: z.boolean().default(false),
	/** Seen in the evening slot of a Day (a show, a sunset), outside its daytime hours. */
	evening: z.boolean().default(false),
	rating: rating.optional(),
	area: id.optional(),
	summary: text.default({ en: '', local: '' }),
	tips: text.default({ en: '', local: '' }),
	photos: z.array(photo).default([]),
	sources: z.array(id).default([]),
	extra: extra.default([])
});

const transfer = z.object({
	from: id,
	to: id,
	mode: z.enum(MODES),
	hours: z.number().positive(),
	source: z.string().min(1)
});

const guide = z.object({
	id,
	source: id,
	days: z.array(z.object({ places: z.array(id), text: text.optional() })).min(1)
});

const rule = z
	.object({
		kind: z.enum(['best', 'degraded', 'closed']),
		weekdays: z.array(z.number().int().min(0).max(6)).min(1).optional(),
		range: z.object({ from: monthDay, to: monthDay }).optional(),
		text: text.optional()
	})
	.refine((r) => (r.weekdays === undefined) !== (r.range === undefined), {
		message: 'needs weekdays or a range, not both'
	});

const source = z.object({
	id,
	title: z.string().min(1),
	site: z.string().min(1),
	url: z.string().min(1),
	date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'must be YYYY-MM-DD')
});

const stay = z.object({
	key,
	textKey: key,
	hub: id,
	nights: z.number().int().min(1),
	places: z.array(id)
});

const way = z.object({
	key,
	from: id,
	to: id,
	places: z.array(id)
});

const decision = z
	.object({
		key,
		kind: z.enum(['stay', 'way']),
		hub: id,
		options: z.array(key).min(1)
	})
	.refine((d) => d.kind === 'way' || d.options.length <= 4, {
		message: 'at most 4 Options per Stay Decision',
		path: ['options']
	});

const tree = z.object({
	gates: z.array(id).min(1),
	hubs: z.array(id).min(1),
	stays: z.array(stay),
	ways: z.array(way),
	decisions: z.array(decision)
});

const placesFile = z.object({
	id,
	name: named,
	localLanguage: z.string().min(2),
	extra: extra.default([]),
	areas: z.array(area).default([]),
	places: z.array(place).min(1)
});

const researchShape = {
	transfers: z.array(transfer),
	guides: z.array(guide),
	timing: z.record(id, z.array(rule).min(1)).default({}),
	sources: z.array(source)
};

export const researchSchema = placesFile.extend(researchShape);
export const regionSchema = researchSchema.extend({
	tree,
	texts: z.record(key, text).default({})
});

export type Interest = (typeof INTERESTS)[number];
export type Mode = (typeof MODES)[number];
export type Text = z.infer<typeof text>;
export type Place = z.infer<typeof place>;
export type Area = z.infer<typeof area>;
export type Transfer = z.infer<typeof transfer>;
export type Guide = z.infer<typeof guide>;
export type TimingRule = z.infer<typeof rule>;
export type Source = z.infer<typeof source>;
export type Stay = z.infer<typeof stay>;
export type Way = z.infer<typeof way>;
export type Decision = z.infer<typeof decision>;
export type Tree = z.infer<typeof tree>;
export type Research = z.infer<typeof researchSchema>;
export type Region = z.infer<typeof regionSchema>;
