import { describe, expect, it } from 'vitest';
import { navSectionPath } from './nav-section';

describe('navSectionPath', () => {
  it('keeps the path of a page that has its own menu item', () => {
    expect(navSectionPath('/trips')).toBe('/trips');
    expect(navSectionPath('/trips/xinjiang')).toBe('/trips/xinjiang');
    expect(navSectionPath('/guides')).toBe('/guides');
  });

  it('files a plan page under Journeys', () => {
    expect(navSectionPath('/plans/tibet')).toBe('/trips');
    expect(navSectionPath('/plans/vietnam-hanoi')).toBe('/trips');
  });
});
