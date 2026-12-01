const num = (id, label, val, extra = '') => `<div class="field"><label for="${id}">${label}</label><input type="number" id="${id}" value="${val}" ${extra}></div>`;
const sel = (id, label, opts, pick) => `<div class="field"><label for="${id}">${label}</label><select id="${id}">${opts.map(([v, l]) => `<option value="${v}"${v === pick ? ' selected' : ''}>${l}</option>`).join('')}</select></div>`;
const color = (id, label, val) => `<div class="field"><label for="${id}">${label}</label><input type="color" id="${id}" value="${val}" class="dv-color"></div>`;
const txt = (id, label, val = '', extra = '') => `<div class="field"><label for="${id}">${label}</label><input type="text" id="${id}" value="${val}" ${extra}></div>`;

export default [
  {
    slug: 'clamp-generator', cat: 'css', name: 'CSS clamp() generator', blurb: 'Fluid font sizes and spacing.',
    kw: 'css clamp generator fluid typography calculator responsive font size clamp vw rem fluid spacing min max viewport',
    title: 'CSS clamp() Generator for Fluid Font Sizes', desc: 'Set a size for small and large screens and get a CSS clamp() value that scales smoothly between them, in rem or px, with a preview at common widths.',
    h1: 'CSS clamp() generator', lede: 'Choose how big something should be on a phone and on a wide screen. You get one line of CSS that grows smoothly in between.',
    aliases: ['/fluid-typography', '/css-clamp', '/fluid-type-calculator'], js: 'css-math', tool: 'clamp', v: 1,
    ui: `<div class="dv-grid">${num('minv', 'Size on small screens (px)', 18)}${num('maxv', 'Size on large screens (px)', 32)}${num('minw', 'Small screen width (px)', 375)}${num('maxw', 'Large screen width (px)', 1440)}</div>
<div class="dv-grid">${sel('unit', 'Output unit', [['rem', 'rem'], ['px', 'px']], 'rem')}${num('root', 'Root font size (px)', 16)}${txt('prop', 'CSS property', 'font-size', 'spellcheck="false"')}</div>
<p class="dv-st" id="st" aria-live="polite"></p>
<div class="field"><label for="out">CSS</label><input type="text" id="out" class="mono" readonly></div>
<div class="btn-row"><button class="btn" type="button" id="copy">Copy</button></div>
<p id="sample" style="font-weight:700;line-height:1.15;margin:18px 0">This text uses the size for your window.</p>
<div class="dv-tablewrap"><table class="dv-table"><thead><tr><th>Screen width</th><th>Size</th></tr></thead><tbody id="prev"></tbody></table></div>`,
    guide: ['How it works', `<p><code>clamp(min, preferred, max)</code> uses the middle value but never goes below the first or above the last. The middle value mixes a fixed part with a <code>vw</code> part, so it grows in a straight line with the window width, hitting your small size at the small width and your large size at the large width.</p>
<h3>Accessibility</h3>
<p>Output in rem, so text still grows when someone raises their browser's font size. Keep the large size no more than about 2.5 times the small one, or zooming stops making a difference.</p>`],
    faq: [['Can I use it for spacing too?', 'Yes. Change the property to padding, gap or margin.'], ['Which browsers support clamp()?', 'All current browsers.'], ['Why is the preview text different on my phone?', 'It uses the width of the window you are viewing in.']],
    related: [['/px-to-em','PX to EM and REM']],
  },
  {
    slug: 'viewport-units', cat: 'css', name: 'Viewport unit calculator', blurb: 'px to vw, vh, vmin and vmax.',
    kw: 'viewport units calculator px to vw converter vw to px vh to px vmin vmax dvh svh calculator responsive css units',
    title: 'Viewport Unit Calculator: px to vw, vh, vmin, vmax', desc: 'Convert pixels to vw, vh, vmin and vmax and back for any screen size, with presets for phones, tablets and desktops. Shows the rem value too.',
    h1: 'Viewport unit calculator', lede: 'Pick a screen size, enter a value in px or a viewport unit, and see it in every other unit.',
    aliases: ['/px-to-vw', '/vw-to-px', '/vh-calculator'], js: 'css-math', tool: 'viewport', v: 1,
    ui: `<div class="dv-row">${[['390x844', 'iPhone'], ['412x915', 'Android'], ['820x1180', 'iPad'], ['1366x768', 'Laptop'], ['1920x1080', 'Desktop']].map(([v, l]) => `<button class="btn btn-quiet" type="button" data-vp="${v}">${l}</button>`).join('')}<button class="btn btn-quiet" type="button" id="mine">This window</button></div>
<div class="dv-grid" style="margin-top:12px">${num('vw', 'Viewport width (px)', 1440)}${num('vh', 'Viewport height (px)', 900)}${num('val', 'Value', 48, 'step="any"')}${sel('from', 'Unit', [['px', 'px'], ['vw', 'vw'], ['vh', 'vh'], ['vmin', 'vmin'], ['vmax', 'vmax']], 'px')}</div>
<p class="dv-st" id="st" aria-live="polite"></p>
<div class="dv-cards" id="cards"></div>`,
    guide: ['The units', `<p><b>1vw</b> is 1% of the viewport width and <b>1vh</b> 1% of its height. <b>vmin</b> uses whichever side is smaller and <b>vmax</b> the larger. On phones, the address bar changes the height, so CSS also has <code>svh</code> (small, bar shown), <code>lvh</code> (large, bar hidden) and <code>dvh</code> (follows it live). Use <code>100dvh</code> for full-screen sections.</p>`],
    faq: [['Should I size text with vw alone?', 'No, it ignores the user\'s zoom. Combine it with rem in <a href="/clamp-generator">clamp()</a>.'], ['Does vw include the scrollbar?', 'Yes on desktop, so 100vw can be slightly wider than the page.'], ['Is anything sent online?', 'No.']],
    related: [['/px-to-em','PX to EM and REM'],['/browser-info','Browser info']],
  },
  {
    slug: 'grid-calculator', cat: 'css', name: 'Spacing grid calculator', blurb: 'Snap values to a 4 or 8 px grid.',
    kw: '8px grid calculator 4px grid spacing scale design tokens spacing system snap to grid css custom properties spacing',
    title: 'Spacing Grid Calculator: 8px and 4px Grids', desc: 'Snap any value to an 8px or 4px grid and generate a spacing scale as CSS custom properties for your design system.',
    h1: 'Spacing grid calculator', lede: 'Check whether a value sits on your grid, round it to the nearest step, and copy a full spacing scale as CSS variables.',
    aliases: ['/8px-grid', '/spacing-scale', '/4px-grid'], js: 'css-math', tool: 'grid', v: 1,
    ui: `<div class="dv-grid">${sel('base', 'Grid', [['4', '4 px'], ['8', '8 px'], ['6', '6 px'], ['10', '10 px'], ['12', '12 px']], '8')}${num('val', 'Value to check (px)', 27, 'step="any"')}</div>
<p class="dv-st" id="st" aria-live="polite"></p>
<div class="dv-cards" id="cards"></div>
<h2 style="font-size:1.1rem;margin-top:20px">Spacing scale</h2>
<ul class="dv-list" id="scale"></ul>
<div class="field" style="margin-top:12px"><label for="css">CSS variables</label><textarea id="css" class="short mono" readonly></textarea></div>
<div class="btn-row"><button class="btn" type="button" id="copy">Copy CSS</button></div>`,
    guide: ['Why use a grid', `<p>When every margin, padding and size is a multiple of one number, layouts line up without thinking, and designers and developers stop debating 13px versus 15px. 8px is the most common base because it divides cleanly into most screen sizes. 4px gives half steps for small details like icon gaps.</p>`],
    faq: [['Should font sizes be on the grid?', 'Line heights should be, so text lines up with everything else. Font sizes can be anything.'], ['Can I rename the variables?', 'Yes, copy the CSS and edit it.'], ['Is anything sent online?', 'No.']],
    related: [],
  },
  {
    slug: 'golden-ratio', cat: 'css', name: 'Golden ratio and type scale', blurb: 'Split sizes and build a type scale.',
    kw: 'golden ratio calculator 1.618 type scale generator modular scale typography font size scale major third perfect fourth css',
    title: 'Golden Ratio Calculator and Type Scale Generator', desc: 'Split any length by the golden ratio and build a modular type scale (golden ratio, perfect fourth, major third and more) as CSS variables.',
    h1: 'Golden ratio and type scale', lede: 'Split a width by the golden ratio, or build a set of font sizes where each step is a fixed ratio bigger than the last.',
    aliases: ['/golden-ratio-calculator', '/type-scale', '/modular-scale'], js: 'css-math', tool: 'golden', v: 1,
    ui: `<div class="dv-grid">${num('val', 'Length to split', 960, 'step="any"')}${sel('ratio', 'Ratio', [['1.067', 'Minor second 1.067'], ['1.125', 'Major second 1.125'], ['1.2', 'Minor third 1.2'], ['1.25', 'Major third 1.25'], ['1.333', 'Perfect fourth 1.333'], ['1.5', 'Perfect fifth 1.5'], ['1.618', 'Golden ratio 1.618']], '1.618')}${num('base', 'Base font size (px)', 16)}</div>
<p class="dv-st" id="st" aria-live="polite"></p>
<div class="dv-cards" id="cards"></div>
<h2 style="font-size:1.1rem;margin-top:20px">Type scale</h2>
<ul class="dv-list" id="scale"></ul>
<div class="field" style="margin-top:12px"><label for="css">CSS variables</label><textarea id="css" class="short mono" readonly></textarea></div>
<div class="btn-row"><button class="btn" type="button" id="copy">Copy CSS</button></div>`,
    guide: ['Choosing a ratio', `<p>The golden ratio (about 1.618) gives dramatic jumps that suit posters and landing pages. For apps and long reading, smaller ratios like the major third (1.25) or perfect fourth (1.333) keep headings from getting huge. Each step multiplies the one before it, which is why it feels consistent.</p>`],
    faq: [['What is the golden ratio?', 'A number, about 1.618, where the whole divided by the larger part equals the larger part divided by the smaller.'], ['Why rem?', 'So text respects the visitor\'s font size setting.'], ['Is anything sent online?', 'No.']],
    related: [['/px-to-em','PX to EM and REM']],
  },
  {
    slug: 'code-to-image', cat: 'img', name: 'Code to image', blurb: 'Pretty screenshots of code snippets.',
    kw: 'code to image code screenshot generator beautiful code snippet image share code image png syntax highlight code picture',
    title: 'Code to Image: Pretty Code Screenshots', desc: 'Turn a code snippet into a clean PNG with a window frame, themes, line numbers and padding, ready for slides, docs and social posts.',
    h1: 'Code to image', lede: 'Paste code, pick a theme and download a sharp PNG for slides, docs or a post.',
    aliases: ['/code-screenshot', '/code-image', '/code-snapshot'], js: 'images', tool: 'code', v: 1,
    ui: `<div class="field"><label for="in">Code</label><textarea id="in" class="big short mono" spellcheck="false"></textarea></div>
<div class="dv-grid">${sel('theme', 'Theme', [['night', 'Night'], ['red', 'Wezzet red'], ['paper', 'Paper'], ['ocean', 'Ocean']], 'night')}${num('pad', 'Padding', 48, 'min="0" max="160"')}${num('fs', 'Font size', 16, 'min="10" max="32"')}${txt('title', 'Window title', 'app.js')}</div>
<div class="dv-bar"><label class="check"><input type="checkbox" id="nums" checked> Line numbers</label><label class="check"><input type="checkbox" id="transparent"> Transparent background</label></div>
<p class="dv-st" id="st" aria-live="polite"></p>
<div class="dv-canvas" style="overflow:auto"><canvas id="cv" style="max-width:100%;height:auto"></canvas></div>
<div class="btn-row"><button class="btn" type="button" id="dl">Download PNG</button><button class="btn btn-quiet" type="button" id="copyimg">Copy image</button></div>`,
    guide: ['Tips', `<p>Keep snippets short: 10 to 25 lines reads well on a slide or phone. The image is drawn at twice its size so it stays sharp on high-resolution screens. Highlighting is simple and works for most C-like languages, Python, HTML and CSS.</p>`],
    faq: [['Is my code uploaded?', 'No. The image is drawn in your browser.'], ['Why not just take a screenshot?', 'This gives consistent padding, crisp text and no editor clutter.'], ['Can I paste it straight into a chat?', 'Use Copy image, which works in most current browsers.']],
    related: [['/html-formatter','HTML formatter']],
  },
  {
    slug: 'placeholder-image', cat: 'img', name: 'Placeholder image generator', blurb: 'Dummy images in any size and color.',
    kw: 'placeholder image generator dummy image placeholder png svg any size image mockup filler image data uri 1200x630',
    title: 'Placeholder Image Generator (PNG, SVG, Data URI)', desc: 'Make placeholder images in any size, color and label, as PNG, JPEG, WebP or SVG, or copy a data URI to drop straight into your HTML.',
    h1: 'Placeholder image generator', lede: 'Set a size, colors and label, then download the image or copy a data URI so your mockup needs no external service.',
    aliases: ['/dummy-image', '/placeholder', '/image-placeholder'], js: 'images', tool: 'placeholder', v: 1,
    ui: `<div class="dv-row">${['1200x630', '1920x1080', '800x600', '600x400', '400x400', '1080x1920', '300x250', '728x90'].map((s) => `<button class="btn btn-quiet" type="button" data-size="${s}">${s.replace('x', ' × ')}</button>`).join('')}</div>
<div class="dv-grid" style="margin-top:12px">${num('w', 'Width', 1200, 'min="1" max="8000"')}${num('h', 'Height', 630, 'min="1" max="8000"')}${color('bg', 'Background', '#e9e9ec')}${color('fg', 'Text', '#6b6b76')}</div>
<div class="dv-grid">${txt('text', 'Label (blank shows the size)')}</div>
<div class="dv-bar"><label class="check"><input type="checkbox" id="cross"> Cross lines</label></div>
<p class="dv-st" id="st" aria-live="polite"></p>
<div class="dv-canvas"><canvas id="cv" style="max-width:100%;height:auto;display:block;margin:auto"></canvas></div>
<div class="btn-row"><button class="btn" type="button" data-fmt="png">PNG</button><button class="btn btn-quiet" type="button" data-fmt="jpeg">JPEG</button><button class="btn btn-quiet" type="button" data-fmt="webp">WebP</button><button class="btn btn-quiet" type="button" data-fmt="svg">SVG</button></div>
<div class="field" style="margin-top:12px"><label for="svg">SVG code</label><textarea id="svg" class="short mono" readonly></textarea></div>
<div class="field"><label for="uri">Data URI</label><textarea id="uri" class="short mono wrap" readonly></textarea></div>
<div class="btn-row"><button class="btn btn-quiet" type="button" id="copyuri">Copy data URI</button></div>`,
    guide: ['Data URI or file?', `<p>The SVG data URI is tiny and can go straight into an <code>&lt;img src&gt;</code> or CSS <code>background</code>, so prototypes work offline and don't rely on a placeholder website staying up. Download a PNG when a tool needs a real file.</p>`],
    faq: [['Is there a size limit?', 'Up to 8000 pixels per side, which most browsers can draw.'], ['Is anything uploaded?', 'No.'], ['Can I use these images commercially?', 'Yes, they are yours.']],
    related: [['/resize','Image resizer']],
  },
  {
    slug: 'og-image-maker', cat: 'img', name: 'Open Graph image maker', blurb: '1200 × 630 social preview images.',
    kw: 'og image generator open graph image maker social preview image twitter card image 1200x630 link preview image meta tags',
    title: 'Open Graph Image Maker: 1200 × 630 Link Previews', desc: 'Design a social preview image for your page with a title, tag, colors and logo, download it as PNG or JPEG, and copy the og:image meta tags.',
    h1: 'Open Graph image maker', lede: 'Make the picture that shows when your link is shared on X, LinkedIn, Slack or iMessage, then copy the tags for your page.',
    aliases: ['/og-image-generator', '/open-graph-image', '/social-preview-image', '/twitter-card-image'], js: 'images', tool: 'og', v: 1,
    ui: `<div class="dv-grid">${txt('title', 'Title', 'Ship faster with fewer meetings')}${txt('tag', 'Small label', 'Engineering blog')}${txt('foot', 'Footer', 'example.com')}</div>
<div class="dv-grid">${sel('style', 'Style', [['gradient', 'Gradient'], ['solid', 'Solid'], ['grid', 'Grid'], ['split', 'Split']], 'gradient')}${color('c1', 'Color 1', '#bd1f29')}${color('c2', 'Color 2', '#3b0d11')}${color('ink', 'Text', '#ffffff')}${num('fs', 'Title size', 72, 'min="32" max="120"')}</div>
<div class="dv-row" style="margin-top:4px">${[['#bd1f29,#3b0d11,#ffffff', 'Red'], ['#111114,#2b2b33,#ffffff', 'Night'], ['#f5f1e8,#e6dcc6,#1a1a1a', 'Paper'], ['#0f4c5c,#1b998b,#ffffff', 'Teal'], ['#ffd166,#ef476f,#1a1a1a', 'Sunset']].map(([v, l]) => `<button class="btn btn-quiet" type="button" data-pal="${v}">${l}</button>`).join('')}</div>
<div class="dv-bar" style="margin-top:10px"><label class="check"><input type="checkbox" id="serif"> Serif title</label><label class="btn btn-quiet" style="cursor:pointer">Add logo<input type="file" id="logo" accept="image/*" hidden></label></div>
<p class="dv-st" id="st" aria-live="polite"></p>
<div class="dv-canvas"><canvas id="cv" style="width:100%;height:auto;display:block;border-radius:8px"></canvas></div>
<div class="btn-row"><button class="btn" type="button" id="dl">Download PNG</button><button class="btn btn-quiet" type="button" id="dljpg">Download JPEG</button></div>
<div class="field" style="margin-top:12px"><label for="meta">Meta tags</label><textarea id="meta" class="short mono" readonly></textarea></div>
<div class="btn-row"><button class="btn btn-quiet" type="button" id="copymeta">Copy tags</button></div>`,
    guide: ['Getting previews right', `<p>1200 × 630 is the size X, Facebook, LinkedIn and Slack all handle well. Keep the important words away from the edges, since some apps crop to a square. Upload the image to your site, put its full https URL in the tags, then paste your link into a chat to check the preview.</p>
<p>Platforms cache previews, so after changing an image, use a new file name.</p>`],
    faq: [['Is my logo uploaded?', 'No. Everything is drawn in your browser.'], ['PNG or JPEG?', 'PNG for flat colors and text, JPEG if you add a photo and want a smaller file.'], ['Why doesn\'t my new image show?', 'The platform has cached the old one. Rename the file or use the platform\'s debugger.']],
    related: [],
  },
  {
    slug: 'app-icon-generator', cat: 'img', name: 'App icon generator', blurb: 'iOS, Android and PWA icons in one ZIP.',
    kw: 'app icon generator ios app icon sizes android launcher icon pwa icons maskable icon favicon generator apple touch icon zip all sizes',
    title: 'App Icon Generator: iOS, Android and PWA Sizes', desc: 'Turn one square image into every iOS, Android, PWA and favicon size, with padding and background options, and download them as a ZIP.',
    h1: 'App icon generator', lede: 'Choose one large square image and get every icon size your app or website needs in a single ZIP.',
    aliases: ['/icon-generator', '/pwa-icon-generator', '/ios-icon-generator', '/android-icon-generator'], js: 'images', tool: 'icons', vendor: ['/vendor/fflate-0.8.3.min.js'], v: 1,
    ui: `<label class="dropzone" style="display:block;cursor:pointer"><span class="btn">Choose an image</span><p>A 1024 × 1024 PNG or SVG works best.</p><input type="file" id="file" accept="image/*" hidden></label>
<div class="dv-bar" style="margin-top:12px"><label class="check"><input type="checkbox" id="s-ios" checked> iOS</label><label class="check"><input type="checkbox" id="s-android" checked> Android</label><label class="check"><input type="checkbox" id="s-pwa" checked> PWA and favicon</label></div>
<div class="dv-grid">${sel('bgmode', 'Background', [['transparent', 'Keep transparent'], ['color', 'Fill with color']], 'transparent')}${color('color', 'Fill color', '#ffffff')}${num('pad', 'Padding (%)', 0, 'min="0" max="30"')}</div>
<p class="dv-st" id="st" aria-live="polite"></p>
<div id="prev" class="dv-row" style="gap:14px;align-items:flex-end"></div>
<div class="btn-row"><button class="btn" type="button" id="zip">Download ZIP</button></div>`,
    guide: ['What you get', `<p>The ZIP has the App Store and iPhone/iPad sizes, Android launcher icons in their mipmap folders, PWA icons including a maskable one with a safe zone, an Apple touch icon and favicons. iOS adds its own rounded corners, so give it a square image with no transparency: choose Fill with color.</p>`],
    faq: [['Is my image uploaded?', 'No. It is resized and zipped in your browser.'], ['What is a maskable icon?', 'An Android icon with extra padding, so the system can crop it to a circle or squircle without cutting the logo.'], ['Do I need the manifest code?', 'The ZIP includes a short README with the HTML and manifest lines.']],
    related: [['/favicon','Favicon generator'],['/resize','Image resizer']],
  },
  {
    slug: 'sprite-sheet', cat: 'img', name: 'Sprite sheet generator', blurb: 'Pack images into one sheet with CSS.',
    kw: 'sprite sheet generator css sprite generator texture atlas pack images into one png sprite css background-position json atlas game sprites',
    title: 'Sprite Sheet Generator: CSS Sprites and JSON Atlas', desc: 'Drop in images to pack them into one sprite sheet PNG, with CSS classes using background-position and a JSON atlas for games.',
    h1: 'Sprite sheet generator', lede: 'Drop icons or animation frames to pack them into one PNG. Copy the CSS for websites or the JSON for game engines.',
    aliases: ['/css-sprite-generator', '/texture-atlas', '/sprite-generator'], js: 'images', tool: 'sprite', v: 1,
    ui: `<label class="dropzone" id="drop" style="display:block;cursor:pointer"><span class="btn">Choose images</span><p>or drop them here. They are sorted by file name.</p><input type="file" id="files" accept="image/*" multiple hidden></label>
<div class="dv-grid" style="margin-top:12px">${sel('layout', 'Layout', [['grid', 'Grid'], ['row', 'Row'], ['column', 'Column']], 'grid')}${num('gap', 'Gap (px)', 2, 'min="0" max="64"')}${sel('size', 'Resize to', [['0', 'Original sizes'], ['16', '16 px'], ['24', '24 px'], ['32', '32 px'], ['48', '48 px'], ['64', '64 px'], ['128', '128 px']], '0')}${txt('cls', 'CSS class prefix', 'icon', 'spellcheck="false"')}${txt('name', 'File name', 'sprite', 'spellcheck="false"')}</div>
<p class="dv-st" id="st" aria-live="polite"></p>
<div class="dv-canvas" style="overflow:auto;background:repeating-conic-gradient(#0000000d 0 25%,transparent 0 50%) 0 0/16px 16px"><canvas id="cv" style="max-width:100%;height:auto;image-rendering:pixelated"></canvas></div>
<div class="btn-row"><button class="btn" type="button" id="dl">Download PNG</button><button class="btn btn-quiet" type="button" id="clear">Clear</button></div>
<div class="field" style="margin-top:12px"><label for="css">CSS</label><textarea id="css" class="short mono" readonly></textarea></div>
<div class="btn-row"><button class="btn btn-quiet" type="button" id="copycss">Copy CSS</button></div>
<div class="field" style="margin-top:12px"><label for="json">JSON atlas</label><textarea id="json" class="short mono" readonly></textarea></div>
<div class="btn-row"><button class="btn btn-quiet" type="button" id="copyjson">Copy JSON</button></div>`,
    guide: ['When sprites help', `<p>For games, one texture with an atlas loads faster and draws faster than dozens of files; the JSON uses the common frames format that Phaser, PixiJS and others read. For websites, HTTP/2 makes separate files cheap, so sprites mostly help with large icon sets or CSS-only animations.</p>
<p>Keep a gap of 1 or 2 pixels so neighbouring images don't bleed into each other when scaled.</p>`],
    faq: [['Are my images uploaded?', 'No. Packing happens in your browser.'], ['Can I control the order?', 'Images are sorted by file name, so number your frames (frame-01, frame-02).'], ['What formats work?', 'Anything your browser can open: PNG, JPEG, WebP, GIF (first frame) and SVG.']],
    related: [['/gif','GIF maker'],['/resize','Image resizer']],
  },
  {
    slug: 'code-playground', cat: 'run', name: 'HTML, CSS and JS playground', blurb: 'Write web code and see it live.',
    kw: 'html css js playground online code editor live preview javascript playground html editor online codepen alternative run javascript online console',
    title: 'HTML, CSS and JavaScript Playground With Live Preview', desc: 'Write HTML, CSS and JavaScript and see the result as you type, with a console, saved drafts, and one-click export to a file or a Wezzet Host site.',
    h1: 'Code playground', lede: 'Try an idea in seconds. The preview runs in a locked-down frame, your code is saved in this browser, and you can publish it with <a href="/host">Wezzet Host</a>.',
    aliases: ['/html-playground', '/css-playground', '/js-playground', '/javascript-playground', '/html-editor'], js: 'playground', v: 1,
    ui: `<div class="dv-bar"><div class="segmented" role="radiogroup" aria-label="Show">${[['all', 'All'], ['html', 'HTML'], ['css', 'CSS'], ['js', 'JS']].map(([v, l], i) => `<label><input type="radio" name="mode" value="${v}"${i ? '' : ' checked'}><span>${l}</span></label>`).join('')}</div><label class="check"><input type="checkbox" id="auto" checked> Live update</label></div>
<div class="dv-split" style="margin-top:12px"><div>
<div class="field"><label for="html">HTML</label><textarea id="html" class="short mono" spellcheck="false" style="white-space:pre;overflow-wrap:normal;overflow-x:auto;min-height:150px"></textarea></div>
<div class="field"><label for="css">CSS</label><textarea id="css" class="short mono" spellcheck="false" style="white-space:pre;overflow-wrap:normal;overflow-x:auto;min-height:150px"></textarea></div>
<div class="field"><label for="js">JavaScript</label><textarea id="js" class="short mono" spellcheck="false" style="white-space:pre;overflow-wrap:normal;overflow-x:auto;min-height:150px"></textarea></div>
</div><div>
<iframe id="frame" class="dv-frame" style="min-height:480px" sandbox="allow-scripts allow-modals" title="Preview"></iframe>
<div class="dv-row" style="justify-content:space-between;margin-top:8px"><b>Console</b><button class="btn btn-quiet" type="button" id="clearcon">Clear</button></div>
<div class="dv-out dv-console" id="console" aria-live="polite"></div>
</div></div>
<div class="btn-row"><button class="btn" type="button" id="run">Run (Ctrl+Enter)</button><button class="btn btn-quiet" type="button" id="export">Download HTML</button><button class="btn btn-quiet" type="button" id="host">Publish with Host</button><button class="btn btn-quiet" type="button" id="reset">Example</button></div>`,
    guide: ['How it works', `<p>Your three boxes are combined into one page and loaded into a sandboxed frame that can't reach this site, your cookies or other tabs. <code>console.log</code> and errors show below the preview. Tab inserts two spaces and Ctrl+Enter (Cmd+Enter on a Mac) runs it.</p>
<h3>Libraries</h3>
<p>Add a <code>&lt;script src&gt;</code> tag to the HTML box to load a library from a CDN like jsDelivr. When you are happy, Download HTML gives you a single file, or Publish with Host turns it into a page at wezzet.com/host.</p>`],
    faq: [['Is my code saved?', 'Yes, in this browser only. Nothing is sent to Wezzet until you choose to publish.'], ['Can the code access my data?', 'No. The preview runs in a sandbox with no access to this page or its storage.'], ['Can I use modules?', 'Yes. Use <code>&lt;script type="module"&gt;</code> in the HTML box and import from a CDN.']],
    related: [['/host','Wezzet Host'],['/html-formatter','HTML formatter'],['/css-formatter','CSS formatter']],
  },
];
