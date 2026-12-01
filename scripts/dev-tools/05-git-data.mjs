export default [
  {
    slug: 'gitignore-generator', js: 'gitignore', cat: 'git', name: '.gitignore generator', blurb: 'Combine templates for your stack.',
    kw: 'gitignore generator create gitignore file template node python go rust java unity macos windows vscode jetbrains',
    title: '.gitignore Generator: Templates for Any Stack', desc: 'Make a .gitignore by ticking your languages, frameworks, editors and operating systems. Rules are merged without duplicates. Free, download in one click.',
    h1: '.gitignore generator', lede: 'Tick what your project uses and get one clean .gitignore, with no duplicate rules.',
    aliases: ['/gitignore', '/gitignore-maker'],
    ui: `<input type="text" id="q" class="dv-search" placeholder="Filter, e.g. python, unity" autocomplete="off" aria-label="Filter templates">
<div id="picks"></div>
<div class="field" style="margin-top:14px"><label for="extra">Your own rules (optional)</label><textarea id="extra" class="big short mono" spellcheck="false" placeholder="uploads/&#10;*.sqlite"></textarea></div>
<div class="field" style="margin-top:12px"><label for="out">.gitignore</label><textarea id="out" class="big mono" readonly spellcheck="false"></textarea></div>
<p class="dv-st" id="st" aria-live="polite"></p>
<div class="btn-row"><button class="btn" type="button" id="dl">Download .gitignore</button><button class="btn btn-quiet" type="button" id="copy">Copy</button><button class="btn btn-quiet" type="button" id="none">Clear all</button></div>`,
    guide: ['How .gitignore rules work', `<p>Each line is a pattern. <code>*.log</code> ignores all log files, <code>build/</code> ignores a folder anywhere, and a leading slash, as in <code>/build</code>, only matches at the repository root. A <code>!</code> re-includes something an earlier rule ignored.</p>
<h3>Already committed files</h3>
<p>.gitignore only affects untracked files. If a file is already in the repository, run <code>git rm --cached &lt;file&gt;</code> to stop tracking it.</p>
<h3>Never commit secrets</h3>
<p>Keep .env files and keys out of git from the first commit. Once a secret is pushed, rotate it.</p>`],
    faq: [['Should editor and OS files go in the project .gitignore?', 'Many teams do it for convenience. You can also put them in a global ignore file: git config --global core.excludesFile ~/.gitignore_global.'], ['Why is my file still tracked?', 'It was committed before the rule existed. Remove it from the index with git rm --cached.'], ['Is anything uploaded?', 'No. The file is built in your browser.']],
  },
  {
    slug: 'commit-message', cat: 'git', name: 'Commit message builder', blurb: 'Well-formed Conventional Commits.',
    kw: 'conventional commit message builder generator commit message format feat fix chore breaking change git commit template',
    title: 'Conventional Commit Message Builder', desc: 'Build well-formed Conventional Commit messages: type, scope, description, body, breaking changes and issue references, with length checks and a ready git command.',
    h1: 'Commit message builder', lede: 'Write commit messages in the Conventional Commits format, like <code>feat(auth): add passkey sign-in</code>, with checks as you type.',
    aliases: ['/conventional-commit', '/commit-message-generator'], js: 'git-helpers', tool: 'commit',
    ui: `<div class="dv-grid"><div class="field"><label for="type">Type</label><select id="type">${[['feat', 'feat: a new feature'], ['fix', 'fix: a bug fix'], ['docs', 'docs: documentation only'], ['style', 'style: formatting, no code change'], ['refactor', 'refactor: neither fix nor feature'], ['perf', 'perf: faster or lighter'], ['test', 'test: adding or fixing tests'], ['build', 'build: build system or dependencies'], ['ci', 'ci: CI configuration'], ['chore', 'chore: other maintenance'], ['revert', 'revert: undo a commit']].map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></div>
<div class="field"><label for="scope">Scope (optional)</label><input type="text" id="scope" placeholder="api, auth, ui" autocomplete="off"></div></div>
<div class="field" style="margin-top:12px"><label for="desc">Description</label><input type="text" id="desc" value="add passkey sign-in" style="width:100%" autocomplete="off"></div>
<div class="field" style="margin-top:12px"><label for="body">Body (optional): what and why</label><textarea id="body" class="big short wrap" placeholder="Explain the reason for the change and anything reviewers should know."></textarea></div>
<div class="dv-bar" style="margin-top:12px"><label class="check"><input type="checkbox" id="breaking"> Breaking change</label><label class="check"><input type="checkbox" id="lowerfirst" checked> Lowercase first letter</label></div>
<div class="field" id="bnotewrap" hidden><label for="bnote">What breaks</label><input type="text" id="bnote" placeholder="Sessions created before 2.0 must sign in again" style="width:100%"></div>
<div class="dv-grid" style="margin-top:12px"><div class="field"><label for="reftype">Issue footer</label><select id="reftype"><option>Closes</option><option>Fixes</option><option>Refs</option></select></div><div class="field"><label for="refs">Issue numbers</label><input type="text" id="refs" placeholder="123, 456"></div></div>
<div class="field" style="margin-top:12px"><label for="coauth">Co-authors (optional, one per line)</label><textarea id="coauth" class="big short wrap" placeholder="Name &lt;email@example.com&gt;" style="min-height:60px"></textarea></div>
<div class="field" style="margin-top:14px"><label for="out">Commit message</label><textarea id="out" class="big mono" readonly style="min-height:150px"></textarea></div>
<p class="dv-st" id="st" aria-live="polite"></p>
<pre class="dv-out" id="cmd"></pre>
<div class="btn-row"><button class="btn" type="button" id="copy">Copy message</button><button class="btn btn-quiet" type="button" id="copycmd">Copy git command</button></div>`,
    guide: ['The Conventional Commits format', `<p>The first line is <code>type(scope): description</code>. The type says what kind of change it is, the optional scope says where, and the description says what, in the imperative ("add", not "added"). Add <code>!</code> after the type or scope for a breaking change.</p>
<h3>Why teams use it</h3>
<p>A predictable format makes history easy to scan, and tools can generate changelogs and pick the next <a href="/semver">version number</a> automatically: fix means a patch release, feat a minor release, and a breaking change a major one.</p>`],
    faq: [['How long should the first line be?', 'Under 72 characters, ideally around 50, so it isn\'t cut off in git log and on GitHub.'], ['Is the scope required?', 'No. Use it when the project has clear areas, like api or ui.'], ['Does it run git for me?', 'No. Copy the message or the ready git commit command.']],
  },
  {
    slug: 'branch-name', cat: 'git', name: 'Git branch name generator', blurb: 'Clean branch names from a ticket.',
    kw: 'git branch name generator branch naming convention feature branch jira ticket slug bugfix hotfix branch',
    title: 'Git Branch Name Generator', desc: 'Turn a ticket number and a short description into a clean, valid git branch name like feature/PROJ-123-add-login. Choose prefix, separator and length.',
    h1: 'Git branch name generator', lede: 'Paste a ticket and a title, get a tidy branch name like <code>feature/proj-123-add-dark-mode</code> and the command to create it.',
    aliases: ['/git-branch-name', '/branch-name-generator'], js: 'git-helpers', tool: 'branch',
    ui: `<div class="dv-grid"><div class="field"><label for="type">Type</label><select id="type"><option>feature</option><option>fix</option><option>bugfix</option><option>hotfix</option><option>chore</option><option>docs</option><option>refactor</option><option>test</option><option>release</option><option value="">(none)</option></select></div>
<div class="field"><label for="ticket">Ticket (optional)</label><input type="text" id="ticket" value="PROJ-123" autocomplete="off"></div>
<div class="field"><label for="user">Your name prefix (optional)</label><input type="text" id="user" placeholder="ada" autocomplete="off"></div></div>
<div class="field" style="margin-top:12px"><label for="desc">Description or ticket title</label><input type="text" id="desc" value="Add dark mode to the settings page" style="width:100%" autocomplete="off"></div>
<div class="dv-grid" style="margin-top:12px"><div class="field"><label for="sep">Separator</label><select id="sep"><option value="-">hyphen-case</option><option value="_">snake_case</option></select></div><div class="field"><label for="tcase">Ticket case</label><select id="tcase"><option value="lower">proj-123</option><option value="upper">PROJ-123</option></select></div><div class="field"><label for="max">Max description length</label><input type="number" id="max" value="40" min="10" max="100"></div></div>
<div class="field" style="margin-top:14px"><label for="out">Branch name</label><input type="text" id="out" class="mono" readonly style="width:100%"></div>
<p class="dv-st" id="st" aria-live="polite"></p>
<pre class="dv-out" id="cmd"></pre>
<div class="btn-row"><button class="btn" type="button" id="copy">Copy name</button><button class="btn btn-quiet" type="button" id="copycmd">Copy git command</button></div>`,
    guide: ['Good branch names', `<p>A prefix like <code>feature/</code> or <code>fix/</code> groups branches in tools and lists, the ticket number links the branch to the work, and a few words describe it. Lowercase letters, numbers and hyphens avoid trouble on every system.</p>
<h3>What git doesn't allow</h3>
<p>Names can't contain spaces, <code>..</code>, <code>~ ^ : ? * [ \\</code>, can't start or end with a slash or end with <code>.lock</code>. This tool strips all of those.</p>`],
    faq: [['Why include the ticket number?', 'Jira, Linear and GitHub can link the branch and its pull request to the ticket automatically.'], ['Are accents handled?', 'Yes. "Café menu" becomes cafe-menu.'], ['Is anything sent anywhere?', 'No.']],
  },
  {
    slug: 'semver', cat: 'git', name: 'SemVer calculator', blurb: 'Parse, compare, bump and check ranges.',
    kw: 'semver calculator semantic version parser compare versions bump version npm range checker caret tilde ^ ~ version range',
    title: 'SemVer Calculator: Parse, Compare, Bump and Check Ranges', desc: 'Parse a semantic version, compare two versions, see the next major, minor, patch and pre-release versions, and test npm ranges like ^1.2.0 or ~2.4.',
    h1: 'SemVer calculator', lede: 'Everything about a version number: its parts, what comes next, how it compares, and whether it matches an npm range like <code>^1.4.0</code>.',
    aliases: ['/semver-calculator', '/semver-parser', '/version-compare', '/semver-range'],
    ui: `<div class="dv-grid"><div class="field"><label for="v">Version</label><input type="text" id="v" class="mono" value="1.4.2-beta.1+build.7" autocomplete="off"></div><div class="field"><label for="preid">Pre-release name for bumps</label><input type="text" id="preid" value="beta" autocomplete="off"></div></div>
<p class="dv-st" id="st" aria-live="polite"></p>
<div class="dv-cards" id="cards"></div>
<h3 style="margin:20px 0 8px">Next versions</h3><ul class="dv-list" id="bumps"></ul>
<h3 style="margin:20px 0 8px">Compare</h3><div class="dv-row"><input type="text" id="v2" class="mono" value="1.4.2" placeholder="Another version" aria-label="Version to compare"></div><p id="cmp" class="dv-st"></p>
<h3 style="margin:20px 0 8px">Check a range</h3><div class="dv-grid"><div class="field"><label for="range">Range</label><input type="text" id="range" class="mono" value="^1.2.0 || >=2.0.0 <2.1.0" autocomplete="off"></div><div class="field"><label for="rv">Versions to test</label><input type="text" id="rv" class="mono" value="1.1.9, 1.4.2, 1.9.0, 2.0.5, 2.1.0, 1.5.0-beta.1" autocomplete="off"></div></div>
<p id="rexp" class="dv-st"></p><ul class="dv-list" id="rres"></ul>
<h3 style="margin:20px 0 8px">Sort versions</h3><input type="text" id="sortin" class="mono" style="width:100%" value="1.10.0 1.2.0 1.2.0-rc.1 1.2.0-alpha 0.9.12 2.0.0" aria-label="Versions to sort"><p id="sorted" class="dv-st mono"></p>`,
    guide: ['How semantic versioning works', `<p>A version is <code>MAJOR.MINOR.PATCH</code>. Bump PATCH for fixes, MINOR for new features that don't break anything, and MAJOR for breaking changes. A pre-release like <code>2.0.0-beta.1</code> comes before <code>2.0.0</code>, and build metadata after <code>+</code> is ignored when comparing.</p>
<h3>npm ranges</h3>
<p><code>^1.4.0</code> allows anything up to, but not including, 2.0.0. <code>~1.4.0</code> allows up to 1.5.0. Below 1.0, the caret is stricter: <code>^0.3.1</code> stops before 0.4.0. Ranges can be combined with spaces (and) or <code>||</code> (or), and <code>1.2 - 1.4</code> is an inclusive hyphen range.</p>
<h3>Pre-releases in ranges</h3>
<p>Following npm, a pre-release only matches a range if a comparator mentions the same version with a pre-release, so <code>^1.2.0</code> doesn't pick up <code>1.5.0-beta.1</code>.</p>`],
    faq: [['Why is 1.10.0 higher than 1.9.0?', 'Each part is compared as a number, not as text, so 10 is more than 9.'], ['Is "v1.2.3" valid?', 'The v prefix is common in tags and is accepted here, but the version itself is 1.2.3.'], ['Does this match npm exactly?', 'It follows the same rules for comparison, caret, tilde, x-ranges, hyphen ranges and pre-releases. Very unusual ranges may differ.']],
  },
  {
    slug: 'sql-in-clause', cat: 'data', name: 'SQL IN clause generator', blurb: 'Turn a list into IN (...).',
    kw: 'sql in clause generator list to sql in where in quote list comma separated values sql query list ids',
    title: 'SQL IN Clause Generator: List to WHERE IN', desc: 'Paste a column of values and get a SQL IN (...) clause with proper quoting, duplicates removed, and long lists split for Oracle\'s 1,000 limit. Free.',
    h1: 'SQL IN clause generator', lede: 'Paste IDs or names from a spreadsheet and get <code>WHERE id IN (…)</code> ready to run, with quotes and commas done for you.',
    aliases: ['/sql-in', '/list-to-sql'],
    io: { modes: [['auto', 'Detect'], ['number', 'Numbers'], ['string', 'Strings']], opts: '<div class="field"><label for="o-col">Column</label><input type="text" id="o-col" data-opt="col" value="id" style="width:110px"></div><div class="field"><label for="o-split">Values split by</label><select id="o-split" data-opt="split"><option value="line">New lines</option><option value="comma">Commas or lines</option><option value="space">Any space or comma</option></select></div><div class="field"><label for="o-chunk">Max per list</label><select id="o-chunk" data-opt="chunk"><option value="1000">1,000 (Oracle)</option><option value="100000">No limit</option><option value="500">500</option></select></div><label class="check"><input type="checkbox" data-opt="dedupe" checked> Remove duplicates</label><label class="check"><input type="checkbox" data-opt="trim" checked> Trim</label><label class="check"><input type="checkbox" data-opt="sort"> Sort</label><label class="check"><input type="checkbox" data-opt="multi"> One per line</label><label class="check"><input type="checkbox" data-opt="not"> NOT IN</label>', inLabel: 'Values', outLabel: 'SQL', ph: '101\n102\n103' },
    guide: ['Quoting rules', `<p>Numbers are written as-is. Text is wrapped in single quotes and any single quote inside is doubled, so <code>O'Brien</code> becomes <code>'O''Brien'</code>. Quotes already around values are removed first.</p>
<h3>Very long lists</h3>
<p>Oracle allows at most 1,000 items in one IN list, so longer lists are split and joined with OR. For tens of thousands of values, loading them into a temporary table and joining is usually faster.</p>`],
    faq: [['Does it work with Excel columns?', 'Yes. Copy a column and paste it; each cell is one line.'], ['What about NULL?', 'IN never matches NULL. Add OR column IS NULL if you need it.'], ['Is my data uploaded?', 'No.']],
  },
  {
    slug: 'mock-data', cat: 'data', name: 'Mock data generator', blurb: 'Fake users, orders and more as JSON, CSV, SQL.',
    kw: 'mock data generator fake data test data random users orders products json csv sql typescript dummy data seed faker',
    title: 'Mock Data Generator: Fake JSON, CSV and SQL Test Data', desc: 'Generate realistic fake users, customers, orders, products, posts and transactions as JSON, CSV, SQL INSERTs, NDJSON or TypeScript. Custom fields, repeatable seeds.',
    h1: 'Mock data generator', lede: 'Realistic test data in seconds. Pick a preset or list your own fields, choose a format, and use the same seed to get the same data again.',
    aliases: ['/mock-json', '/mock-csv', '/fake-data', '/test-data-generator', '/mock-data-generator'],
    related: [['/mock-api', 'Mock API'], ['/json-to-sql', 'JSON to SQL']],
    ui: `<div class="dv-row" style="margin-bottom:12px"><span class="soft" style="font-size:.85rem;font-weight:600">Presets:</span>${['users', 'customers', 'orders', 'products', 'employees', 'posts', 'transactions', 'locations'].map((p) => `<button class="btn btn-quiet" type="button" data-preset="${p}">${p[0].toUpperCase() + p.slice(1)}</button>`).join('')}</div>
<div class="field"><label for="fields">Fields (name:type, separated by commas)</label><textarea id="fields" class="big short mono wrap" spellcheck="false"></textarea><p class="hint" style="font-size:.84rem">Types: <span id="types" class="mono"></span></p></div>
<div class="dv-bar" style="margin-top:10px"><div class="field"><label for="n">Rows</label><input type="number" id="n" value="10" min="1" max="10000" style="width:100px"></div><div class="field"><label for="table">Name</label><input type="text" id="table" value="users" style="width:130px"></div><div class="field"><label for="seed">Seed</label><input type="text" id="seed" value="wezzet" style="width:110px"></div>
<div class="segmented" role="radiogroup" aria-label="Format">${[['json', 'JSON'], ['csv', 'CSV'], ['sql', 'SQL'], ['ts', 'TypeScript'], ['ndjson', 'NDJSON']].map(([v, l], i) => `<label><input type="radio" name="mode" value="${v}"${i ? '' : ' checked'}><span>${l}</span></label>`).join('')}</div></div>
<textarea id="out" class="big mono" readonly spellcheck="false" aria-label="Generated data" style="min-height:300px"></textarea>
<p class="dv-st" id="st" aria-live="polite"></p>
<div class="btn-row"><button class="btn" type="button" id="dl">Download</button><button class="btn btn-quiet" type="button" id="copy">Copy</button><button class="btn btn-quiet" type="button" id="again">New random data</button></div>`,
    guide: ['Realistic, safe test data', `<p>Names, emails, cities and companies come from built-in lists and are combined at random, so records look real but belong to nobody. Email domains use <code>example.com</code> and other reserved names, so nothing gets sent to a real inbox by mistake.</p>
<h3>Repeatable with a seed</h3>
<p>The same seed and fields always give the same rows. That makes it easy to share a dataset with a teammate or use it in a test that expects fixed values.</p>
<h3>Custom fields</h3>
<p>Write fields as <code>name:type</code>, for example <code>id:uuid, owner:name, total:price</code>. If the name already is a type, like <code>email</code>, you can leave out the type.</p>`],
    faq: [['How many rows can I make?', 'Up to 10,000 at a time.'], ['Are the card numbers real?', 'No. They use the well-known 4242 test prefix and won\'t pass a real payment.'], ['Is anything uploaded?', 'No. Data is generated in your browser.']],
  },
];
