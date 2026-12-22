# ErrorPage

The page for an unknown address or a server error, in every collection app: `+error.svelte` renders it. Showcase `ErrorPage.svelte`.

The consumer gives `status`. A 404 shows "Page not found" with "No page lives at this address."; any other status shows "Something went wrong" with "Try again from the home page.". Title in the page heading style, message in 14px / 700 `foreground`, then a neutral "Home" Button that links to `/`.
