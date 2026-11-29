import { formatDate, formatDayMonth } from '@universe/universe/format';
import type { Region, Trip, View } from '@universe/planner-engine';
import { LEG_STYLE, daysText, routeOf, type LatLng } from './route';
import { coverOf } from './places';
import { dayDate, nameOf, pick, type Lang } from './texts';

/** A Place name in the chosen language, and in the other one when it differs. */
type Names = { name: string; other: string };

export type PdfModel = {
	title: string;
	/** The Region name in the other language, when it differs. */
	otherTitle: string;
	/** Under the title: the number of Days and, with a start date, the dates. */
	summary: string;
	days: {
		number: number;
		/** "Thu 20 May", or empty without a start date. */
		date: string;
		photo?: string;
		places: Names[];
		/** One text per Transfer, such as "Train 9 h to Kuqa". */
		transfers: string[];
		sleep: Names;
		/** Degraded and Closed Places on this Day. */
		flags: string[];
	}[];
	notes: string[];
	route: ReturnType<typeof routeOf>;
};

const MODE = { car: 'Car', train: 'Train', plane: 'Plane' };
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Everything the PDF says, as text and map data. Drawing is separate and runs in the browser. */
export function pdfModel(region: Region, trip: Trip, view: View, lang: Lang): PdfModel {
	const other = lang === 'en' ? 'local' : 'en';
	const name = (id: string) => nameOf(region, id, lang);
	const names = (id: string): Names => {
		const second = nameOf(region, id, other);
		return { name: name(id), other: second === name(id) ? '' : second };
	};
	const { itinerary } = view;
	const route = routeOf(region, itinerary, trip);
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
	const first = itinerary.days[0]?.date;
	const last = itinerary.days.at(-1)?.date;
	return {
		title: pick(region.name, lang),
		otherTitle: region.name.en === region.name.local ? '' : pick(region.name, other),
		summary:
			plural(itinerary.halfDays / 2, 'Day') +
			(first && last ? ` · ${formatDayMonth(first)} to ${formatDate(last)}` : ''),
		days: itinerary.days.map((day) => ({
			number: day.number,
			date: day.date ? dayDate(day.date) : '',
			photo: coverOf(region, [...day.places, day.sleeps])?.url,
			places: day.places.map(names),
			transfers: day.items.flatMap((item) =>
				item.kind === 'transfer' ? [`${MODE[item.mode]} ${item.hours} h to ${name(item.to)}`] : []
			),
			sleep: names(day.sleeps),
			flags: view.flags
				.filter((flag) => flag.day === day.number)
				.map(
					(flag) =>
						`${name(flag.place)} is ${flag.level} on this Day.${flag.text ? ` ${pick(flag.text, lang)}` : ''}`
				)
		})),
		stops: route.nights.map((stop) => `${both(stop.place)} · ${daysText(stop.days)}`),
		notes,
		route
	};
}

export const PAGE = { width: 1190, height: 1684, margin: 70 };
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
const WARN = '#8a3f06';
const LAND = '#eadfc8';
const BAND = 200;
const THUMB = { w: 126, h: 88 };
/** The table columns: where each starts and how wide its text is. */
const COLUMNS = {
	day: { x: 70, w: 60, label: 'Day' },
	photo: { x: 134, w: THUMB.w, label: '' },
	date: { x: 284, w: 120, label: 'Date' },
	places: { x: 418, w: 330, label: 'Places' },
	transfers: { x: 772, w: 170, label: 'Transfer' },
	sleep: { x: 966, w: 154, label: 'Sleep' }
};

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

type Line = { text: string; size: number; weight: string; color: string };

/**
 * Draw the model on A4 canvases, one per page: title band and map, then a table with a row per Day.
 * Text uses the browser's fonts, so any language works. `photos` holds the loaded Day photos by URL.
 */
export function drawPages(
	model: PdfModel,
	photos: Map<string, CanvasImageSource> = new Map()
): HTMLCanvasElement[] {
	const pages: HTMLCanvasElement[] = [];
	const left = PAGE.margin;
	const width = PAGE.width - 2 * PAGE.margin;
	const bottom = PAGE.height - PAGE.margin - 30;
	let ctx!: CanvasRenderingContext2D;
	let y = 0;
	const font = (size: number, family = BODY, weight = '400') =>
		(ctx.font = `${weight} ${size}px ${family}`);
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
	/** Wrap texts for a column `w` wide. */
	const lay = (parts: Line[], w: number): Line[] =>
		parts.flatMap((part) => {
			font(part.size, BODY, part.weight);
			return wrap(ctx, part.text, w).map((text) => ({ ...part, text }));
		});
	const heightOf = (lines: Line[]) => lines.reduce((sum, line) => sum + line.size * 1.4, 0);
	const put = (lines: Line[], x: number, top: number) => {
		let at = top;
		for (const line of lines) {
			font(line.size, BODY, line.weight);
			ctx.fillStyle = line.color;
			ctx.fillText(line.text, x, at);
			at += line.size * 1.4;
		}
	};
	const text = (value: string, size = 18, weight = '400', color = INK): Line => ({
		text: value,
		size,
		weight,
		color
	});
	const tableHead = () => {
		font(13, BODY, '700');
		ctx.fillStyle = MUTED;
		ctx.letterSpacing = '1px';
		for (const column of Object.values(COLUMNS))
			ctx.fillText(column.label.toUpperCase(), column.x, y);
		ctx.letterSpacing = '0px';
		y += 24;
		ctx.fillStyle = PINE;
		ctx.fillRect(left, y, width, 3);
		y += 3;
	};

	next();
	ctx.fillStyle = PINE;
	ctx.fillRect(0, 0, PAGE.width, BAND);
	ctx.fillStyle = SURFACE;
	font(64, TITLE, '700');
	ctx.fillText(model.title, left, 46);
	const titleWidth = ctx.measureText(model.title).width;
	font(40, TITLE, '600');
	ctx.fillText(model.otherTitle, left + titleWidth + 20, 66);
	font(24);
	ctx.fillStyle = '#cfdcd3';
	ctx.fillText(model.summary, left, 134);
	y = BAND + 30;

	const box = { x: left, y, w: width, h: 430 };
	ctx.fillStyle = LAND;
	ctx.beginPath();
	ctx.roundRect(box.x, box.y, box.w, box.h, 12);
	ctx.fill();
	const { legs, nights, places } = model.route;
	const points = [...legs.flatMap((l) => l.line), ...places.map((p) => p.point)];
	if (points.length > 0) {
		const at = project(points, { x: box.x + 40, y: box.y + 40, w: box.w - 140, h: box.h - 80 });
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
		font(15, BODY, '700');
		for (const stop of nights) {
			const [px, py] = at(stop.point);
			const label = daysText(stop.days);
			const w = Math.max(26, ctx.measureText(label).width + 14);
			ctx.fillStyle = INK;
			ctx.beginPath();
			ctx.roundRect(px + 10, py - 24, w, 24, 12);
			ctx.fill();
			ctx.fillStyle = SURFACE;
			ctx.textAlign = 'center';
			ctx.fillText(label, px + 10 + w / 2, py - 20);
			ctx.textAlign = 'left';
		}
	}
	y = box.y + box.h + 12;
	const notes = lay(
		[
			text(
				'Solid line: car. Dashed: train. Dotted: plane. Numbers: the Days of the nights there.',
				16,
				'400',
				MUTED
			),
			...model.notes.map((note) => text(note, 18))
		],
		width
	);
	put(notes, left, y);
	y += heightOf(notes) + 24;
	tableHead();

	for (const day of model.days) {
		const cells = {
			date: lay([text(day.date)], COLUMNS.date.w),
			places: lay(
				[
					...day.places.flatMap((place) => [
						text(place.name, 19, '700'),
						...(place.other ? [text(place.other, 17, '400', MUTED)] : [])
					]),
					...day.flags.map((flag) => text(flag, 15, '600', WARN))
				],
				COLUMNS.places.w
			),
			transfers: lay(
				day.transfers.map((transfer) => text(transfer, 17, '400', MUTED)),
				COLUMNS.transfers.w
			),
			sleep: lay(
				[
					text(day.sleep.name),
					...(day.sleep.other ? [text(day.sleep.other, 16, '400', MUTED)] : [])
				],
				COLUMNS.sleep.w
			)
		};
		const height = Math.max(THUMB.h, ...Object.values(cells).map(heightOf)) + 28;
		if (y + height > bottom) {
			next();
			tableHead();
		}
		const top = y + 14;
		ctx.fillStyle = PINE;
		font(34, TITLE, '700');
		ctx.fillText(String(day.number), COLUMNS.day.x, top - 4);
		const photo = day.photo ? photos.get(day.photo) : undefined;
		if (photo) {
			ctx.save();
			ctx.beginPath();
			ctx.roundRect(COLUMNS.photo.x, top, THUMB.w, THUMB.h, 6);
			ctx.clip();
			ctx.drawImage(photo, COLUMNS.photo.x, top, THUMB.w, THUMB.h);
			ctx.restore();
		}
		put(cells.date, COLUMNS.date.x, top);
		put(cells.places, COLUMNS.places.x, top);
		put(cells.transfers, COLUMNS.transfers.x, top);
		put(cells.sleep, COLUMNS.sleep.x, top);
		y += height;
		ctx.fillStyle = RULE;
		ctx.fillRect(left, y, width, 1.5);
	}

	pages.forEach((canvas, index) => {
		const page = canvas.getContext('2d')!;
		page.font = `400 14px ${BODY}`;
		page.fillStyle = MUTED;
		page.textBaseline = 'top';
		page.fillText(`Planner · ${model.title} ${model.otherTitle}`, left, PAGE.height - PAGE.margin);
		page.textAlign = 'right';
		page.fillText(`${index + 1} / ${pages.length}`, left + width, PAGE.height - PAGE.margin);
	});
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
