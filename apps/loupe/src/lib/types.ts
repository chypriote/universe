import type { PhotoView } from './server/photos';

export type { PhotoView };

export interface BatchView {
	dir: string;
	name: string;
	photos: PhotoView[];
}
