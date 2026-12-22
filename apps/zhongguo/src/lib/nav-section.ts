// Plan pages (/plans/<slug>) live under the Journeys menu item.
export function navSectionPath(pathname: string): string {
  return pathname.startsWith('/plans/') ? '/trips' : pathname;
}
