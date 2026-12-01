export default [
  {
    slug: 'user-agent', cat: 'text', name: 'User agent parser', blurb: 'Browser, OS and device from a UA string.',
    kw: 'user agent parser what is my user agent ua string browser detection os device bot detection user-agent lookup',
    title: 'User Agent Parser: What Is My User Agent?', desc: 'See your browser\'s user agent and what it means, or paste any user-agent string to find the browser, version, engine, operating system, device and bots.',
    h1: 'User agent parser', lede: 'Your browser\'s user agent is filled in already. Paste any other one, for example from a server log, to see what it was.',
    aliases: ['/user-agent-parser', '/whats-my-user-agent', '/ua-parser', '/my-user-agent'],
    ui: `<div class="field"><label for="in">User-agent string</label><textarea id="in" class="big short mono wrap" spellcheck="false"></textarea></div>
<div class="dv-row" style="margin:10px 0"><button class="btn btn-quiet" type="button" id="mine">Mine</button>${[['iPhone', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'], ['Android', 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'], ['Edge on Windows', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0'], ['Googlebot', 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'], ['ClaudeBot', 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +claudebot@anthropic.com)'], ['curl', 'curl/8.7.1']].map(([l, u]) => `<button class="btn btn-quiet" type="button" data-ua="${u}">${l}</button>`).join('')}</div>
<p class="dv-st" id="st" aria-live="polite"></p>
<div class="dv-cards" id="cards"></div>
<div class="field" style="margin-top:14px"><label for="json">As JSON</label><textarea id="json" class="big short mono" readonly></textarea></div>
<div class="btn-row"><button class="btn" type="button" id="copy">Copy JSON</button></div>`,
    guide: ['Why user agents are confusing', `<p>For historical reasons almost every browser claims to be "Mozilla/5.0", and Chrome, Edge and Opera all mention Safari. The parser checks the most specific names first, so Edge isn't mistaken for Chrome.</p>
<h3>Frozen details</h3>
<p>Modern Chrome and Edge freeze parts of the string: Windows 11 still says "Windows NT 10.0", and Android hides the phone model. For your own browser, this page asks the newer client hints API for the real values.</p>
<h3>Bots</h3>
<p>Search engine crawlers, AI crawlers like GPTBot and ClaudeBot, link previewers and command-line tools are flagged. Anyone can fake a user agent, so don't use it for security.</p>`],
    faq: [['Is my user agent sent to Wezzet?', 'Your browser sends it with every page request, like on any site. This tool reads it in the page and sends nothing extra.'], ['Can it detect every device?', 'It covers the common browsers, systems and bots. Rare devices may show as Unknown.'], ['Should I use the user agent to change my site?', 'Prefer feature detection. Use user agents for analytics and debugging.']],
  },
  {
    slug: 'browser-info', cat: 'text', name: 'Browser info', blurb: 'Screen, features and settings of this browser.',
    kw: 'browser info what browser am i using screen resolution viewport size device pixel ratio browser features check my browser capabilities timezone',
    title: 'Browser Info: Screen, Viewport and Features', desc: 'See everything your browser reports: screen and viewport size, pixel ratio, time zone, language, GPU, dark mode, and which web features it supports.',
    h1: 'Browser info', lede: 'Your screen, window, language, time zone, graphics and supported web features at a glance. Handy for bug reports: copy it all as text.',
    aliases: ['/my-browser', '/whats-my-browser', '/screen-size', '/viewport-size'],
    ui: `<div class="btn-row" style="margin-top:0"><button class="btn" type="button" id="copy">Copy as text</button><button class="btn btn-quiet" type="button" id="dl">Download</button></div>
<div id="info"></div>`,
    guide: ['What the numbers mean', `<p><b>Screen size</b> is in CSS pixels. Multiply by the <b>device pixel ratio</b> to get the physical pixels: a ratio of 2 or 3 means a sharp "retina" display. The <b>viewport</b> is the part of the window a page can use, and it updates when you resize.</p>
<h3>Missing values</h3>
<p>Some browsers hide details like memory, GPU or network speed to protect privacy. That is normal.</p>`],
    faq: [['Is any of this sent to Wezzet?', 'No. It is read in this page and shown to you only.'], ['How do I share it for a bug report?', 'Press Copy as text and paste it into the report.'], ['Why does my screen look smaller than its resolution?', 'Your system scales the display, which is what the pixel ratio shows.']],
  },
  {
    slug: 'unicode-inspector', cat: 'text', name: 'Unicode inspector', blurb: 'Code points, bytes and hidden characters.',
    kw: 'unicode inspector character info code point utf-8 bytes utf-16 identify character find invisible characters homoglyph emoji breakdown',
    title: 'Unicode Inspector: Code Points, UTF-8 Bytes and Hidden Characters', desc: 'Paste text to see every character\'s code point, type, script, UTF-8 and UTF-16 bytes and escapes. Finds invisible characters and look-alike letters.',
    h1: 'Unicode inspector', lede: 'See exactly what is in a string: each character\'s code point, bytes and escapes, plus hidden characters and letters from other alphabets.',
    aliases: ['/unicode-lookup', '/character-inspector', '/what-character-is-this'], js: 'unicode', tool: 'inspect',
    ui: `<div class="field"><label for="in">Text</label><textarea id="in" class="big short wrap" spellcheck="false"></textarea></div>
<p class="dv-st" id="st" aria-live="polite"></p>
<div class="dv-cards" id="sum"></div>
<div id="tbl" style="margin-top:14px"></div>`,
    guide: ['Why a string can surprise you', `<p>What you see as one character can be several code points: an emoji like 👩‍💻 is three joined with a zero-width joiner, and "é" can be one code point or an "e" plus a combining accent. That is why string lengths differ between languages: JavaScript counts UTF-16 units, Python counts code points and databases often count bytes.</p>
<h3>Hidden and look-alike characters</h3>
<p>Zero-width spaces, byte order marks and direction overrides are invisible but break comparisons, code and URLs. Letters from other alphabets, like Cyrillic "а", look identical to Latin ones and are used in fake links. Both are highlighted.</p>`],
    faq: [['Does it show official character names?', 'It shows the type and script for every character and names for the common invisible and punctuation characters. The full Unicode name list is too large to load here.'], ['How do I remove invisible characters?', 'Use the <a href="/whitespace">whitespace visualizer</a>\'s Clean up button.'], ['Is my text uploaded?', 'No.']],
  },
  {
    slug: 'unicode-escape', cat: 'text', name: 'Unicode escape converter', blurb: 'Text to \\u escapes and back.',
    kw: 'unicode escape unescape converter \\u escape sequences javascript python css html entities non ascii to escape decode \\u00e9',
    title: 'Unicode Escape and Unescape: \\u, \\x, HTML and CSS', desc: 'Convert text to Unicode escapes for JavaScript (\\u00e9, \\u{1F600}), Python, CSS and HTML, or decode escape sequences back to readable text.',
    h1: 'Unicode escape converter', lede: 'Turn special characters into escapes your code accepts, or decode <code>\\u00e9</code>, <code>\\x41</code> and <code>&amp;#x2764;</code> back to text.',
    aliases: ['/unicode-unescape', '/unicode-converter'], js: 'unicode', tool: 'escape',
    io: { modes: [['js', 'JS \\uXXXX'], ['es6', 'JS \\u{…}'], ['python', 'Python'], ['html', 'HTML &#x;'], ['css', 'CSS'], ['codepoint', 'U+ list'], ['unescape', 'Decode']], opts: '<label class="check"><input type="checkbox" data-opt="ascii" checked> Keep plain ASCII as is</label>', inLabel: 'Text', ph: 'Café 🚀' },
    guide: ['Which escape to use', `<p>JavaScript and JSON accept <code>\\uXXXX</code>; characters above U+FFFF, like most emoji, need two of them (a surrogate pair) or the newer <code>\\u{1F680}</code>. Python uses <code>\\xXX</code>, <code>\\uXXXX</code> and <code>\\UXXXXXXXX</code>. CSS uses a backslash and hex digits followed by a space, and HTML uses <code>&amp;#x…;</code>.</p>
<h3>Decoding</h3>
<p>Decode understands all of these at once, plus <code>U+…</code> and <code>%u…</code>, so you can paste mixed text from logs.</p>`],
    faq: [['Do I need escapes at all?', 'Not if your files are saved as UTF-8, which is the default today. Escapes help when a system only accepts ASCII or a character is invisible.'], ['What is a surrogate pair?', 'UTF-16 stores characters above U+FFFF as two 16-bit units. \\uD83D\\uDE80 is 🚀.'], ['Is my text uploaded?', 'No.']],
  },
  {
    slug: 'whitespace', cat: 'text', name: 'Whitespace visualizer', blurb: 'Reveal tabs, NBSPs and invisible characters.',
    kw: 'whitespace visualizer show invisible characters tabs spaces non-breaking space zero width space trailing whitespace remove hidden characters clean text',
    title: 'Whitespace Visualizer: Show Tabs, NBSP and Invisible Characters', desc: 'See every space, tab, line break, non-breaking space, zero-width space and BOM in your text, and clean them up in one click. Free, in your browser.',
    h1: 'Whitespace visualizer', lede: 'Find the invisible character breaking your code, CSV or YAML. Spaces show as ·, tabs as →, and anything unusual in red.',
    aliases: ['/show-whitespace', '/invisible-characters', '/remove-invisible-characters'], js: 'unicode', tool: 'whitespace',
    ui: `<div class="field"><label for="in">Text</label><textarea id="in" class="big short" spellcheck="false"></textarea></div>
<p class="dv-st" id="st" aria-live="polite"></p>
<div class="field" style="margin-top:12px"><label>What's in it</label><pre class="dv-out" id="view" style="min-height:120px"></pre></div>
<div class="dv-cards" id="counts"></div>
<div class="dv-bar" style="margin-top:14px"><label class="check"><input type="checkbox" data-opt="trailing" checked> Trim line ends</label><label class="check"><input type="checkbox" data-opt="tabs"> Tabs to 2 spaces</label><label class="check"><input type="checkbox" data-opt="multi"> Collapse double spaces</label><label class="check"><input type="checkbox" data-opt="blank"> Max one blank line</label></div>
<div class="btn-row"><button class="btn" type="button" id="clean">Clean up</button><button class="btn btn-quiet" type="button" id="copy">Copy text</button></div>`,
    guide: ['Common culprits', `<p><b>Non-breaking spaces</b> (⍽) sneak in from Word, web pages and chat apps and make string comparisons fail. <b>Zero-width spaces</b> are invisible and break identifiers and URLs. A <b>byte order mark</b> at the start of a file can break CSV headers and shell scripts. <b>Tabs mixed with spaces</b> break YAML and Python.</p>
<h3>What Clean up does</h3>
<p>It removes zero-width characters, BOMs and direction marks, turns unusual spaces into normal ones, converts Windows line endings to \\n, and then applies the options you ticked.</p>`],
    faq: [['Why does my CSV\'s first column name not match?', 'Often a BOM at the very start of the file. It shows here as ⟨BOM⟩.'], ['Is my text uploaded?', 'No.'], ['Can I see the code point of a character?', 'Hover a marker, or use the <a href="/unicode-inspector">Unicode inspector</a>.']],
  },
  {
    slug: 'regex-escape', cat: 'text', name: 'Regex escape', blurb: 'Escape text to match it literally.',
    kw: 'regex escape special characters escape string for regular expression literal match quote regex unescape',
    title: 'Regex Escape: Match Text Literally', desc: 'Escape the special characters in any text so a regular expression matches it exactly, as a raw pattern, a /js/ literal or a quoted string. Or unescape it.',
    h1: 'Regex escape', lede: 'Paste text with dots, brackets or dollar signs and get a pattern that matches it exactly.',
    aliases: ['/escape-regex', '/regex-quote'], js: 'regex-tools', tool: 'escape',
    related: [['/regex', 'Regex tester']],
    io: { modes: [['raw', 'Pattern'], ['js', '/JS literal/'], ['string', 'Quoted string'], ['unescape', 'Unescape']], inLabel: 'Text', outLabel: 'Escaped', ph: 'price: $9.99 (USD)' },
    guide: ['Which characters are special', `<p>In regex, <code>. * + ? ^ $ ( ) [ ] { } | \\</code> have meanings, so to match them literally they need a backslash. A hyphen is escaped too, so the result is safe inside a character class.</p>
<h3>Quoted string</h3>
<p>When you build a regex from a string, as in <code>new RegExp("…")</code>, backslashes have to be doubled. The quoted string mode does that for you.</p>`],
    faq: [['Is this like Python re.escape?', 'Yes, it does the same job, and the result works in JavaScript, Python, PHP, Java and .NET.'], ['Does it handle new lines?', 'Each line is escaped separately in the literal and string modes.'], ['Is my text uploaded?', 'No.']],
  },
  {
    slug: 'regex-extract', cat: 'text', name: 'Regex extract and split', blurb: 'Pull every match or group into a list.',
    kw: 'regex extract matches extractor capture groups list regex split text by regex find all matches extract emails urls numbers from text',
    title: 'Regex Extractor: Get Every Match or Split by Regex', desc: 'Pull every regex match, capture group or named group out of text into a clean list, or split text on a pattern. Remove duplicates, sort and download.',
    h1: 'Regex extract and split', lede: 'Find all matches in a block of text and get them as a list, one per line. Or split the text wherever the pattern matches.',
    aliases: ['/regex-extractor', '/regex-split', '/regex-splitter', '/regex-match-extractor'], js: 'regex-tools', tool: 'extract',
    related: [['/regex', 'Regex tester'], ['/extract-links', 'Extract links']],
    ui: `<div class="dv-row"><input type="text" id="re" class="mono" value="[\\w.+-]+@[\\w-]+(?:\\.[\\w-]+)+" aria-label="Pattern" spellcheck="false" autocomplete="off"><input type="text" id="fl" class="mono" value="g" aria-label="Flags" style="width:70px;flex:0 0 auto" spellcheck="false"></div>
<div class="dv-row" style="margin:10px 0">${[['Emails', '[\\w.+-]+@[\\w-]+(?:\\.[\\w-]+)+', 'g'], ['URLs', 'https?://[^\\s<>"\')]+', 'g'], ['Numbers', '-?\\d+(?:\\.\\d+)?', 'g'], ['Dates', '\\d{4}-\\d{2}-\\d{2}', 'g'], ['Order IDs', '#(\\d+)', 'g'], ['Hashtags', '#[\\p{L}\\d_]+', 'gu']].map(([l, p, f]) => `<button class="btn btn-quiet" type="button" data-ex="${p.replace(/"/g, '&quot;')}" data-fl="${f}">${l}</button>`).join('')}</div>
<div class="dv-bar"><div class="segmented" role="radiogroup" aria-label="Mode"><label><input type="radio" name="mode" value="match" checked><span>Matches</span></label><label><input type="radio" name="mode" value="groups"><span>Groups</span></label><label><input type="radio" name="mode" value="named"><span>Named groups</span></label><label><input type="radio" name="mode" value="split"><span>Split</span></label></div>
<div class="field"><label for="o-sep">Group separator</label><select id="o-sep" data-opt="sep"><option value="bar"> | </option><option value="tab">Tab</option><option value="comma">Comma</option></select></div>
<label class="check"><input type="checkbox" data-opt="unique"> Unique</label><label class="check"><input type="checkbox" data-opt="sort"> Sort</label><label class="check"><input type="checkbox" data-opt="trim" checked> Trim</label><label class="check"><input type="checkbox" data-opt="empty" checked> Drop empty</label></div>
<div class="dv-io"><div class="field"><label for="in">Text</label><textarea id="in" spellcheck="false"></textarea></div><div class="field"><label for="out">Result</label><textarea id="out" readonly spellcheck="false"></textarea></div></div>
<p class="dv-st" id="st" aria-live="polite"></p>
<div class="btn-row"><button class="btn" type="button" id="copy">Copy</button><button class="btn btn-quiet" type="button" id="dl">Download</button><label class="btn btn-quiet">Open file<input type="file" id="file" hidden></label></div>`,
    guide: ['Matches, groups and split', `<p><b>Matches</b> lists the whole text of each match. <b>Groups</b> lists only what the parentheses captured, joined by the separator when there are several, which is handy for turning text into columns. <b>Named groups</b> gives JSON objects from patterns like <code>(?&lt;year&gt;\\d{4})</code>. <b>Split</b> cuts the text wherever the pattern matches.</p>
<h3>Big files</h3>
<p>Open a log or export file; everything runs locally, and up to 100,000 matches are listed.</p>`],
    faq: [['Which regex flavor is this?', 'JavaScript. Use the u flag for \\p{…} Unicode classes.'], ['Can I export to a spreadsheet?', 'Use Groups with Tab as the separator and paste into a spreadsheet: each group lands in its own column.'], ['Is my text uploaded?', 'No.']],
  },
];
