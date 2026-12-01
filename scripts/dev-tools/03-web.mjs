const REQ = '/assets/dev/req-code.js?v=1';
const LANGS = [['fetch', 'fetch'], ['axios', 'Axios'], ['python', 'Python'], ['go', 'Go'], ['php', 'PHP'], ['httpie', 'HTTPie'], ['powershell', 'PowerShell']];
const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'].map((m) => `<option>${m}</option>`).join('');
export default [
  {
    slug: 'http-client', cat: 'web', name: 'HTTP client', blurb: 'Send API requests from your browser.',
    kw: 'http client online api tester rest client send request get post put delete postman alternative test api endpoint headers body',
    title: 'Online HTTP Client: Test API Requests in Your Browser', desc: 'Send GET, POST, PUT, PATCH and DELETE requests with custom headers and a body, and see the status, timing, headers and response. Runs in your browser.',
    h1: 'HTTP client', lede: 'Try an API without installing anything. Requests go straight from your browser to the address you enter, never through Wezzet.',
    aliases: ['/api-tester', '/rest-client', '/http-request'], pre: [REQ],
    ui: `<form id="form">
<div class="dv-row"><select id="m" aria-label="Method" style="flex:0 0 auto">${METHODS}</select><input type="text" id="url" class="mono" value="https://httpbin.org/anything?hello=world" placeholder="https://api.example.com/items" aria-label="URL" spellcheck="false" autocomplete="off"><button class="btn" type="submit" id="send">Send</button></div>
<div class="dv-split" style="margin-top:14px"><div class="field"><label for="h">Headers, one per line</label><textarea id="h" class="big short mono" spellcheck="false" placeholder="Authorization: Bearer …">Accept: application/json</textarea></div>
<div class="field" id="bwrap"><label for="b">Body</label><textarea id="b" class="big short mono" spellcheck="false" placeholder='{"name": "Ada"}'></textarea></div></div>
<div class="dv-bar" style="margin-top:10px"><label class="check"><input type="checkbox" id="cred"> Send cookies for that site</label><button class="btn btn-quiet" type="button" id="ascurl">Copy as cURL</button><button class="btn btn-quiet" type="button" id="asfetch">Copy as fetch</button></div>
</form>
<p class="dv-st" id="st" aria-live="polite"></p>
<div id="res" hidden style="margin-top:14px"><div class="dv-row" style="margin-bottom:10px"><span id="status" class="dv-tag"></span><span id="meta" class="soft" style="font-size:.9rem"></span><button class="btn btn-quiet" type="button" id="copybody" style="margin-left:auto">Copy body</button></div>
<pre class="dv-out" id="rbody"></pre>
<details style="margin-top:12px"><summary style="cursor:pointer;font-weight:600">Response headers</summary><div class="dv-tablewrap" style="margin-top:8px"><table class="dv-table"><tbody id="rheaders"></tbody></table></div></details></div>
<div id="histwrap" hidden style="margin-top:18px"><div class="dv-row" style="justify-content:space-between"><b>Recent requests</b><button class="btn btn-quiet" type="button" id="clearhist">Clear</button></div><ul class="dv-list" id="hist" style="margin-top:8px"></ul></div>`,
    steps: [['Enter the URL', 'Pick a method and add headers or a body.'], ['Send', 'The request goes from your browser.'], ['Read the response', 'Status, time, size, headers and body.']],
    guide: ['What a browser HTTP client can and can\'t do', `<p>Because the request is made by your browser, it follows the browser's security rules. The server must allow cross-site requests (CORS) for you to read the response. Public APIs built for web apps usually do; many private or server-to-server APIs don't.</p>
<h3>When a request is blocked</h3>
<p>A blocked request doesn't mean the server is down. Copy it as cURL and run it in a terminal, or check the address with the <a href="/status">URL status checker</a>, which looks from our server instead.</p>
<h3>Headers you can't set</h3>
<p>Browsers control some headers themselves, like Host, Cookie, Origin and Content-Length, and ignore attempts to change them. Only headers the server exposes appear in the response headers list.</p>`],
    faq: [['Is my API key sent to Wezzet?', 'No. The request goes directly from your browser to the URL you typed. Your recent requests are saved only in this browser, and you can clear them.'], ['Why do I see "blocked" when the API works in Postman?', 'Postman and cURL don\'t enforce CORS; browsers do. The server must send Access-Control-Allow-Origin for a web page to read its response.'], ['Can I call localhost?', 'Yes, if your local server allows it with CORS. Chrome may ask for permission to reach local network addresses.']],
  },
  {
    slug: 'curl-converter', cat: 'web', name: 'cURL converter', blurb: 'cURL to fetch, Axios, Python, Go, PHP.',
    kw: 'curl converter curl to python requests curl to fetch javascript curl to axios curl to go curl to php curl to httpie powershell convert curl command code',
    title: 'cURL Converter: cURL to Python, fetch, Axios, Go and PHP', desc: 'Paste a cURL command and get the same request as JavaScript fetch, Axios, Python requests, Go, PHP, HTTPie or PowerShell code. Free, in your browser.',
    h1: 'cURL converter', lede: 'Paste a cURL command, for example from your browser\'s "Copy as cURL", and get working code in the language you need.',
    aliases: ['/curl-to-python', '/curl-to-fetch', '/curl-to-js', '/curl-to-go', '/curl-to-php', '/curl-to-axios'], pre: [REQ],
    io: { modes: LANGS, inLabel: 'cURL command', outLabel: 'Code', ph: "curl https://api.example.com -H 'Accept: application/json'", file: false },
    steps: [['Copy a request as cURL', 'In browser dev tools: Network, right-click a request, Copy as cURL.'], ['Paste it here', 'Multi-line commands with \\ are fine.'], ['Pick a language', 'Copy the code.']],
    guide: ['What it understands', `<p>The converter reads the method (<code>-X</code>), headers (<code>-H</code>), body (<code>-d</code>, <code>--data-raw</code>, <code>--data-binary</code>, <code>--data-urlencode</code>, <code>--json</code>), forms (<code>-F</code>), basic auth (<code>-u</code>), cookies (<code>-b</code>), user agent (<code>-A</code>) and flags like <code>-L</code>, <code>-k</code>, <code>-G</code> and <code>-I</code>. Quoting works the way a Unix shell does it, including <code>$'...'</code>.</p>
<h3>JSON bodies</h3>
<p>When the body is JSON, the code uses each language's natural form: <code>JSON.stringify</code> for fetch, a plain object for Axios and <code>json=</code> for Python.</p>
<h3>Check secrets</h3>
<p>Commands copied from a browser include your cookies and tokens. Remove them before sharing the code.</p>`],
    faq: [['Does it work with Windows "Copy as cURL (cmd)"?', 'Use "Copy as cURL (bash)" for best results. The cmd version uses ^ escaping that differs from Unix shells.'], ['Is the command sent anywhere?', 'No. It is parsed and converted in your browser, so tokens in it stay on your device.'], ['Which options are ignored?', 'Output and display options like -o, -s, -v and --compressed don\'t change the request, so they are left out.']],
  },
  {
    slug: 'curl-builder', cat: 'web', name: 'cURL command builder', blurb: 'Build requests as cURL, fetch, Axios, HTTPie.',
    kw: 'curl command generator builder make curl command fetch code generator axios code generator httpie command generator python requests generator api request builder',
    title: 'cURL Command Builder and Request Code Generator', desc: 'Fill in a form to build a cURL command, or the same request as JavaScript fetch, Axios, Python requests, Go, PHP, HTTPie or PowerShell. Free.',
    h1: 'cURL command builder', lede: 'Build an API request with a simple form and copy it as cURL, fetch, Axios, HTTPie or Python. Handy for docs and bug reports.',
    aliases: ['/curl-generator', '/fetch-generator', '/axios-generator', '/httpie-generator', '/request-builder'], pre: [REQ],
    ui: `<div class="dv-row"><select id="m" aria-label="Method" style="flex:0 0 auto">${METHODS}</select><input type="text" id="url" class="mono" value="https://api.example.com/v1/users" aria-label="URL" spellcheck="false" autocomplete="off"></div>
<div class="dv-split" style="margin-top:14px">
<div><div class="field"><label>Headers</label><div id="hdrs"></div><button class="btn btn-quiet" type="button" id="add">Add header</button></div>
<div class="field" style="margin-top:12px"><label for="qp">Query parameters, one per line</label><textarea id="qp" class="big short mono" spellcheck="false" placeholder="page=2&#10;sort=name"></textarea></div></div>
<div><div class="dv-grid"><div class="field"><label for="auth">Auth</label><select id="auth"><option value="none">None</option><option value="bearer">Bearer token</option><option value="basic">Basic (user:password)</option><option value="apikey">API key header</option></select></div><div class="field" id="tokwrap" hidden><label for="tok">Credentials</label><input type="text" id="tok" class="mono" autocomplete="off"></div>
<div class="field"><label for="bt">Body</label><select id="bt"><option value="none">None</option><option value="json" selected>JSON</option><option value="form">Form (urlencoded)</option><option value="multipart">Multipart (files)</option><option value="raw">Raw text</option></select></div></div>
<div class="field" id="bodywrap" style="margin-top:10px"><label for="body">Body content</label><textarea id="body" class="big short mono" spellcheck="false">{"name": "Ada", "role": "admin"}</textarea></div>
<div class="dv-bar" style="margin-top:10px"><label class="check"><input type="checkbox" id="follow"> Follow redirects</label><label class="check"><input type="checkbox" id="insecure"> Skip TLS check</label></div></div></div>
<div class="dv-bar" style="margin-top:14px"><div class="segmented" role="radiogroup" aria-label="Output">${[['curl', 'cURL'], ...LANGS].map(([v, l], i) => `<label><input type="radio" name="mode" value="${v}"${i ? '' : ' checked'}><span>${l}</span></label>`).join('')}</div></div>
<textarea id="out" class="big mono" readonly spellcheck="false" aria-label="Generated code" style="min-height:200px"></textarea>
<p class="dv-st" id="st" aria-live="polite"></p>
<div class="btn-row"><button class="btn" type="button" id="copy">Copy</button></div>`,
    guide: ['Tips for good request examples', `<p>Put secrets in variables rather than in the command when you share it, for example <code>-H "Authorization: Bearer $TOKEN"</code>. For multipart uploads, write a field as <code>file=@report.pdf</code> to attach a file.</p>
<h3>Choosing a body type</h3>
<p>JSON sends <code>Content-Type: application/json</code>. Form sends <code>application/x-www-form-urlencoded</code>, like an HTML form. Multipart is for file uploads.</p>`],
    faq: [['Can I turn an existing cURL command into code?', 'Yes, use the <a href="/curl-converter">cURL converter</a>.'], ['Does it send the request?', 'No. To send it from your browser, use the <a href="/http-client">HTTP client</a>.'], ['Is anything uploaded?', 'No. The code is built in your browser.']],
  },
  {
    slug: 'query-string', cat: 'web', name: 'Query string parser and builder', blurb: 'Decode URL parameters or build them.',
    kw: 'query string parser builder url parameters decode encode querystring to json json to query string urlsearchparams get parameters',
    title: 'Query String Parser and Builder', desc: 'Decode every parameter in a URL query string into readable JSON, or build a properly encoded query string from JSON or key=value lines. Free.',
    h1: 'Query string parser and builder', lede: 'See every parameter in a long URL, decoded. Or write parameters as JSON or lines and get a correctly encoded <code>?a=1&amp;b=2</code>.',
    aliases: ['/query-string-parser', '/query-string-builder', '/url-params'], js: 'web-tools', tool: 'query',
    io: { modes: [['parse', 'Parse'], ['build', 'Build']], opts: '<div class="field"><label for="o-base">Base URL (build)</label><input type="text" id="o-base" data-opt="base" placeholder="https://example.com/search" style="width:240px"></div><label class="check"><input type="checkbox" data-opt="pct"> Spaces as %20</label><label class="check"><input type="checkbox" data-opt="brackets"> Arrays as key[]</label>', swap: false, inLabel: 'URL, query or parameters', ph: 'https://example.com/?q=hello%20world&page=2' },
    guide: ['How query strings work', `<p>The query string is the part of a URL after <code>?</code>. It holds <code>key=value</code> pairs joined by <code>&amp;</code>. Characters with a special meaning, like spaces, &amp; and =, are percent-encoded: a space becomes <code>%20</code> or <code>+</code>.</p>
<h3>Repeated keys</h3>
<p>A key can appear more than once, like <code>color=red&amp;color=blue</code>. The parser shows it as an array. Some frameworks (PHP, Rails) expect <code>color[]=red</code> instead; tick "Arrays as key[]" when building for them.</p>`],
    faq: [['Is + a space?', 'In query strings, yes: form encoding writes spaces as +. Tick "Spaces as %20" if the receiving system expects %20.'], ['Can I build nested objects?', 'Yes. {"filter":{"color":"red"}} becomes filter[color]=red, the common bracket style.'], ['Is my URL sent anywhere?', 'No.']],
  },
  {
    slug: 'url-cleaner', cat: 'web', name: 'URL cleaner', blurb: 'Strip UTM, fbclid and other tracking.',
    kw: 'url cleaner remove tracking parameters utm remover strip utm fbclid gclid clean link clear url tracking si youtube share link cleaner',
    title: 'URL Cleaner: Remove UTM and Tracking Parameters', desc: 'Strip utm_ tags, fbclid, gclid, si and other tracking from links before you share them. Also unwraps Google and Facebook redirect links. Free.',
    h1: 'URL cleaner', lede: 'Paste one link or a whole list. Tracking tags like <code>utm_source</code>, <code>fbclid</code>, <code>gclid</code> and YouTube\'s <code>si</code> are removed, and the rest of the link keeps working.',
    aliases: ['/utm-cleaner', '/remove-utm', '/clean-url', '/link-cleaner'], js: 'web-tools', tool: 'clean',
    io: { modes: [['tracking', 'Tracking only'], ['utm', 'UTM only'], ['all', 'All parameters']], opts: '<label class="check"><input type="checkbox" data-opt="unwrap" checked> Unwrap redirect links</label><label class="check"><input type="checkbox" data-opt="amazon" checked> Shorten Amazon links</label><label class="check"><input type="checkbox" data-opt="hash"> Remove #fragment</label>', inLabel: 'Links', outLabel: 'Clean links', ph: 'https://example.com/?utm_source=x&id=1' },
    guide: ['What gets removed', `<p>"Tracking only" removes the parameters that ad and analytics systems add: all <code>utm_</code> tags, click IDs like <code>fbclid</code>, <code>gclid</code>, <code>msclkid</code> and <code>ttclid</code>, mail-tool tags like <code>mc_eid</code> and <code>_hsenc</code>, and share tags on YouTube, Spotify, X, Instagram, TikTok, LinkedIn and Amazon. Parameters the page needs, like a video ID or search term, stay.</p>
<h3>Redirect links</h3>
<p>Links copied from Google results, Facebook, Instagram, Reddit or Outlook often wrap the real address. With "Unwrap" on, you get the real destination.</p>`],
    faq: [['Will the cleaned link still work?', 'Almost always. Only tracking parameters are removed. If a site uses a tag for something real, choose "UTM only".'], ['Can I clean many links at once?', 'Yes. Paste any text: every link in it is cleaned and the rest of the text is left alone.'], ['Are my links sent anywhere?', 'No. Cleaning happens in your browser.']],
  },
  {
    slug: 'utm-builder', cat: 'web', name: 'UTM link builder', blurb: 'Campaign URLs with utm_ tags.',
    kw: 'utm builder campaign url builder utm generator google analytics campaign link utm_source utm_medium utm_campaign tracking link',
    title: 'UTM Builder: Campaign URL Generator', desc: 'Build campaign links with utm_source, utm_medium, utm_campaign, utm_term and utm_content for Google Analytics and other tools. Free, no sign-up.',
    h1: 'UTM link builder', lede: 'Tag your links so analytics can tell which newsletter, post or ad brought each visitor.',
    aliases: ['/utm-generator', '/campaign-url-builder', '/utm'],
    ui: `<div class="field"><label for="url">Page address</label><input type="text" id="url" class="mono" value="https://wezzet.com/" style="width:100%" spellcheck="false"></div>
<div class="dv-row" style="margin:12px 0"><span class="soft" style="font-size:.85rem;font-weight:600">Quick fill:</span>${[['newsletter', 'Newsletter'], ['x', 'X'], ['instagram', 'Instagram'], ['facebook', 'Facebook'], ['linkedin', 'LinkedIn'], ['tiktok', 'TikTok'], ['google', 'Google Ads'], ['qr', 'QR / print']].map(([k, l]) => `<button class="btn btn-quiet" type="button" data-preset="${k}">${l}</button>`).join('')}</div>
<div class="dv-grid">${[['utm_source', 'Source', 'newsletter, google, x'], ['utm_medium', 'Medium', 'email, social, cpc'], ['utm_campaign', 'Campaign', 'spring_sale'], ['utm_term', 'Term (optional)', 'paid keyword'], ['utm_content', 'Content (optional)', 'header_button'], ['utm_id', 'Campaign ID (optional)', 'abc123']].map(([id, l, ph]) => `<div class="field"><label for="${id}">${l}</label><input type="text" id="${id}" placeholder="${ph}" autocomplete="off"></div>`).join('')}</div>
<div class="dv-bar" style="margin-top:12px"><label class="check"><input type="checkbox" id="lower" checked> Lowercase</label><div class="field"><label for="spaces">Spaces become</label><select id="spaces"><option value="_">_</option><option value="-">-</option><option value="keep">Keep (%20)</option></select></div></div>
<div class="field" style="margin-top:12px"><label for="out">Campaign link</label><textarea id="out" class="big short mono" readonly></textarea></div>
<p class="dv-st" id="st" aria-live="polite"></p>
<div class="btn-row"><button class="btn" type="button" id="copy">Copy link</button><a class="btn btn-quiet" href="/qr">Make a QR code</a></div>`,
    guide: ['The five UTM tags', `<p><b>utm_source</b> is where the visitor came from (newsletter, google, x). <b>utm_medium</b> is the kind of channel (email, social, cpc). <b>utm_campaign</b> names the campaign. <b>utm_term</b> is for paid search keywords and <b>utm_content</b> tells apart links in the same message, like a header button and a footer link.</p>
<h3>Keep names consistent</h3>
<p>Analytics treats "Email" and "email" as different sources, so pick a naming style and stick to it. Lowercase with underscores is the safest.</p>`],
    faq: [['Do UTM tags affect SEO?', 'No, as long as you use them on links you share elsewhere, not on links between your own pages.'], ['Which tags are required?', 'Google Analytics needs source, medium and campaign to group visits properly. The others are optional.'], ['Can I strip UTM tags from a link?', 'Yes, with the <a href="/url-cleaner">URL cleaner</a>.']],
  },
  {
    slug: 'github-url-parser', cat: 'git', name: 'GitHub URL parser', blurb: 'Owner, repo, branch, raw and clone links.',
    kw: 'github url parser raw github link convert github to raw clone url ssh https download zip jsdelivr cdn github api url',
    title: 'GitHub URL Parser: Raw, Clone, ZIP and CDN Links', desc: 'Paste any GitHub link to get the owner, repo, branch and path, plus raw file, clone (HTTPS and SSH), ZIP download, API and jsDelivr CDN links. Free.',
    h1: 'GitHub URL parser', lede: 'Paste a GitHub file, folder or repo link and get every other link you might need: raw, clone, ZIP, API and CDN.',
    aliases: ['/github-raw', '/github-to-raw', '/github-url'],
    ui: `<div class="field"><label for="in">GitHub link</label><input type="text" id="in" class="mono" style="width:100%" spellcheck="false" autocomplete="off" placeholder="https://github.com/owner/repo/blob/main/README.md"></div>
<p class="dv-st" id="st" aria-live="polite"></p>
<div class="dv-cards" id="cards"></div>
<ul class="dv-list" id="links" style="margin-top:14px"></ul>`,
    guide: ['Links it understands', `<p>Repository pages, file (blob) and folder (tree) links, raw.githubusercontent.com links, SSH and HTTPS clone URLs, jsDelivr <code>/gh/</code> links, API links, and shorthand like <code>owner/repo</code>. Line ranges like <code>#L10-L20</code> are shown too.</p>
<h3>Branches with slashes</h3>
<p>A branch named like <code>feature/login</code> can't be told apart from a folder in a GitHub URL. The parser takes the first part as the branch; adjust the path if needed.</p>`],
    faq: [['What is the raw link for?', 'It serves the file\'s plain contents, which you can download with curl or wget or load in a script.'], ['Does it contact GitHub?', 'No. Links are worked out from the text you paste.'], ['Does it work for private repos?', 'It builds the links, but opening them needs your GitHub sign-in or a token.']],
  },
];
