import type { Region, Trip, View } from '@universe/planner-engine';
import { LEG_STYLE, daysText, routeOf, type LatLng } from './route';
import { coverOf } from './places';
import { bothNames, dayDate, nameOf, pick, type Lang } from './texts';

export type PdfModel = {
	title: string;
	/** The Region name in the other language, when it differs. */
	otherTitle: string;
	summary: string[];
	/** One line per Transfer and per Place, in the order of the Day, then the night and the flags. */
	days: {
		number: number;
		heading: string;
		lines: string[];
		/** For each of the first `lines`: a Place (true) or a Transfer (false). */
		places: boolean[];
		photo?: string;
	}[];
	/** The label of each night stop of `route`, in the same order. */
	stops: string[];
	notes: string[];
	credits: string[];
	route: ReturnType<typeof routeOf>;
};

const MODE = { car: 'Car', train: 'Train', plane: 'Plane' };
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Everything the PDF says, as text and map data. Drawing is separate and runs in the browser. */
export function pdfModel(region: Region, trip: Trip, view: View, lang: Lang): PdfModel {
	const name = (id: string) => nameOf(region, id, lang);
	const both = (id: string) => bothNames(region, id, lang);
	const { itinerary } = view;
	const route = routeOf(region, itinerary, trip);
	const length = trip.configuration.tripLength;
	const notes = [
		...view.warnings.map((w) => `You excluded ${name(w.place)}, but this trip keeps it.`)
	];
	if (view.bestPeriod)
		notes.push(
			`Best period to start: ${view.bestPeriod.from} to ${view.bestPeriod.to}.` +
				(view.bestPeriod.closed.length > 0
					? ` Closed on the best dates: ${view.bestPeriod.closed.map(name).join(', ')}.`
					: '')
		);
	const credits = itinerary.places.flatMap((id) => {
		const place = region.places.find((p) => p.id === id);
		return (place?.photos ?? []).map((photo) => `${name(id)}: ${photo.credit}`);
	});
	return {
		title: pick(region.name, lang),
		otherTitle:
			region.name.en === region.name.local ? '' : pick(region.name, lang === 'en' ? 'local' : 'en'),
		summary: [
			`${plural(itinerary.halfDays / 2, 'Day')}${length ? ` (Trip length ${length.min} to ${length.max})` : ''}`,
			`Score ${view.score}`,
			`Places: ${itinerary.places.map(name).join(', ')}`
		],
		days: itinerary.days.map((day) => ({
			number: day.number,
			heading: `Day ${day.number}${day.date ? ` · ${dayDate(day.date)}` : ''}`,
			lines: [
				...day.items.map((item) =>
					item.kind === 'transfer'
						? `${MODE[item.mode]}: ${both(item.from)} to ${both(item.to)} (${item.hours} h)`
						: both(item.place)
				),
				`Sleep in ${both(day.sleeps)}.`,
				...view.flags
					.filter((flag) => flag.day === day.number)
					.map(
						(flag) =>
							`${name(flag.place)} is ${flag.level} on this Day.${flag.text ? ` ${pick(flag.text, lang)}` : ''}`
					)
			],
			places: day.items.map((item) => item.kind === 'visit'),
			photo: coverOf(region, [...day.places, day.sleeps])?.url
		})),
		stops: route.nights.map((stop) => `${both(stop.place)} · ${daysText(stop.days)}`),
		notes,
		credits: [...new Set(credits)],
		route
	};
}

export const PAGE = { width: 1190, height: 1684, margin: 80 };
const CJK = '"Noto Sans CJK SC", "PingFang SC", "Microsoft YaHei"';
const BODY = `Manrope, ${CJK}, "Segoe UI", Arial, sans-serif`;
const TITLE = `Fraunces, Georgia, ${CJK}, serif`;
/** Atlas colours (DESIGN.md); a canvas cannot read CSS variables. */
const INK = '#1d2b27';
const MUTED = '#5c6259';
const RULE = '#d8cdb6';
const PINE = '#1f5246';
const SURFACE = '#fffcf5';
const ROUTE = '#b4541a';
const LAND = '#eadfc8';
const BAND = 210;
const THUMB = { w: 150, h: 104 };

/** Fit points in a box, with the east-west scale shrunk by latitude. */
export function project(points: LatLng[], box: { x: number; y: number; w: number; h: number }) {
	const lats = points.map((p) => p[0]);
	const lngs = points.map((p) => p[1]);
	const south = Math.min(...lats);
	const north = Math.max(...lats);
	const west = Math.min(...lngs);
	const east = Math.max(...lngs);
	const k = Math.cos((((south + north) / 2) * Math.PI) / 180);
	const width = Math.max((east - west) * k, 1e-6);
	const height = Math.max(north - south, 1e-6);
	const scale = Math.min(box.w / width, box.h / height);
	const dx = box.x + (box.w - width * scale) / 2;
	const dy = box.y + (box.h - height * scale) / 2;
	return ([lat, lng]: LatLng): [number, number] => [
		dx + (lng - west) * k * scale,
		dy + (north - lat) * scale
	];
}

/** Break a text in lines no wider than `maxWidth`, with the font the context holds. */
function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
	const lines: string[] = [];
	let current = '';
	for (const word of text.split(/(?<=[\s,])|(?=[\u3000-\u9fff])/)) {
		if (current && ctx.measureText(current + word).width > maxWidth) {
			lines.push(current);
			current = word.trimStart();
		} else current += word;
	}
	lines.push(current);
	return lines;
}

/**
 * Draw the model on A4 canvases, one per page: title band, map, then a row per Day.
 * Text uses the browser's fonts, so any language works. `photos` holds the loaded Day photos by URL.
 */
export function drawPages(
	model: PdfModel,
	photos: Map<string, CanvasImageSource> = new Map()
): HTMLCanvasElement[] {
	const pages: HTMLCanvasElement[] = [];
	const left = PAGE.margin;
	const width = PAGE.width - 2 * PAGE.margin;
	const bottom = PAGE.height - PAGE.margin;
	let ctx!: CanvasRenderingContext2D;
	let y = 0;
	const next = () => {
		const canvas = document.createElement('canvas');
		canvas.width = PAGE.width;
		canvas.height = PAGE.height;
		ctx = canvas.getContext('2d')!;
		ctx.fillStyle = SURFACE;
		ctx.fillRect(0, 0, PAGE.width, PAGE.height);
		ctx.textBaseline = 'top';
		pages.push(canvas);
		y = PAGE.margin;
	};
	const font = (size: number, family = BODY, weight = '400') =>
		(ctx.font = `${weight} ${size}px ${family}`);
	/** Write wrapped text at `x`; a new page starts when the next line does not fit. */
	const write = (
		text: string,
		size: number,
		opts: { x?: number; bold?: boolean; color?: string } = {}
	) => {
		const x = opts.x ?? left;
		const set = () => {
			font(size, BODY, opts.bold ? '700' : '400');
			ctx.fillStyle = opts.color ?? INK;
		};
		set();
		for (const line of wrap(ctx, text, left + width - x)) {
			if (y + size * 1.4 > bottom) {
				next();
				set();
			}
			ctx.fillText(line, x, y);
			y += size * 1.4;
		}
	};

	next();
	ctx.fillStyle = PINE;
	ctx.fillRect(0, 0, PAGE.width, BAND);
	ctx.fillStyle = SURFACE;
	font(64, TITLE, '700');
	ctx.fillText(model.title, left, 52);
	const titleWidth = ctx.measureText(model.title).width;
	font(40, TITLE, '600');
	ctx.fillText(model.otherTitle, left + titleWidth + 20, 72);
	font(24);
	ctx.fillStyle = '#cfdcd3';
	ctx.fillText(model.summary.slice(0, 2).join(' · '), left, 140);
	y = BAND + 30;

	const box = { x: left, y, w: width, h: 480 };
	ctx.fillStyle = LAND;
	ctx.beginPath();
	ctx.roundRect(box.x, box.y, box.w, box.h, 12);
	ctx.fill();
	const { legs, nights, places } = model.route;
	const points = [...legs.flatMap((l) => l.line), ...places.map((p) => p.point)];
	if (points.length > 0) {
		const at = project(points, { x: box.x + 40, y: box.y + 40, w: box.w - 260, h: box.h - 80 });
		for (const leg of legs) {
			const style = LEG_STYLE[leg.mode];
			ctx.strokeStyle = ROUTE;
			ctx.lineWidth = style.weight;
			ctx.setLineDash(style.dashArray?.split(' ').map(Number) ?? []);
			const [a, b] = leg.line.map(at);
			ctx.beginPath();
			ctx.moveTo(...a);
			ctx.lineTo(...b);
			ctx.stroke();
			const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
			const [mx, my] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
			ctx.setLineDash([]);
			ctx.fillStyle = ROUTE;
			ctx.beginPath();
			ctx.moveTo(mx + 10 * Math.cos(angle), my + 10 * Math.sin(angle));
			ctx.lineTo(mx + 8 * Math.cos(angle + 2.5), my + 8 * Math.sin(angle + 2.5));
			ctx.lineTo(mx + 8 * Math.cos(angle - 2.5), my + 8 * Math.sin(angle - 2.5));
			ctx.fill();
		}
		ctx.setLineDash([]);
		for (const place of places) {
			const [px, py] = at(place.point);
			ctx.beginPath();
			ctx.arc(px, py, 8, 0, Math.PI * 2);
			ctx.lineWidth = 3;
			ctx.strokeStyle = place.color;
			ctx.fillStyle = place.kind === 'seen' ? place.color : SURFACE;
			ctx.fill();
			ctx.stroke();
		}
		font(19, BODY, '700');
		ctx.lineWidth = 5;
		ctx.strokeStyle = LAND;
		ctx.fillStyle = INK;
		nights.forEach((stop, index) => {
			const [px, py] = at(stop.point);
			ctx.strokeText(model.stops[index], px + 14, py - 11);
			ctx.fillText(model.stops[index], px + 14, py - 11);
		});
	}
	y = box.y + box.h + 14;
	write(
		'Solid line: car. Dashed: train. Dotted: plane. After each name: the Days of the nights there.',
		17,
		{
			color: MUTED
		}
	);
	y += 10;
	for (const line of model.summary.slice(2)) write(line, 19, { color: MUTED });
	for (const note of model.notes) write(note, 20);
	y += 16;

	const textX = left + 110 + THUMB.w + 24;
	for (const day of model.days) {
		font(21);
		const lineCount = day.lines.reduce(
			(count, line) => count + wrap(ctx, line, left + width - textX).length,
			0
		);
		const height = Math.max(THUMB.h, 24 + lineCount * 21 * 1.4) + 28;
		if (y + Math.min(height, 300) > bottom) next();
		ctx.fillStyle = RULE;
		ctx.fillRect(left, y, width, 2);
		y += 14;
		const top = y;
		ctx.fillStyle = PINE;
		font(44, TITLE, '700');
		ctx.fillText(String(day.number), left, top - 4);
		const photo = day.photo ? photos.get(day.photo) : undefined;
		if (photo) {
			ctx.save();
			ctx.beginPath();
			ctx.roundRect(left + 110, top, THUMB.w, THUMB.h, 8);
			ctx.clip();
			ctx.drawImage(photo, left + 110, top, THUMB.w, THUMB.h);
			ctx.restore();
		}
		write(day.heading, 17, { x: textX, bold: true, color: MUTED });
		day.lines.forEach((line, at) =>
			write(line, 21, { x: textX, bold: day.places[at], color: day.places[at] ? INK : MUTED })
		);
		y = Math.max(y, y < top ? 0 : top + (photo ? THUMB.h : 0)) + 14;
	}
	if (model.credits.length > 0) {
		y += 10;
		write('Photo credits', 22, { bold: true });
		for (const credit of model.credits) write(credit, 15, { color: MUTED });
	}
	return pages;
}

/** Load the Day photos; a photo that fails is left out. */
async function loadPhotos(model: PdfModel): Promise<Map<string, CanvasImageSource>> {
	const urls = [...new Set(model.days.flatMap((day) => (day.photo ? [day.photo] : [])))];
	const loaded = await Promise.all(
		urls.map(
			(url) =>
				new Promise<[string, HTMLImageElement] | undefined>((resolve) => {
					const image = new Image();
					image.onload = () => resolve([url, image]);
					image.onerror = () => resolve(undefined);
					image.src = url;
				})
		)
	);
	return new Map(loaded.filter((entry) => entry !== undefined));
}

/** Build the PDF in the browser and download it. Nothing leaves the device. */
export async function downloadPdf(model: PdfModel, fileName: string) {
	const { jsPDF } = await import('jspdf');
	await Promise.all([
		document.fonts.load('700 20px Fraunces'),
		document.fonts.load('20px Manrope')
	]);
	const photos = await loadPhotos(model);
	const pdf = new jsPDF({ unit: 'pt', format: 'a4', compress: true });
	const width = pdf.internal.pageSize.getWidth();
	const height = pdf.internal.pageSize.getHeight();
	drawPages(model, photos).forEach((canvas, index) => {
		if (index > 0) pdf.addPage();
		pdf.addImage(canvas.toDataURL('image/jpeg', 0.85), 'JPEG', 0, 0, width, height);
	});
	pdf.save(fileName);
}
