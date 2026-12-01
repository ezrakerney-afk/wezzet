const IND = `<div class="field"><label for="o-ind">Indent</label><select id="o-ind" data-opt="indent"><option value="2">2 spaces</option><option value="4">4 spaces</option><option value="tab">Tab</option></select></div>`;
const FMT = [['format', 'Format'], ['minify', 'Minify']];
export default [
  {
    slug: 'sql-formatter', cat: 'format', name: 'SQL formatter', blurb: 'Beautify or minify SQL queries.',
    kw: 'sql formatter beautifier pretty print sql query format minify sql minifier compress postgres mysql sqlite sql server',
    title: 'SQL Formatter and Minifier: Beautify SQL Online', desc: 'Format messy SQL into readable, indented queries, or squeeze it onto one line. Works with PostgreSQL, MySQL, SQLite and SQL Server. Free, in your browser.',
    h1: 'SQL formatter', lede: 'Paste a query to lay it out clearly, one clause per line. Switch to Minify to put it back on one line.',
    aliases: [['/sql-minifier', '/sql-formatter?mode=minify'], '/sql-beautifier', '/format-sql'],
    io: { modes: FMT, opts: IND + `<div class="field"><label for="o-kw">Keywords</label><select id="o-kw" data-opt="kw"><option value="upper">UPPERCASE</option><option value="lower">lowercase</option><option value="keep">As typed</option></select></div>`, inLabel: 'SQL', outLabel: 'Formatted SQL', ph: 'select * from users where id = 1' },
    steps: [['Paste your SQL', 'One query or several, separated by semicolons.'], ['Pick a style', 'Indent size and keyword case.'], ['Copy or download', 'The result updates as you type.']],
    guide: ['How the formatter lays out SQL', `<p>Each main clause (SELECT, FROM, WHERE, GROUP BY, ORDER BY and so on) starts a new line, and what belongs to it is indented underneath. Columns in a SELECT list get a line each, and every AND or OR in a WHERE clause starts its own line, so long conditions are easy to scan.</p>
<h3>Subqueries and joins</h3>
<p>A subquery in parentheses is indented one level deeper than the clause around it. Joins sit under FROM with their ON condition on the same line.</p>
<h3>Minify</h3>
<p>Minify removes comments and line breaks and keeps one space where SQL needs it. Text inside quotes is never changed.</p>`],
    faq: [['Which SQL dialects does it support?', 'It reads standard SQL plus the common extras from PostgreSQL, MySQL, SQLite and SQL Server, such as :: casts, backtick identifiers and LIMIT/OFFSET. It only changes spacing and keyword case, so the meaning of the query never changes.'], ['Does it check that my SQL is valid?', 'No. It formats what you give it without running or validating it. A missing quote or bracket will show up as odd layout.'], ['Is my query sent anywhere?', 'No. Formatting happens in your browser.']],
  },
  {
    slug: 'yaml-formatter', cat: 'format', name: 'YAML formatter and validator', blurb: 'Validate, tidy and convert YAML to JSON.',
    kw: 'yaml formatter validator lint yml beautify check yaml syntax yaml to json json to yaml converter kubernetes docker compose',
    title: 'YAML Formatter and Validator, YAML to JSON', desc: 'Check YAML for syntax errors with the exact line, re-indent it neatly, and convert YAML to JSON or JSON to YAML. Free and private, in your browser.',
    h1: 'YAML formatter and validator', lede: 'Find the line that breaks your YAML, tidy the indentation, or turn it into JSON and back.',
    aliases: ['/yaml-validator', '/yaml-to-json', '/yaml-lint', '/yml-formatter'],
    vendor: ['/vendor/js-yaml-4.1.0.min.js'],
    io: { modes: [['format', 'Format YAML'], ['to-json', 'YAML → JSON'], ['from-json', 'JSON → YAML']], opts: IND.replace('<option value="tab">Tab</option>', '') + '<label class="check"><input type="checkbox" data-opt="sort"> Sort keys</label>', swap: true, inLabel: 'Input', ph: 'key: value' },
    steps: [['Paste YAML', 'Or open a .yml file. JSON works too in JSON → YAML.'], ['Read the check', 'Errors show the line and column.'], ['Copy the result', 'Tidied YAML or JSON.']],
    guide: ['About YAML', `<p>YAML is a data format built on indentation. It is used for Docker Compose, Kubernetes, GitHub Actions and many config files. Most YAML errors come from indentation that doesn't line up, tabs (YAML only allows spaces), or a colon inside a value that needs quotes.</p>
<h3>What formatting changes</h3>
<p>The formatter reads your YAML and writes it back with even indentation and a consistent style. Comments are not kept, because YAML parsers drop them; keep your original if comments matter.</p>
<h3>Several documents</h3>
<p>Files with several documents separated by <code>---</code> are supported. Converted to JSON they become an array.</p>`],
    faq: [['Why does it say my YAML is invalid?', 'The message names the line and column where the parser gave up. Look for a tab, a line indented differently from its neighbours, or an unquoted value containing ": ".'], ['Are anchors and aliases supported?', 'Yes. They are read and expanded in the output.'], ['Is my file uploaded?', 'No. It is read and converted in your browser.']],
  },
  {
    slug: 'xml-formatter', cat: 'format', name: 'XML formatter and validator', blurb: 'Pretty-print, minify and check XML.',
    kw: 'xml formatter beautifier pretty print xml validator well formed check xml minify xml viewer indent',
    title: 'XML Formatter and Validator: Pretty Print XML', desc: 'Indent XML so it is easy to read, minify it, and check that it is well-formed with a clear error message. Free, nothing uploaded.',
    h1: 'XML formatter and validator', lede: 'Paste XML to indent it neatly and see straight away whether it is well-formed.',
    aliases: ['/xml-validator', '/xml-beautifier', '/xml-minifier', '/format-xml'],
    io: { modes: FMT, opts: IND + '<label class="check"><input type="checkbox" data-opt="comments" checked> Keep comments when minifying</label>', inLabel: 'XML', ph: '<root><item>1</item></root>' },
    steps: [['Paste XML', 'Or open an .xml, .svg, .plist or .config file.'], ['See if it is valid', 'The browser\'s own XML parser checks it.'], ['Copy the result', 'Indented or minified.']],
    guide: ['What "well-formed" means', `<p>XML is well-formed when every tag is closed, tags are nested properly, attribute values are quoted, and there is exactly one root element. A parser refuses XML that breaks any of these rules.</p>
<h3>Well-formed is not the same as valid against a schema</h3>
<p>This tool checks the syntax. It does not check your document against an XSD or DTD.</p>
<h3>Text stays as it is</h3>
<p>Elements that only hold text are kept on one line, and CDATA sections and comments are kept unchanged.</p>`],
    faq: [['Can I format SVG or RSS?', 'Yes. SVG, RSS, Atom, sitemaps, plist and Android layouts are all XML.'], ['Does it change my data?', 'Only whitespace between tags. Text with leading or trailing spaces inside an element is trimmed in the formatted view.'], ['Is my XML uploaded?', 'No. Everything happens in your browser.']],
  },
  {
    slug: 'html-formatter', cat: 'format', name: 'HTML formatter and minifier', blurb: 'Beautify or minify HTML.',
    kw: 'html formatter beautifier pretty print html indent html minifier minify html compress clean up html code',
    title: 'HTML Formatter and Minifier: Beautify HTML Online', desc: 'Indent HTML so it is readable, or minify it to make pages smaller. Keeps pre, textarea, script and style content safe. Free, in your browser.',
    h1: 'HTML formatter', lede: 'Clean up tangled HTML with proper indentation, or minify it for production.',
    aliases: [['/html-minifier', '/html-formatter?mode=minify'], '/html-beautifier', '/format-html'],
    io: { modes: FMT, opts: IND + '<label class="check"><input type="checkbox" data-opt="comments"> Keep comments when minifying</label>', inLabel: 'HTML', ph: '<div><p>Hello</p></div>' },
    steps: [['Paste HTML', 'A full page or a snippet.'], ['Format or minify', 'Choose indent size.'], ['Copy or download', 'Ready to paste back.']],
    guide: ['How it handles HTML', `<p>Block elements like div, section, ul and table each get their own line and indent their children. Inline elements like a, b, span and code stay inside the line of text they belong to, so sentences aren't broken apart.</p>
<h3>Content that must not change</h3>
<p>Whitespace inside pre and textarea matters, so it is left exactly as it is. Script and style blocks are re-indented as a whole but not rewritten.</p>
<h3>Minify</h3>
<p>Minifying collapses runs of whitespace, drops whitespace between block elements and removes comments (except conditional comments).</p>`],
    faq: [['Will minifying break my page?', 'It keeps one space wherever text and inline elements meet, so words don\'t run together. If you rely on whitespace between inline-block elements for layout, check the result.'], ['Does it fix broken HTML?', 'No. It formats what is there. Unclosed tags may lead to odd indentation, which is often a useful clue.'], ['Is my code uploaded?', 'No. It is processed in your browser.']],
  },
  {
    slug: 'css-formatter', cat: 'format', name: 'CSS formatter', blurb: 'Beautify or minify stylesheets.',
    kw: 'css formatter beautifier pretty print css indent unminify css minify css compress stylesheet',
    title: 'CSS Formatter and Beautifier: Unminify CSS Online', desc: 'Turn minified or messy CSS into readable rules with one property per line, or minify it again. Handles media queries, strings and comments. Free.',
    h1: 'CSS formatter', lede: 'Unminify a stylesheet into one property per line, with nested media queries indented.',
    aliases: ['/css-beautifier', '/unminify-css', '/format-css'],
    related: [['/minify-css', 'CSS minifier'], ['/clamp-generator', 'CSS clamp() generator']],
    io: { modes: FMT, opts: IND, inLabel: 'CSS', ph: '.a{color:red}' },
    steps: [['Paste CSS', 'Minified, messy or copied from dev tools.'], ['Choose format or minify', 'Pick an indent size.'], ['Copy the result', 'Or download it as a .css file.']],
    guide: ['What the formatter does', `<p>Each selector in a list goes on its own line, each declaration gets its own line ending in a semicolon, and rules inside @media, @supports and @layer are indented one level.</p>
<h3>Safe with strings and URLs</h3>
<p>Quoted strings, url() values and comments are kept exactly as written, so content like <code>content: "a;b"</code> is never split.</p>`],
    faq: [['Does it support Sass or Less?', 'Plain CSS is the target. Simple SCSS nesting usually formats fine, but mixins and other Sass syntax are not understood.'], ['Does it reorder properties?', 'No. Order matters in CSS, so it is kept.'], ['Is my CSS uploaded?', 'No. It is processed in your browser.']],
  },
];
