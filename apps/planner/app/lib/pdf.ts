import type { Region, Trip, View } from '@universe/planner-engine';
import { LEG_STYLE, daysText, routeOf, type LatLng } from './route';
import { itemLine, nameOf, pick, type Lang } from './texts';

export type PdfModel = {
	title: string;
	summary: string[];
	days: { heading: string; lines: string[] }[];
	notes: string[];
	credits: string[];
	route: ReturnType<typeof routeOf>;
};

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Everything the PDF says, as text and map data. Drawing is separate and runs in the browser. */
export function pdfModel(region: Region, trip: Trip, view: View, lang: Lang): PdfModel {
	const name = (id: string) => nameOf(region, id, lang);
	const { itinerary } = view;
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
		summary: [
			`${plural(itinerary.halfDays / 2, 'Day')}${length ? ` (Trip length ${length.min} to ${length.max})` : ''}`,
			`Score ${view.score}`,
			`Places: ${itinerary.places.map(name).join(', ')}`
		],
		days: itinerary.days.map((day) => ({
			heading: `Day ${day.number}${day.date ? ` (${day.date})` : ''}`,
			lines: [
				day.items.map((item) => itemLine(region, item, lang)).join(', '),
				`Sleep in ${name(day.sleeps)}.`,
				...view.flags
					.filter((flag) => flag.day === day.number)
					.map(
						(flag) =>
							`${name(flag.place)} is ${flag.level} on this Day.${flag.text ? ` ${pick(flag.text, lang)}` : ''}`
					)
			]
		})),
		notes,
		credits: [...new Set(credits)],
		route: routeOf(region, itinerary, trip)
	};
}

export const PAGE = { width: 1190, height: 1684, margin: 80 };
const FONT = '"Noto Sans CJK SC", "PingFang SC", "Microsoft YaHei", "Segoe UI", Arial, sans-serif';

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

/** Draw the model on A4 canvases, one per page. Text uses the browser's fonts, so any language works. */
export function drawPages(model: PdfModel): HTMLCanvasElement[] {
	const pages: HTMLCanvasElement[] = [];
	let ctx!: CanvasRenderingContext2D;
	let y = 0;
	const next = () => {
		const canvas = document.createElement('canvas');
		canvas.width = PAGE.width;
		canvas.height = PAGE.height;
		ctx = canvas.getContext('2d')!;
		ctx.fillStyle = '#fff';
		ctx.fillRect(0, 0, PAGE.width, PAGE.height);
		ctx.fillStyle = '#000';
		ctx.textBaseline = 'top';
		pages.push(canvas);
		y = PAGE.margin;
	};
	const write = (text: string, size: number, bold = false) => {
		ctx.font = `${bold ? 'bold ' : ''}${size}px ${FONT}`;
		const line = size * 1.35;
		const maxWidth = PAGE.width - 2 * PAGE.margin;
		let current = '';
		const lines: string[] = [];
		for (const word of text.split(/(?<=[\s,])|(?=[\u3000-\u9fff])/)) {
			if (current && ctx.measureText(current + word).width > maxWidth) {
				lines.push(current);
				current = word.trimStart();
			} else current += word;
		}
		lines.push(current);
		for (const part of lines) {
			if (y + line > PAGE.height - PAGE.margin) {
				next();
				ctx.font = `${bold ? 'bold ' : ''}${size}px ${FONT}`;
			}
			ctx.fillText(part, PAGE.margin, y);
			y += line;
		}
		y += size * 0.3;
	};

	next();
	write(model.title, 48, true);
	for (const line of model.summary) write(line, 26);
	y += 10;

	const box = { x: PAGE.margin, y, w: PAGE.width - 2 * PAGE.margin, h: 520 };
	ctx.strokeStyle = '#999';
	ctx.strokeRect(box.x, box.y, box.w, box.h);
	const { legs, nights, places } = model.route;
	const points = [...legs.flatMap((l) => l.line), ...places.map((p) => p.point)];
	if (points.length > 0) {
		const at = project(points, { x: box.x + 30, y: box.y + 30, w: box.w - 60, h: box.h - 60 });
		for (const leg of legs) {
			const style = LEG_STYLE[leg.mode];
			ctx.strokeStyle = '#c0392b';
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
			ctx.fillStyle = '#c0392b';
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
			ctx.arc(px, py, 9, 0, Math.PI * 2);
			ctx.lineWidth = 3;
			ctx.strokeStyle = place.color;
			ctx.fillStyle = place.kind === 'seen' ? place.color : '#fff';
			ctx.fill();
			ctx.stroke();
		}
		ctx.font = `bold 20px ${FONT}`;
		ctx.fillStyle = '#000';
		for (const stop of nights) {
			const [px, py] = at(stop.point);
			ctx.fillText(daysText(stop.days), px + 12, py - 28);
		}
	}
	y = box.y + box.h + 30;

	for (const note of model.notes) write(note, 22);
	for (const day of model.days) {
		write(day.heading, 28, true);
		for (const line of day.lines) write(line, 22);
		y += 14;
	}
	if (model.credits.length > 0) {
		write('Photo credits', 26, true);
		for (const credit of model.credits) write(credit, 18);
	}
	return pages;
}

/** Build the PDF in the browser and download it. Nothing leaves the device. */
export async function downloadPdf(model: PdfModel, fileName: string) {
	const { jsPDF } = await import('jspdf');
	const pdf = new jsPDF({ unit: 'pt', format: 'a4', compress: true });
	const width = pdf.internal.pageSize.getWidth();
	const height = pdf.internal.pageSize.getHeight();
	drawPages(model).forEach((canvas, index) => {
		if (index > 0) pdf.addPage();
		pdf.addImage(canvas.toDataURL('image/jpeg', 0.85), 'JPEG', 0, 0, width, height);
	});
	pdf.save(fileName);
}
