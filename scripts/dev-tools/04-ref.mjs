const search = (ph) => `<input type="text" id="q" class="dv-search" placeholder="${ph}" autocomplete="off" aria-label="Search">
<p class="dv-st" id="st" aria-live="polite" style="margin:0 0 8px"></p>
<div id="tbl"></div>`;
export default [
  {
    slug: 'http-status-codes', js: 'http-status', cat: 'ref', name: 'HTTP status codes', blurb: 'Every status code and what it means.',
    kw: 'http status codes list 404 500 301 302 401 403 429 502 503 response codes meaning reference cloudflare 52x',
    title: 'HTTP Status Codes: Full List with Meanings', desc: 'Every HTTP status code from 100 to 511, plus common Cloudflare and Nginx codes, with a plain-English meaning for each. Searchable.',
    h1: 'HTTP status codes', lede: 'What each response code means, in plain words. Search by number or by name.',
    aliases: ['/http-status', '/status-codes', '/http-codes'],
    ui: search('Search, e.g. 404, redirect, rate limit'),
    guide: ['The five classes', `<p><b>1xx</b> codes are informational, <b>2xx</b> mean success, <b>3xx</b> are redirects, <b>4xx</b> mean the request was wrong (the client's side) and <b>5xx</b> mean the server failed.</p>
<h3>Codes people mix up</h3>
<p><b>401 vs 403:</b> 401 means "who are you?" (sign in), 403 means "I know who you are, and no". <b>301 vs 308</b> and <b>302 vs 307:</b> the newer 307 and 308 keep the method, so a POST stays a POST. <b>502 vs 504:</b> a proxy got a bad answer versus no answer in time.</p>
<h3>Check a live URL</h3>
<p>To see what a real address returns, including each redirect, use the <a href="/status">URL status checker</a>.</p>`],
    faq: [['Which code should an API return for validation errors?', '400 for malformed requests and 422 when the request is well-formed but the data fails validation. Many APIs simply use 400 for both.'], ['Is 404 bad for SEO?', 'No, for pages that really don\'t exist. Use 301 when a page moved, and 410 when it is gone for good.'], ['What are 520 to 526?', 'Cloudflare-specific errors between Cloudflare and the website\'s own server.']],
  },
  {
    slug: 'http-headers', cat: 'ref', name: 'HTTP headers reference', blurb: 'What common headers do, with examples.',
    kw: 'http headers list reference request response headers cors cache-control content-type authorization security headers meaning',
    title: 'HTTP Headers Reference: Request and Response Headers', desc: 'What common HTTP request and response headers do, including caching, CORS, security and authentication headers, each with an example. Searchable.',
    h1: 'HTTP headers reference', lede: 'Caching, CORS, cookies, security and auth headers, each with a one-line explanation and an example you can copy.',
    aliases: ['/http-header', '/headers-reference'],
    ui: search('Search, e.g. cors, cache, cookie'),
    guide: ['Headers worth setting on every site', `<p>For security, most sites should send <code>Strict-Transport-Security</code>, <code>X-Content-Type-Options: nosniff</code>, a <code>Content-Security-Policy</code> and a <code>Referrer-Policy</code>. For speed, set <code>Cache-Control</code> on static files with a long max-age and a version in the file name.</p>
<h3>CORS in short</h3>
<p>A page on one site can only read a response from another site if that response includes <code>Access-Control-Allow-Origin</code>. For requests with custom headers or methods like PUT, the browser first sends an OPTIONS "preflight" request.</p>
<h3>See a site's headers</h3>
<p>The <a href="/status">URL status checker</a> shows the headers any address returns.</p>`],
    faq: [['Are header names case-sensitive?', 'No. Content-Type and content-type are the same. HTTP/2 and HTTP/3 send them in lowercase.'], ['What does Vary do?', 'It tells caches that the response depends on certain request headers, so they keep separate copies, for example one per Accept-Encoding.'], ['Why can\'t my script read a header?', 'Browsers only expose a few response headers to cross-origin scripts unless the server lists them in Access-Control-Expose-Headers.']],
  },
  {
    slug: 'mime-types', cat: 'ref', name: 'MIME type lookup', blurb: 'Content types for file extensions.',
    kw: 'mime type lookup content type for extension file type list media types application/json image/png mime list',
    title: 'MIME Type Lookup: Content Types by File Extension', desc: 'Look up the MIME type (Content-Type) for a file extension, or find the extensions for a type. Covers web, image, audio, video, font, document and archive formats.',
    h1: 'MIME type lookup', lede: 'Find the right <code>Content-Type</code> for a file, or the extension for a type. You can also check what your browser reports for a file.',
    aliases: ['/mime-type', '/content-type', '/mime-lookup'],
    ui: `<div class="dv-row" style="margin-bottom:12px"><label class="btn btn-quiet">Check a file<input type="file" id="file" hidden></label><span id="fres" class="soft" style="font-size:.9rem"></span></div>` + search('Search, e.g. webp, json, video'),
    guide: ['Why the MIME type matters', `<p>Browsers and APIs decide how to handle a file by its <code>Content-Type</code>, not its name. A wrong type can make a script refuse to run, a video refuse to play, or a download open as text.</p>
<h3>Text types and charset</h3>
<p>For text formats, add the character set: <code>text/html; charset=utf-8</code>. JavaScript should be served as <code>text/javascript</code>.</p>
<h3>When in doubt</h3>
<p><code>application/octet-stream</code> means "just bytes" and makes browsers download the file.</p>`],
    faq: [['Is it image/jpg or image/jpeg?', 'image/jpeg. image/jpg is not a registered type, although many browsers accept it.'], ['Does checking a file upload it?', 'No. The browser reads the type locally.'], ['What is the type for JSON?', 'application/json. For newline-delimited JSON, application/x-ndjson is common.']],
  },
  {
    slug: 'git-commands', cat: 'git', name: 'Git commands cheat sheet', blurb: 'Everyday git commands and how to undo things.',
    kw: 'git commands cheat sheet git reference undo commit reset revert stash rebase branch git help how to undo',
    title: 'Git Commands Cheat Sheet, with Undo Recipes', desc: 'Everyday git commands grouped by task: start, commit, branch, sync, stash, inspect, and how to undo almost anything. Searchable, click to copy.',
    h1: 'Git commands cheat sheet', lede: 'The commands you actually use, grouped by task, plus how to undo a commit, a merge or a bad reset.',
    aliases: ['/git-cheat-sheet', '/git'],
    ui: search('Search, e.g. undo, branch, stash'),
    guide: ['Undoing things safely', `<p>On a branch only you use, <code>git reset</code> rewrites history and is fine. On a shared branch, use <code>git revert</code>, which adds a new commit instead of removing one, so nobody else's history breaks.</p>
<h3>Nothing is really lost</h3>
<p>Committed work stays reachable for weeks through <code>git reflog</code>, even after a hard reset or a deleted branch. Uncommitted changes are the exception, so commit or stash before risky commands.</p>`],
    faq: [['What is the difference between merge and rebase?', 'Merge joins two histories with a merge commit. Rebase replays your commits on top of the other branch for a straight line. Don\'t rebase commits others already pulled.'], ['switch or checkout?', 'git switch and git restore are the newer, clearer commands. git checkout still does both jobs.'], ['How do I undo git add?', 'git restore --staged <file>.']],
  },
  {
    slug: 'ascii-table', cat: 'ref', name: 'ASCII table', blurb: 'All 128 characters in dec, hex, octal, binary.',
    kw: 'ascii table chart codes decimal hex octal binary control characters ascii code list character codes',
    title: 'ASCII Table: Decimal, Hex, Octal and Binary Codes', desc: 'All 128 ASCII characters with decimal, hex, octal and binary codes, control character names, escape sequences and HTML entities. Optional Latin-1.',
    h1: 'ASCII table', lede: 'Every ASCII code in decimal, hex, octal and binary, with control character names and escapes. Click any value to copy it.',
    aliases: ['/ascii-chart', '/ascii-codes'],
    ui: `<label class="check" style="margin-bottom:10px"><input type="checkbox" id="ext"> Include 128 to 255 (Latin-1)</label>` + search('Search, e.g. 65, tab, 0x1B, @'),
    related: [['/ascii-converter', 'ASCII and hex converter']],
    guide: ['About ASCII', `<p>ASCII (1963) gives a number from 0 to 127 to each English letter, digit, punctuation mark and 33 control codes. Codes 0 to 31 and 127 are controls such as tab (9), line feed (10) and carriage return (13).</p>
<h3>ASCII and UTF-8</h3>
<p>UTF-8 is built on ASCII: the first 128 code points are the same and take one byte each, which is why ASCII text is also valid UTF-8. Codes 128 to 255 depend on the encoding; the extended table here shows Latin-1 (ISO-8859-1).</p>`],
    faq: [['Why do Windows files end lines with CR LF?', 'From typewriters: carriage return (13) moved to the line start and line feed (10) moved down. Unix uses LF alone.'], ['What is the difference between A and a?', '32, or one bit (0x20). That is why flipping bit 5 changes case.'], ['Is there an extended ASCII?', 'Not one standard. Many 8-bit encodings extend it differently; Latin-1 and Windows-1252 are the most common.']],
  },
  {
    slug: 'regex-patterns', cat: 'text', name: 'Regex patterns library', blurb: 'Ready-made regex for emails, URLs, dates.',
    kw: 'regex patterns library common regular expressions email regex url regex date regex phone regex ip regex password regex examples cheat sheet',
    title: 'Common Regex Patterns: Email, URL, Date, IP and More', desc: 'A library of ready-to-use regular expressions for emails, URLs, dates, times, IP addresses, UUIDs, colors, phone numbers and more. Copy or try each one.',
    h1: 'Regex patterns library', lede: 'Copy a tested pattern instead of writing one from scratch. Each has an example, and "Try it" opens it in the regex tester.',
    aliases: ['/regex-library', '/common-regex'],
    related: [['/regex', 'Regex tester']],
    ui: search('Search, e.g. email, date, ip'),
    guide: ['Using these patterns', `<p>Most patterns are anchored with <code>^</code> and <code>$</code>, so they check a whole value, like a form field. To find matches inside longer text, remove the anchors and add the g flag.</p>
<h3>Don't over-validate</h3>
<p>Regex checks the shape of a value, not whether it is real. An email can look right and not exist, and a date pattern can't know February has 28 days. Use the regex as a first filter, then check properly.</p>`],
    faq: [['Which flavor are these?', 'JavaScript. Most also work in Python, PHP, Java and .NET; patterns using \\p{…} need Unicode mode.'], ['Can I use these in HTML forms?', 'Yes, in the pattern attribute, without the surrounding slashes. The browser adds the anchors for you.'], ['Where do I test my own?', 'In the <a href="/regex">regex tester</a>.']],
  },
];
