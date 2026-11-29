import places from './toy/places.json';
import transfers from './toy/transfers.json';
import guides from './toy/guides.json';
import timing from './toy/timing.json';
import sources from './toy/sources.json';

/** The toy Region's research files, as the generator reads them. */
export const toyResearch = { ...places, transfers, guides, timing, sources };
