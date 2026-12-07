// Builds the developer tool pages and the /developer hub from the specs in scripts/dev-tools/*.mjs.
// Run: node scripts/build-dev-tools.mjs && python3 scripts/build-tool-catalog.py   (then commit the generated files)
// Edit the specs or this template, never the generated .html files.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const V = { site: 8, skin: 7, dev: 1, core: 2, ui: 1, theme: 5 };
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const strip = (s) => String(s).replace(/<[^>]+>/g, '');

const CATS = [
  ['format', 'Format and validate', 'Tidy up code and data, or check that it is valid.'],
  ['json', 'JSON', 'Look inside JSON, reshape it and turn it into other things.'],
  ['web', 'HTTP and APIs', 'Build, send and convert requests, and clean up links.'],
  ['ref', 'References', 'Look things up fast: status codes, headers, MIME types, git.'],
  ['git', 'Git and releases', 'Commit messages, branch names, .gitignore files and versions.'],
  ['data', 'SQL and test data', 'SQL statements and fake data for tests and demos.'],
  ['text', 'Text and encoding', 'See exactly what is in a string and convert it.'],
  ['secure', 'Keys, tokens and IDs', 'Generate IDs, secrets, keys, tokens and 2FA codes.'],
  ['net', 'Network', 'Subnets, CIDR ranges, IPv6 and file permissions.'],
  ['css', 'CSS and design', 'Fluid sizes, viewport units, grids and proportions.'],
  ['img', 'Images for developers', 'Code screenshots, icons, sprites and preview images.'],
  ['run', 'Playgrounds', 'Run code in a safe sandbox.'],
];
// Tools that already existed before this kit, shown on the hub with the new ones.
const EXISTING = {
  format: [['/json', 'JSON formatter and validator', 'Format, check and minify JSON.'], ['/minify-css', 'CSS minifier', 'Shrink a stylesheet.'], ['/minify-json', 'JSON minifier', 'Strip JSON whitespace.'], ['/markdown-to-html', 'Markdown to HTML', 'Turn Markdown into HTML.']],
  json: [['/json-to-typescript', 'JSON to TypeScript', 'Types from a JSON sample.'], ['/json-to-yaml', 'JSON to YAML', 'Convert JSON to YAML.'], ['/json-to-csv', 'JSON to CSV', 'Arrays of objects to a table.'], ['/data', 'CSV, JSON, YAML and Excel', 'Convert data between formats.']],
  web: [['/url-parser', 'URL parser', 'Split a URL into its parts.'], ['/url-encode', 'URL encode and decode', 'Percent-encoding both ways.'], ['/status', 'URL status checker', 'Status code, redirects and headers.'], ['/dns', 'DNS lookup', 'A, MX, TXT and other records.'], ['/webhook', 'Webhook inbox', 'Catch and inspect webhooks.'], ['/mock-api', 'Mock API', 'A fake JSON API with your routes.'], ['/mcp-tester', 'MCP tester', 'Check an MCP server.']],
  ref: [['/keycode', 'Keyboard event codes', 'key, code and keyCode for any key.']],
  data: [['/csv-to-sql', 'CSV to SQL', 'INSERT statements from CSV.']],
  text: [['/regex', 'Regex tester', 'Test patterns with live matches.'], ['/diff', 'Text compare', 'See what changed between two texts.'], ['/case', 'Case converter', 'camelCase, snake_case and more.'], ['/base64-encode', 'Base64', 'Encode and decode Base64.'], ['/html-entities', 'HTML entities', 'Escape and unescape HTML.'], ['/text-to-binary', 'Text to binary', 'Text as bits and back.'], ['/ascii-converter', 'ASCII and hex converter', 'Text as hex, decimal and more.'], ['/text-to-unicode', 'Unicode code points', 'U+ code points both ways.'], ['/base32', 'Base32', 'Encode and decode Base32.'], ['/rot13', 'ROT13', 'Rotate letters by 13.'], ['/morse', 'Morse code', 'Text to Morse and back.'], ['/number', 'Number base converter', 'Binary, octal, decimal, hex.'], ['/timestamp', 'Unix timestamp', 'Epoch time to dates and back.'], ['/cron', 'Cron explainer', 'Read a cron schedule in plain words.']],
  secure: [['/jwt-decoder', 'JWT decoder', 'Read a token\'s header and claims.'], ['/uuid-generator', 'UUID generator', 'Random v4 and time-ordered v7.'], ['/password', 'Password generator', 'Strong random passwords.'], ['/encryption-key-generator', 'Encryption key generator', 'Random keys for AES and more.'], ['/rsa-key-generator', 'RSA key generator', 'RSA key pairs in PEM.'], ['/sha256-generator', 'SHA-256 hash', 'Hash text with SHA-256.'], ['/hmac-generator', 'HMAC generator', 'Signed hashes with a key.'], ['/file-checksum', 'File checksum', 'SHA-256 of any file.'], ['/aes-encryption', 'AES encryption', 'Encrypt and decrypt text.']],
  css: [['/color', 'Color picker', 'HEX, RGB and HSL.'], ['/contrast', 'Contrast checker', 'WCAG contrast ratio.'], ['/px-to-em', 'px to em', 'Pixels to em and rem.']],
  img: [['/favicon', 'Favicon generator', 'favicon.ico and app icons.'], ['/file-to-data-uri', 'Image to Base64', 'Any file as a data URI.'], ['/hex-viewer', 'Hex viewer', 'The raw bytes of a file.'], ['/html-to-pdf', 'HTML to PDF', 'Save HTML as a PDF.']],
};

const specs = [];
for (const f of fs.readdirSync(path.join(root, 'scripts/dev-tools')).filter((f) => f.endsWith('.mjs')).sort()) {
  const mod = await import(path.join(root, 'scripts/dev-tools', f));
  specs.push(...mod.default);
}
const bySlug = Object.fromEntries(specs.map((s) => [s.slug, s]));

const tpl = fs.readFileSync(path.join(root, 'jwt-decoder.html'), 'utf8');
const header = tpl.slice(tpl.indexOf('<body>'), tpl.indexOf('<main'));
const footer = tpl.slice(tpl.indexOf('</main>') + 7, tpl.indexOf('<script src="/assets/crypto.js'));

function head(p) {
  const ld = { '@context': 'https://schema.org', '@graph': [] };
  if (p.app) ld['@graph'].push({ '@type': 'SoftwareApplication', name: p.h1, url: `https://wezzet.com/${p.slug}`, applicationCategory: 'DeveloperApplication', operatingSystem: 'Any (web browser)', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, description: p.desc });
  if (p.faq?.length) ld['@graph'].push({ '@type': 'FAQPage', mainEntity: p.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: strip(a) } })) });
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.title)} | Wezzet</title>
<meta name="description" content="${esc(p.desc)}">
<link rel="canonical" href="https://wezzet.com/${p.slug}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Wezzet">
<meta property="og:title" content="${esc(p.title)}">
<meta property="og:description" content="${esc(p.desc)}">
<meta property="og:url" content="https://wezzet.com/${p.slug}">
<meta property="og:image" content="https://wezzet.com/assets/og/site.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="https://wezzet.com/assets/og/site.png">
<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#121212" media="(prefers-color-scheme: dark)">
<link rel="icon" href="/favicon.ico?v=3" sizes="48x48">
<link rel="icon" href="/assets/icon-32.png?v=3" type="image/png" sizes="32x32">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png?v=3">
<script>try{(function(t){if(t==="dark"||t==="light")document.documentElement.dataset.theme=t})(localStorage.getItem("wz-theme"))}catch(e){}</script>
<style>.logo .logo-dark{display:none}:root[data-theme="dark"] .logo .logo-light{display:none}:root[data-theme="dark"] .logo .logo-dark{display:block}@media (prefers-color-scheme:dark){:root:not([data-theme="light"]) .logo .logo-light{display:none}:root:not([data-theme="light"]) .logo .logo-dark{display:block}}</style>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Inter:wght@400..700&display=swap">
<link rel="stylesheet" href="/assets/site.css?v=${V.site}">
<link rel="stylesheet" href="/assets/skin.css?v=${V.skin}">
<link rel="stylesheet" href="/assets/dev.css?v=${V.dev}">
<script type="application/ld+json">${JSON.stringify(ld)}</script>
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1814434432126124" crossorigin="anonymous"></script>
</head>
`;
}

function ioUI(io) {
  const modes = io.modes ? `<div class="segmented" role="radiogroup" aria-label="Mode">${io.modes.map(([v, l], i) => `<label><input type="radio" name="mode" value="${v}"${i === 0 ? ' checked' : ''}><span>${esc(l)}</span></label>`).join('')}</div>` : '';
  const bar = modes || io.opts ? `<div class="dv-bar">${modes}${io.opts || ''}</div>\n` : '';
  return `${bar}<div class="dv-io${io.stack ? ' stack' : ''}">
  <div class="field"><label for="in">${esc(io.inLabel || 'Input')}</label><textarea id="in" spellcheck="false" autocomplete="off" placeholder="${esc(io.ph || '')}"></textarea></div>
  <div class="field"><label for="out">${esc(io.outLabel || 'Result')}</label><textarea id="out" readonly spellcheck="false"></textarea></div>
</div>
<p class="dv-st" id="st" aria-live="polite"></p>
<div class="btn-row"><button class="btn" type="button" id="copy">Copy result</button><button class="btn btn-quiet" type="button" id="dl">Download</button>${io.swap ? '<button class="btn btn-quiet" type="button" id="swap">Use result as input</button>' : ''}<button class="btn btn-quiet" type="button" id="sample">Example</button>${io.file === false ? '' : '<label class="btn btn-quiet">Open file<input type="file" id="file" hidden></label>'}<button class="btn btn-quiet" type="button" id="clear">Clear</button></div>`;
}

function related(p) {
  const out = [['/developer', 'All developer tools']];
  const seen = new Set(['/developer', '/' + p.slug]);
  const add = (u, l) => { if (!seen.has(u) && out.length < 10) { seen.add(u); out.push([u, l]); } };
  for (const [u, l] of p.related || []) add(u, l);
  for (const s of specs) if (s.cat === p.cat) add('/' + s.slug, s.name);
  for (const [u, l] of EXISTING[p.cat] || []) add(u, l);
  return `<section class="section related" aria-labelledby="related"><h2 id="related">Related tools</h2><ul>${out.map(([u, l]) => `<li><a href="${u}">${esc(l)}</a></li>`).join('')}</ul></section>`;
}

function page(p) {
  const ui = p.io ? ioUI(p.io) : p.ui;
  // Steps show as a one-time walkthrough popup (assets/tour.js), not on the page.
  const steps = p.steps ? `<script type="application/json" id="wz-tour">${JSON.stringify({ slug: p.slug, steps: p.steps }).replace(/</g, '\\u003c')}</script>\n` : '';
  const guide = p.guide ? `<section class="guide" aria-labelledby="how"><h2 id="how">${esc(p.guide[0])}</h2>\n${p.guide[1]}\n</section>\n` : '';
  const faq = p.faq?.length ? `<section class="section faq" aria-labelledby="faq"><h2 id="faq">Questions</h2>${p.faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${a}</p></details>`).join('')}</section>\n` : '';
  const js = [...(p.vendor || []), `/assets/dev-core.js?v=${V.core}`, ...(p.pre || []), ...(p.noJs ? [] : [`/assets/dev/${p.js || p.slug}.js?v=${p.v || 2}`])];
  return head({ ...p, app: true }) + header + `<main data-dev>
  <div class="wrap">
    <div class="tool-head">
      <h1>${esc(p.h1)}</h1>
      <p class="lede">${p.lede}</p>${p.steps ? `\n      <button class="btn btn-quiet dv-how" type="button" data-tour="open">How it works</button>` : ''}
    </div>
    <div id="app" class="tight dv"${p.tool ? ` data-tool="${p.tool}"` : ''}>
${ui}
    </div>
${steps}${guide}${faq}${related(p)}
  </div>
</main>
` + footer + js.map((s) => `<script src="${s}" defer></script>`).join('\n') + (p.steps ? `\n<script src="/assets/tour.js?v=1" defer></script>` : '') + `
<script src="/assets/ui.js?v=${V.ui}" defer></script>
<script src="/assets/theme.js?v=${V.theme}" defer></script>
</body>
</html>
`;
}

function hub() {
  const secs = CATS.map(([id, name, blurb]) => {
    const items = [...specs.filter((s) => s.cat === id).map((s) => ['/' + s.slug, s.name, s.blurb]), ...(EXISTING[id] || [])]
      .sort((a, b) => a[1].localeCompare(b[1]));
    if (!items.length) return '';
    return `<section class="dv-hub-sec" id="${id}" aria-labelledby="h-${id}"><h2 id="h-${id}">${esc(name)}</h2><p class="lede" style="margin:-6px 0 14px">${esc(blurb)}</p>
<ul class="dv-hub">${items.map(([u, n, b]) => `<li><a href="${u}"><b>${esc(n)}</b><span>${esc(b)}</span></a></li>`).join('')}</ul></section>`;
  }).join('\n');
  const total = specs.length + Object.values(EXISTING).flat().length;
  const p = { slug: 'developer', title: 'Free Developer Tools Online: Formatters, Converters, Generators', desc: `${total} free developer tools that run in your browser: JSON, YAML, XML and SQL formatters, cURL converter, HTTP client, JWT, regex, subnet calculator, mock data and more. No sign-up.`, h1: 'Developer tools' };
  return head(p) + header + `<main>
  <div class="wrap">
    <div class="tool-head">
      <h1>Developer tools</h1>
      <p class="lede">${total} free tools for everyday coding work. They run in your browser, so your code, tokens and data stay on your device.</p>
      <nav class="dv-hub-nav" aria-label="Sections">${CATS.map(([id, n]) => `<a href="#${id}">${esc(n)}</a>`).join('')}</nav>
    </div>
${secs}
    <section class="section faq" aria-labelledby="faq"><h2 id="faq">Questions</h2><details><summary>Do these tools send my code anywhere?</summary><p>No. Almost all of them run entirely in your browser. The few that must reach the network, like the HTTP client, say so on the page and only contact the address you type.</p></details><details><summary>Do I need an account?</summary><p>No. Every tool is free with no sign-up.</p></details><details><summary>Can I ask for a tool?</summary><p>Yes. Post it in <a href="/forum/tools">the tools community</a>. The most-voted requests get built.</p></details></section>
  </div>
</main>
` + footer + `<script src="/assets/ui.js?v=${V.ui}" defer></script>
<script src="/assets/theme.js?v=${V.theme}" defer></script>
</body>
</html>
`;
}

for (const s of specs) {
  const f = path.join(root, s.slug + '.html');
  if (!s.noJs && !fs.existsSync(path.join(root, 'assets/dev', (s.js || s.slug) + '.js'))) throw new Error(`missing script for ${s.slug}`);
  if (fs.existsSync(f) && !fs.readFileSync(f, 'utf8').includes('<main data-dev>')) throw new Error(`${s.slug}.html already exists and was not made by this script`);
  fs.writeFileSync(f, page(s));
}
fs.writeFileSync(path.join(root, 'developer.html'), hub());

// Homepage search rows (home.js TOOLS array), sitemap and redirects.
const homePath = path.join(root, 'assets/home.js');
let home = fs.readFileSync(homePath, 'utf8');
const rows = [['developer tools (all)', '/developer', 'developer tools dev tools programmer coding web developer utilities formatter converter generator'], ...specs.map((s) => [s.name.toLowerCase(), '/' + s.slug, s.kw])];
for (const [name, url, kw] of rows) {
  const line = `    ${JSON.stringify([name, url, kw])},\n`;
  const re = new RegExp(`^    \\["[^\\n]*", "${url.replace(/[/-]/g, '\\$&')}", [^\\n]*\\n`, 'm');
  if (re.test(home)) home = home.replace(re, line);
  else home = home.replace(/\n  \]\.map\(\(\[name, url, kw\]\)/, (m) => '\n' + line.trimEnd().replace(/,$/, '') + ',' + m);
}
home = home.replace(/,\n,/g, ',\n');
fs.writeFileSync(homePath, home);

const smPath = path.join(root, 'sitemap.xml');
let sm = fs.readFileSync(smPath, 'utf8');
const today = new Date().toISOString().slice(0, 10);
for (const slug of ['developer', ...specs.map((s) => s.slug)]) {
  if (!sm.includes(`<loc>https://wezzet.com/${slug}</loc>`)) sm = sm.replace('</urlset>', `<url><loc>https://wezzet.com/${slug}</loc><lastmod>${today}</lastmod></url>\n</urlset>`);
}
fs.writeFileSync(smPath, sm);

const rdPath = path.join(root, '_redirects');
let rd = fs.readFileSync(rdPath, 'utf8');
for (const s of specs) for (const a of s.aliases || []) {
  const [from, to] = Array.isArray(a) ? a : [a, '/' + s.slug];
  if (fs.existsSync(path.join(root, from.slice(1) + '.html')) || bySlug[from.slice(1)]) throw new Error(`alias ${from} collides with a page`);
  if (!new RegExp(`^${from.replace(/[/-]/g, '\\$&')}\\s`, 'm').test(rd)) rd = rd.trimEnd() + `\n${from}    ${to}  301\n`;
}
fs.writeFileSync(rdPath, rd);
console.log(`${specs.length} developer tool pages + hub`);

// FAQs live on their own pages (/faq/<slug>): move them out of the pages just written.
(await import('node:child_process')).execFileSync('python3', [path.join(root, 'scripts/faq-pages.py'), 'developer.html', ...specs.map((s) => s.slug + '.html')], { stdio: 'inherit' });
