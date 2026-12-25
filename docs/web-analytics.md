# Web Analytics scope

The site owner approved Cloudflare's free, manually installed Web Analytics. The
public site token identifies a statistics property; it is not an account API
credential. There is no new site database, visitor account, cookie, analytics
form or public statistics widget.

Only a top-level document entry at the production GitHub Pages portal paths
`/ff14-raid-hub/` and `/ff14-raid-hub/en/` with a recognized public route and
no URL query is eligible. The feedback route, the Workshop overview (which
contains the Wishing Well form), private beta, standalone/embedded trainer
documents, unknown routes, local/preview hostnames and browsers reporting
`navigator.webdriver === true` are excluded at entry. New public route
families should be added to the allowlist when they are introduced. The
document-entry measurement intentionally sets Cloudflare's `spa: false` option;
hash navigation, simulated moves, repeated guide reads and form submissions are
not additional analytics events. The vendor's beacon measures the original
eligible document, even if a player later navigates to the feedback interface.

The service measures visits, page views and load performance. Visits are not
unique people. Reloads, language changes, privacy filters, caching, bots not
identified as automation and browser blockers can affect observed totals;
there is no historical backfill. Excluding bots in the private Cloudflare
dashboard is recommended, but does not prove all automated traffic is removed.

No application code sends names, role choices, invitation codes or form contents
to analytics. The script is asynchronously loaded from Cloudflare and uses its
documented Web Analytics measurement. If disabled or blocked, the site
continues to work. The external script is optional and may be blocked by the
user's own browser/privacy controls. The footer declares its purpose in both
locales.

Official documentation:
- https://developers.cloudflare.com/web-analytics/get-started/
- https://developers.cloudflare.com/web-analytics/get-started/web-analytics-spa/
- https://developers.cloudflare.com/web-analytics/data-metrics/high-level-metrics/
- https://developers.cloudflare.com/web-analytics/data-metrics/data-origin-and-collection/

After `GITHUB_ACTIONS=true npm run build:all`, use
`CHROME_PATH=/path/to/chrome node scripts/check-analytics-browser.mjs`.
The test intercepts every browser request, including the vendor script, at the
simulated live URL; it never submits a real statistics beacon.
