const IND = `<div class="field"><label for="o-ind">Indent</label><select id="o-ind" data-opt="indent"><option value="2">2 spaces</option><option value="4">4 spaces</option><option value="tab">Tab</option><option value="0">None (one line)</option></select></div>`;
export default [
  {
    slug: 'json-viewer', cat: 'json', name: 'JSON viewer', blurb: 'Explore JSON as a collapsible tree.',
    kw: 'json viewer tree view explore json browser collapsible inspect large json path copy online json viewer',
    title: 'JSON Viewer: Explore JSON as a Collapsible Tree', desc: 'Paste or open a JSON file and browse it as a collapsible tree. Search keys and values, and click any key to copy its path. Free and private.',
    h1: 'JSON viewer', lede: 'Open big JSON as a tree you can fold, search and click through. Clicking a key copies its path, like <code>$.orders[0].total</code>.',
    aliases: ['/json-tree', '/json-explorer'],
    ui: `<div class="dv-split">
  <div class="field"><label for="in">JSON</label><textarea id="in" class="big" spellcheck="false" autocomplete="off" placeholder='{"paste": "JSON here"}'></textarea>
  <div class="btn-row"><button class="btn btn-quiet" type="button" id="fmt">Tidy</button><button class="btn btn-quiet" type="button" id="sample">Example</button><label class="btn btn-quiet">Open file<input type="file" id="file" accept=".json,application/json,.txt" hidden></label></div></div>
  <div class="field"><label for="q">Tree</label><div class="dv-row" style="margin-bottom:10px"><input type="text" id="q" placeholder="Search keys and values" autocomplete="off"><button class="btn btn-quiet" type="button" id="expand">Expand all</button><button class="btn btn-quiet" type="button" id="collapse">Collapse</button></div>
  <div class="dv-out dv-tree" id="tree" style="min-height:260px"></div></div>
</div>
<p class="dv-st" id="st" aria-live="polite"></p>`,
    steps: [['Paste or open JSON', 'Files of several megabytes are fine.'], ['Fold and search', 'Matches open up automatically.'], ['Click to copy', 'A key copies its path, a value copies the value.']],
    guide: ['Reading JSON as a tree', `<p>Objects show how many keys they hold, like <code>{5}</code>, and arrays how many items, like <code>[12]</code>. Strings, numbers, booleans and null each get their own color so types are easy to tell apart.</p>
<h3>Paths</h3>
<p>The copied path uses JSONPath style: <code>$</code> is the root, <code>.name</code> a key and <code>[0]</code> an array index. You can paste it straight into the <a href="/jsonpath">JSONPath tester</a>.</p>`],
    faq: [['How big a file can it open?', 'Tens of megabytes usually work. Very long arrays show 500 items at a time with a button for more, so the page stays fast.'], ['Is my JSON uploaded?', 'No. It is parsed and shown in your browser.'], ['Can I edit values in the tree?', 'Edit the JSON on the left and the tree redraws as you type.']],
  },
  {
    slug: 'jsonpath', cat: 'json', name: 'JSONPath tester', blurb: 'Query JSON with JSONPath expressions.',
    kw: 'jsonpath tester evaluator online json path query filter expression $.store.book[*] jsonpath finder',
    title: 'JSONPath Tester: Evaluate JSONPath Online', desc: 'Test JSONPath expressions against your JSON and see the matching values or their paths. Supports wildcards, recursive descent, slices and filters. Free.',
    h1: 'JSONPath tester', lede: 'Write a JSONPath and see what it matches, live. Filters like <code>[?(@.price &lt; 10)]</code> work too.',
    aliases: ['/json-path', '/jsonpath-tester', '/jsonpath-evaluator'],
    ui: `<div class="field"><label for="path">JSONPath</label><input type="text" id="path" class="mono" value="$.store.book[?(@.price < 10)].title" spellcheck="false" autocomplete="off" style="width:100%"></div>
<div class="dv-row" style="margin:10px 0 14px">${['$..author', '$.store.book[*].title', '$.store.book[-1:]', '$.store.book[0,2]', '$..book[?(@.isbn)]', '$..[?(@.price > 10 && @.category == \'fiction\')]', '$..price'].map((x) => `<button class="btn btn-quiet" type="button" data-ex="${x.replace(/"/g, '&quot;')}"><code>${x.replace(/</g, '&lt;')}</code></button>`).join('')}</div>
<div class="dv-bar"><div class="segmented" role="radiogroup" aria-label="Show"><label><input type="radio" name="mode" value="values" checked><span>Values</span></label><label><input type="radio" name="mode" value="paths"><span>Paths</span></label></div></div>
<div class="dv-io"><div class="field"><label for="in">JSON</label><textarea id="in" spellcheck="false" autocomplete="off"></textarea></div><div class="field"><label for="out">Matches</label><textarea id="out" readonly spellcheck="false"></textarea></div></div>
<p class="dv-st" id="st" aria-live="polite"></p>
<div class="btn-row"><button class="btn" type="button" id="copy">Copy result</button><label class="btn btn-quiet">Open file<input type="file" id="file" accept=".json,application/json" hidden></label></div>`,
    steps: [['Paste JSON', 'An example store is loaded to start.'], ['Type a path', 'Or tap one of the examples.'], ['Read the matches', 'As values, or as the paths that matched.']],
    guide: ['JSONPath in one minute', `<p><code>$</code> is the root. <code>.key</code> or <code>['key']</code> steps into an object, <code>[0]</code> picks an array item, and <code>[-1]</code> the last one. <code>*</code> means every child, and <code>..</code> searches at any depth.</p>
<h3>Slices and lists</h3>
<p><code>[1:3]</code> takes items 1 and 2, <code>[:2]</code> the first two and <code>[0,2]</code> items 0 and 2.</p>
<h3>Filters</h3>
<p><code>[?(@.price &lt; 10)]</code> keeps items whose price is under 10. Inside a filter, <code>@</code> is the current item. You can use <code>== != &lt; &lt;= &gt; &gt;=</code>, combine with <code>&amp;&amp;</code> and <code>||</code>, test that a key exists with <code>[?(@.isbn)]</code>, and match a pattern with <code>=~ /regex/i</code>.</p>`],
    faq: [['Which JSONPath flavor is this?', 'It follows the common Goessner syntax that most libraries share, close to RFC 9535. Script expressions like (@.length-1) are not run, for safety; use [-1] instead.'], ['Why do I get no matches?', 'Check the case of key names, and that you are stepping into arrays with [*] or [n] before reading their items\' keys.'], ['Is my data uploaded?', 'No. The query runs in your browser.']],
  },
  {
    slug: 'json-flatten', cat: 'json', name: 'JSON flatten and unflatten', blurb: 'Nested JSON to dot paths and back.',
    kw: 'json flatten unflatten nested json to dot notation flat keys object paths dotted keys flatten object',
    title: 'Flatten JSON to Dot Notation (and Unflatten)', desc: 'Flatten nested JSON into one level of dot-path keys like user.address.city, or rebuild nested JSON from flat keys. Free, in your browser.',
    h1: 'JSON flatten and unflatten', lede: 'Turn nested JSON into flat <code>a.b.c</code> keys for spreadsheets, env files and translations, or turn flat keys back into nested JSON.',
    aliases: ['/json-unflatten', '/flatten-json'], js: 'json-tools', tool: 'flatten',
    io: { modes: [['flatten', 'Flatten'], ['unflatten', 'Unflatten']], opts: `<div class="field"><label for="o-sep">Separator</label><input type="text" id="o-sep" data-opt="sep" value="." style="width:70px"></div><div class="field"><label for="o-arr">Arrays</label><select id="o-arr" data-opt="arrays"><option value="brackets">items[0]</option><option value="dot">items.0</option></select></div>` + IND, swap: true, inLabel: 'JSON', ph: '{"a":{"b":1}}' },
    guide: ['When flat keys help', `<p>Flat keys are easier to put in a spreadsheet column, a .env file, a translation file or a search index, where nesting isn't allowed. Flattening <code>{"user":{"name":"Ada"}}</code> gives <code>{"user.name":"Ada"}</code>.</p>
<h3>Arrays</h3>
<p>Array items become <code>tags[0]</code> or <code>tags.0</code>, depending on the option. Unflatten understands the same style, so you can go back and forth.</p>
<h3>Empty objects</h3>
<p>Empty objects and arrays are kept as values, so nothing is lost on the round trip.</p>`],
    faq: [['What if a key already contains a dot?', 'Pick a different separator, like / or __, before flattening, so the path can be split back correctly.'], ['Does unflatten rebuild arrays?', 'Yes. Keys with [0] style indexes (or plain numbers when you choose items.0) become arrays.'], ['Is my JSON uploaded?', 'No. It is converted in your browser.']],
  },
  {
    slug: 'json-sort-keys', cat: 'json', name: 'JSON sort keys', blurb: 'Alphabetize keys at every level.',
    kw: 'json sort keys alphabetically order keys sort object keys canonical json normalize json compare',
    title: 'Sort JSON Keys Alphabetically', desc: 'Sort the keys of a JSON object alphabetically at every level, A to Z or Z to A, with natural number order. Handy before diffs and commits. Free.',
    h1: 'Sort JSON keys', lede: 'Put every key in alphabetical order so two JSON files line up in a diff, or a config file is easy to scan.',
    aliases: ['/sort-json', '/json-sort'], js: 'json-tools', tool: 'sort',
    io: { modes: [['asc', 'A to Z'], ['desc', 'Z to A']], opts: IND + '<label class="check"><input type="checkbox" data-opt="deep" checked> Every level</label><label class="check"><input type="checkbox" data-opt="natural" checked> Natural order (item2 before item10)</label><label class="check"><input type="checkbox" data-opt="arrays"> Also sort array items</label>', inLabel: 'JSON', ph: '{"b":1,"a":2}' },
    guide: ['Why sort keys?', `<p>JSON objects have no meaningful key order, but tools often write keys in a different order each time. Sorting them gives a stable, canonical form, so a <a href="/diff">diff</a> only shows real changes.</p>
<h3>Arrays keep their order</h3>
<p>Array order does matter, so items stay where they are unless you tick "Also sort array items".</p>`],
    faq: [['Are values changed?', 'No. Only the order of keys (and, if you choose, array items) changes.'], ['What does natural order mean?', 'Numbers inside keys are compared as numbers, so item2 comes before item10, and upper and lower case are treated alike.'], ['Is my JSON uploaded?', 'No. Sorting happens in your browser.']],
  },
  {
    slug: 'json-escape', cat: 'json', name: 'JSON escape and unescape', blurb: 'Text into a JSON string and back.',
    kw: 'json escape unescape string stringify quotes newline backslash escape characters json string literal',
    title: 'JSON Escape and Unescape a String', desc: 'Escape text so it can go inside a JSON string (quotes, backslashes, newlines, tabs), or unescape a JSON string back to plain text. Free.',
    h1: 'JSON escape and unescape', lede: 'Turn any text into a valid JSON string value, or decode <code>\\n</code>, <code>\\"</code> and <code>\\u00e9</code> back into readable text.',
    aliases: ['/json-unescape', '/json-stringify', '/escape-json'], js: 'json-tools', tool: 'escape',
    io: { modes: [['escape', 'Escape'], ['unescape', 'Unescape']], opts: '<label class="check"><input type="checkbox" data-opt="quotes" checked> Wrap in quotes</label><label class="check"><input type="checkbox" data-opt="unicode"> Escape non-ASCII as \\uXXXX</label>', swap: true, inLabel: 'Text', ph: 'She said "hi"' },
    guide: ['What gets escaped', `<p>Inside a JSON string, a double quote becomes <code>\\"</code>, a backslash <code>\\\\</code>, a new line <code>\\n</code>, a tab <code>\\t</code>, and other control characters <code>\\u00XX</code>. Everything else can stay as it is.</p>
<h3>Unescaping</h3>
<p>Paste a JSON string, with or without the surrounding quotes, to get the original text back. This is useful for reading error messages and logs that were stored as JSON.</p>`],
    faq: [['Is this the same as JSON.stringify?', 'Yes. Escape gives the same result as JSON.stringify on a string. Unescape is JSON.parse.'], ['Do I need to escape emoji or accents?', 'No. JSON allows any Unicode. Tick the \\uXXXX option only if the receiving system needs plain ASCII.'], ['Is my text uploaded?', 'No.']],
  },
  {
    slug: 'json-schema-generator', cat: 'json', name: 'JSON Schema generator', blurb: 'Infer a JSON Schema from sample data.',
    kw: 'json schema generator infer schema from json sample draft 2020-12 json to schema validation openapi',
    title: 'JSON Schema Generator: Create a Schema from JSON', desc: 'Paste sample JSON and get a JSON Schema (draft 2020-12) with types, required keys, nested objects, arrays and formats like email and date-time. Free.',
    h1: 'JSON Schema generator', lede: 'Paste an example document and get a schema you can use for validation, API docs or AI tool definitions.',
    aliases: ['/json-schema', '/json-to-schema'], js: 'json-tools', tool: 'schema',
    io: { opts: '<div class="field"><label for="o-title">Title</label><input type="text" id="o-title" data-opt="title" placeholder="Optional"></div><label class="check"><input type="checkbox" data-opt="required" checked> Mark keys required</label><label class="check"><input type="checkbox" data-opt="formats" checked> Detect formats</label><label class="check"><input type="checkbox" data-opt="strict"> No extra keys</label>', inLabel: 'Sample JSON', outLabel: 'JSON Schema', ph: '{"id":1}' },
    guide: ['How the schema is inferred', `<p>Each value's type becomes <code>string</code>, <code>integer</code>, <code>number</code>, <code>boolean</code>, <code>null</code>, <code>object</code> or <code>array</code>. Objects list their properties, and arrays describe their items.</p>
<h3>Arrays of objects</h3>
<p>When an array holds several objects, their shapes are merged. A key that appears in every item stays required; a key that only some items have becomes optional.</p>
<h3>Formats</h3>
<p>Strings that look like an email, URL, UUID, IPv4 address, date or date-time get a <code>format</code>. Check these, because one sample can't prove every future value will match.</p>`],
    faq: [['Which draft does it use?', 'JSON Schema draft 2020-12, which current validators like Ajv support. It is also close to what OpenAPI 3.1 and AI tool definitions expect.'], ['Should I use the schema as-is?', 'Treat it as a strong first draft. Add descriptions, enums, minimums and patterns that only you know.'], ['Is my JSON uploaded?', 'No. The schema is built in your browser.']],
  },
  {
    slug: 'json-diff', cat: 'json', name: 'JSON diff', blurb: 'Compare two JSON documents by structure.',
    kw: 'json diff compare two json files difference json compare ignore key order semantic diff',
    title: 'JSON Diff: Compare Two JSON Documents', desc: 'Compare two JSON documents and see exactly which keys were added, removed or changed, with their paths. Key order and formatting are ignored. Free.',
    h1: 'JSON diff', lede: 'Find the real differences between two JSON documents. Formatting and key order are ignored, so only data changes show up.',
    aliases: ['/json-compare', '/compare-json'],
    related: [['/diff', 'Text compare'], ['/json-sort-keys', 'JSON sort keys']],
    ui: `<div class="dv-io"><div class="field"><label for="a">Original</label><textarea id="a" spellcheck="false" autocomplete="off"></textarea></div><div class="field"><label for="b">Changed</label><textarea id="b" spellcheck="false" autocomplete="off"></textarea></div></div>
<div class="dv-bar" style="margin-top:12px"><label class="check"><input type="checkbox" data-opt="anyOrder"> Ignore array order</label><label class="check"><input type="checkbox" data-opt="loose"> Treat 1 and "1" as equal</label></div>
<p class="dv-st" id="st" aria-live="polite"></p>
<div class="dv-out dv-diff" id="res" aria-live="polite"></div>
<div class="btn-row"><button class="btn" type="button" id="copy">Copy differences</button><button class="btn btn-quiet" type="button" id="swap">Swap sides</button><button class="btn btn-quiet" type="button" id="sample">Example</button></div>`,
    guide: ['Reading the result', `<p>Each line starts with a path. <b>+</b> means the key or item was added in the changed version, <b>−</b> that it was removed, and <b>~</b> that the value changed, shown as old → new.</p>
<h3>Arrays</h3>
<p>Arrays are compared item by item. If the order of items doesn't matter to you, for example a list of tags, tick "Ignore array order".</p>`],
    faq: [['How is this different from a text diff?', 'A text diff compares lines, so reformatting or reordering keys shows as changes. This compares the data itself.'], ['Can it compare large files?', 'Yes, a few megabytes each is fine. The first 2,000 differences are listed.'], ['Is my JSON uploaded?', 'No. Both documents stay in your browser.']],
  },
  {
    slug: 'json-to-sql', cat: 'data', name: 'JSON to SQL INSERT', blurb: 'INSERT statements from a JSON array.',
    kw: 'json to sql insert statements generate sql from json array create table postgres mysql sqlite sql server insert generator',
    title: 'JSON to SQL: Generate INSERT Statements', desc: 'Turn a JSON array of objects into SQL INSERT statements and an optional CREATE TABLE, for PostgreSQL, MySQL, SQLite or SQL Server. Free, in your browser.',
    h1: 'JSON to SQL', lede: 'Paste a JSON array and get INSERT statements with proper quoting for your database, plus a CREATE TABLE if you need one.',
    aliases: ['/sql-insert-generator', '/json-to-sql-insert'], js: 'json-tools', tool: 'sql',
    related: [['/csv-to-sql', 'CSV to SQL'], ['/sql-formatter', 'SQL formatter']],
    io: { modes: [['postgres', 'PostgreSQL'], ['mysql', 'MySQL'], ['sqlite', 'SQLite'], ['sqlserver', 'SQL Server']], opts: '<div class="field"><label for="o-t">Table</label><input type="text" id="o-t" data-opt="table" value="my_table" style="width:150px"></div><div class="field"><label for="o-b">Rows per INSERT</label><select id="o-b" data-opt="batch"><option value="1">1</option><option value="100" selected>100</option><option value="1000">1,000</option></select></div><label class="check"><input type="checkbox" data-opt="create" checked> CREATE TABLE</label><label class="check"><input type="checkbox" data-opt="quote"> Quote all names</label>', inLabel: 'JSON array', outLabel: 'SQL', ph: '[{"id":1,"name":"Ada"}]' },
    guide: ['How values are written', `<p>Strings are wrapped in single quotes with any <code>'</code> doubled, numbers are written as-is, null becomes <code>NULL</code> and booleans become TRUE/FALSE in PostgreSQL or 1/0 elsewhere. Nested objects and arrays are stored as JSON text.</p>
<h3>Column types</h3>
<p>The CREATE TABLE guesses a type for each column from its values: INTEGER, NUMERIC, BOOLEAN, a timestamp for ISO dates, JSON for nested data, or VARCHAR/TEXT. Check them before using it in production.</p>
<h3>Missing keys</h3>
<p>Every key that appears in any object becomes a column. Objects without that key get NULL.</p>`],
    faq: [['Is it safe against SQL injection?', 'Values are quoted correctly for each database, so quotes in your data can\'t break out. For anything user-facing, use parameterized queries in your code.'], ['How many rows can it handle?', 'Tens of thousands of rows are fine. Use rows per INSERT to keep each statement a sensible size.'], ['Is my data uploaded?', 'No. The SQL is generated in your browser.']],
  },
];
