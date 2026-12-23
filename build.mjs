// Builds the Fail @ Duke site into dist/. Run with: npm run build
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { parseHTML } from 'linkedom';
const require = createRequire(import.meta.url);
const DC = require('./lib/dc.cjs');

const ROOT = path.dirname(new URL(import.meta.url).pathname);
const OUT = path.join(ROOT, 'dist');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const site = JSON.parse(read('content/site.json'));
const library = JSON.parse(read('content/library.json'));

const ROUTES = {
  Main: '/', About: '/about/', Events: '/events/', Library: '/library/', Share: '/share/',
  Involved: '/get-involved/', Privacy: '/privacy/',
  Recap: '/events/how-i-quit-my-dream-job/', Recap2: '/events/the-belief-that-youre-behind/',
};

const pages = [
  { tpl: 'Main', title: 'Fail @ Duke', description: 'A student-led initiative at Duke where students talk honestly about setbacks. Roundtables, speaker conversations and the FAIL Library.' },
  { tpl: 'About', title: 'About · Fail @ Duke', description: 'Why Fail @ Duke started, who started it, and where it is today.' },
  { tpl: 'Events', title: 'Events · Fail @ Duke', description: 'Fail @ Duke roundtables and speaker conversations. No application. No second round.' },
  { tpl: 'Recap', title: 'How I Quit My Dream Job · Fail @ Duke' },
  { tpl: 'Recap2', title: "The Belief That You're Behind · Fail @ Duke" },
  { tpl: 'Library', title: 'The FAIL Library · Fail @ Duke', description: 'Books, podcasts, articles and songs shared by Duke students, each filed under the question they were asking.' },
  { tpl: 'Share', title: 'Share a resource · Fail @ Duke' },
  { tpl: 'Involved', title: 'Get Involved · Fail @ Duke' },
  { tpl: 'Privacy', title: 'Privacy · Fail @ Duke' },
  { tpl: 'NotFound', title: 'Page not found · Fail @ Duke', file: '404.html' },
];

// One page per Library entry
const label = Object.fromEntries(library.feelings.map((f) => [f.key, f.label]));
const findLabels = { Book: 'Find the book →', Article: 'Read the article →', Video: 'Watch the video →', Podcast: 'Listen to the episode →', Song: 'Listen to the song →' };
for (const e of library.entries) {
  const filed = e.feelings.map((k) => ({ label: label[k], href: '/library/?feeling=' + k }));
  const first = e.feelings[0];
  const more = library.entries
    .filter((o) => o !== e && first && o.feelings.includes(first))
    .slice(0, 3)
    .map((o) => ({ q: o.q, meta: o.meta, href: '/library/' + o.slug + '/' }));
  pages.push({
    tpl: 'Entry', route: '/library/' + e.slug + '/', title: e.q + ' · The FAIL Library',
    description: e.resource + (e.creator ? ', ' + e.creator : '') + ', shared by a Duke student.',
    props: {
      e, filed, more, hasFiled: filed.length > 0, hasMore: more.length > 0,
      moreTitle: first ? 'More filed under “' + label[first] + '”' : '',
      crumb: first ? '← The Library / ' + label[first] : '← The Library',
      crumbHref: first ? '/library/?feeling=' + first : '/library/',
      findLabel: findLabels[e.type] || 'Open the link →',
      noMeaning: !e.meaning,
      creditLine: 'Shared by ' + (/^Class of|^Grad|^Alum/.test(e.credit) ? 'a Duke student, ' + e.credit : e.credit),
    },
  });
}

const removed = new Set();
function prep(html) {
  html = html.replace(/(href=|href: )(["'])(\w+)\.dc\.html\2/g, (m, a, q, name) => {
    if (!(name in ROUTES)) throw new Error('No route for ' + name);
    return a + q + ROUTES[name] + q;
  });
  // Social links: point at the real profiles once they're in site.json, otherwise leave them out
  for (const [net, url] of [['Instagram', site.instagram], ['LinkedIn', site.linkedin]]) {
    const re = new RegExp('<a href="#"([^>]*)>((?:Follow us on )?' + net + ')</a>', 'g');
    html = html.replace(re, (m, attrs, text) => (url ? `<a href="${url}"${attrs}>${text}</a>` : (removed.add(text), '')));
  }
  // Anything else still pointing nowhere is dropped so the live site has no dead links
  html = html.replace(/<a href="#"[^>]*>([^<]*)<\/a>/g, (m, text) => (removed.add(text), ''));
  html = html.replace('</header>', '</header>\n<span id="main" tabindex="-1"></span>');
  return html;
}

const engine = read('lib/dc.cjs');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const jsonScript = (o) => JSON.stringify(o).replace(/</g, '\\u003c');

fs.rmSync(OUT, { recursive: true, force: true });
const DATA = { library, config: { formsLive: site.formsLive } };
globalThis.__DATA = DATA;

for (const p of pages) {
  const raw = prep(read('src/templates/' + p.tpl + '.html'));
  const { document } = parseHTML(raw);
  const xdc = document.querySelector('x-dc');
  const helmet = xdc.querySelector('helmet');
  const scriptEl = document.querySelector('script[data-dc-script]');
  const propsSpec = JSON.parse(scriptEl.getAttribute('data-props') || '{}');
  const defaults = {};
  for (const [k, v] of Object.entries(propsSpec)) if (!k.startsWith('$') && 'default' in v) defaults[k] = v.default;
  const props = { ...defaults, ...(p.props || {}) };
  const extraPath = path.join(ROOT, 'src/extra', p.tpl + '.js');
  const source = 'const __D = globalThis.__DATA || {}; const __CFG = __D.config || {};\n' + scriptEl.textContent +
    (fs.existsSync(extraPath) ? '\n' + fs.readFileSync(extraPath, 'utf8') : '');

  const C = DC.loadComponent(source, DC.makeLogic(() => {}));
  const inst = new C(props);
  const frag = DC.render(xdc, document, inst.renderVals());
  const holder = document.createElement('div');
  holder.appendChild(frag);
  const ssr = holder.innerHTML;
  const headExtra = helmet ? helmet.innerHTML : '';
  helmet && helmet.remove();
  const tplHtml = xdc.innerHTML;

  const route = p.route || ROUTES[p.tpl];
  const canonical = route ? site.siteUrl + route : '';
  const bar = site.preview
    ? `<div class="preview-bar" role="note"><span>Preview of the Fail @ Duke website.</span> <a href="mailto:${site.feedbackEmail}?subject=${encodeURIComponent('Website feedback')}">Send us feedback</a></div>`
    : '';
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.title)}</title>
${p.description ? `<meta name="description" content="${esc(p.description)}">\n<meta property="og:description" content="${esc(p.description)}">` : ''}
<meta property="og:title" content="${esc(p.title)}">
<meta property="og:site_name" content="Fail @ Duke">
${canonical ? `<link rel="canonical" href="${canonical}">` : ''}
${site.preview ? '<meta name="robots" content="noindex, nofollow">' : ''}
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/site.css">
${headExtra}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
${bar}
<div id="dc-root">${ssr}</div>
<template id="dc-tpl">${tplHtml}</template>
<script type="application/json" id="dc-props">${jsonScript(props)}</script>
<script>window.__DATA=${jsonScript(DATA)};window.__dcSource=${jsonScript(source)};</script>
<script src="/dc.js" defer></script>
</body>
</html>
`;
  const file = p.file ? path.join(OUT, p.file) : path.join(OUT, route, 'index.html');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
}

fs.cpSync(path.join(ROOT, 'public'), OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'dc.js'), engine);
if (site.preview) fs.writeFileSync(path.join(OUT, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
console.log(`Built ${pages.length} pages into dist/.`);
if (removed.size) console.log('Left out until a real link exists: ' + [...removed].join(', '));
