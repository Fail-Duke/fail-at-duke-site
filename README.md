# Fail @ Duke website

A small static site. `npm run build` writes every page into `dist/`, and Vercel publishes it on each push to `main`.

## Where things live
- `src/templates/` holds one HTML template per page, carried over from the design canvas.
- `src/extra/` holds small additions that feed data into a page.
- `content/library.json` has the FAIL Library entries and the ten feelings. Each entry gets its own page at `/library/<slug>/`.
- `content/site.json` holds site settings. Add the Instagram and LinkedIn links there, and they appear everywhere. Leave one empty and that link is left off the site. Set `preview` to `false` at launch so search engines can find the site. Set `formsLive` to `true` once the forms really save.
- `lib/dc.cjs` is the tiny engine that turns the templates into pages and makes them interactive.

## Coming next
Content will come straight from Notion (Events, People, The FAIL Library). Only rows marked Published will appear. The Notion key will be stored in Vercel as `NOTION_TOKEN` and must never be committed.
