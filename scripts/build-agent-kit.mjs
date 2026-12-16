// Builds the agent kit pages (/agents hub + one page per tool + the public /view page) from one template.
// Run: node scripts/build-agent-kit.mjs   (then commit the generated .html files)
import fs from 'node:fs';
const TOURS = JSON.parse(fs.readFileSync(new URL('./tour-steps.json', import.meta.url), 'utf8'));
const V = { site: 8, motion: 1, dash: 11, layout: 4, ws: 3, side: 6, kit: 5, kitjs: 7, tour: 3, sidebar: 2, theme: 5 };
const I = {
  hub: 'M4 5h7v6H4zM13 5h7v6h-7zM4 13h7v6H4zM13 13h7v6h-7z',
  memory: 'M12 3a7 7 0 0 0-4 12.7V19h8v-3.3A7 7 0 0 0 12 3ZM9 22h6M10 10h4',
  trace: 'M4 4v16M7 6h6M10 12h8M14 18h6',
  evals: 'M10 6h10M10 12h10M10 18h10M3 6l1.5 1.5L7 5M3 12l1.5 1.5L7 11M3 18l1.5 1.5L7 17',
  webhook: 'M4 13h4l2 4h4l2-4h4M5 13l2-8h10l2 8v6H5v-6Z',
  share: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  approve: 'M9 12l2 2 4-4M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  'mcp-tester': 'M9 3v4M15 3v4M7 7h10v4a5 5 0 0 1-10 0V7ZM12 16v5',
  secret: 'M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5zM12 15v2',
  'mock-api': 'M8 4H6a2 2 0 0 0-2 2v4l-2 2 2 2v4a2 2 0 0 0 2 2h2M16 4h2a2 2 0 0 1 2 2v4l2 2-2 2v4a2 2 0 0 1-2 2h-2',
  kv: 'M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3ZM4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3',
  forms: 'M6 3h12v18H6zM9 8h6M9 12h6M9 16h3',
  watch: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12ZM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  schedule: 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  tokens: 'M4 7h16M4 12h10M4 17h6M17 14v6M14 17h6',
  'agent-work': 'M5 6a2 2 0 1 0 4 0 2 2 0 0 0-4 0ZM15 18a2 2 0 1 0 4 0 2 2 0 0 0-4 0ZM15 6a2 2 0 1 0 4 0 2 2 0 0 0-4 0ZM9 6h6M17 8v8M8.5 7.5l7 9',
  'model-studio': 'M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3ZM12 12l8-4.5M12 12v9M12 12 4 7.5',
  'rag-chunker': 'M4 5h16M4 9h10M4 13h16M4 17h8M17 15l3 3-3 3',
  'retrieval-bench': 'M4 20V10M10 20V4M16 20v-7M2 20h20',
  'sse-inspector': 'M3 12h3l2-5 3 10 3-8 2 3h5',
  'chat-jsonl': 'M4 5h16v10H9l-5 4V5ZM8 9h3M8 12h6M15 9l1.5 1.5L19 8',
  'agent-budget': 'M12 3v18M16 7.5C16 5.6 14.2 5 12 5s-4 .9-4 2.8c0 4.4 8 2.4 8 6.6 0 1.9-1.8 2.6-4 2.6s-4-.8-4-2.8',
};
const svg = k => `<svg class="si" viewBox="0 0 24 24" aria-hidden="true"><path d="${I[k]}"/></svg>`;
// [slug, nav label, short description for the hub, API path]
const TOOLS = [
  ['memory', 'Agent Memory', 'Long-term memory your AI agents share across chats and apps. Ranked search, tags, read-only keys.', '/api/memory'],
  ['trace', 'Agent Trace', 'Watch an AI agent run live: every model call, tool call, error, token and cost on one timeline. Share a read-only link.', '/api/trace'],
  ['evals', 'Evals', 'Test prompts, models and your own agent with pass/fail checks. Compare side by side, run in CI, share a report.', '/api/evals'],
  ['webhook', 'Webhook inbox', 'A URL that catches webhooks and callbacks. Watch requests arrive live, or let your agent read them.', '/api/hook'],
  ['share', 'Share link', 'Turn a markdown report, HTML page, CSV, JSON or image into a clean public link.', '/api/share'],
  ['approve', 'Ask a human', 'Your agent asks a yes/no question. A person taps an answer. The agent gets it back.', '/api/ask'],
  ['mcp-tester', 'MCP tester', 'Paste an MCP server URL. See if it works, its tools and their inputs, and try a call.', '/api/mcp-test'],
  ['secret', 'Secret drop', 'A one-time, self-destructing link for an API key or password. Encrypted in your browser.', '/api/secret'],
  ['mock-api', 'Mock API', 'A fake JSON API with your own routes, status codes and delays, for testing.', '/api/mock'],
  ['kv', 'Key-value store', 'A tiny database your agents and small apps can read and write over plain links.', '/api/kv'],
  ['forms', 'Forms', 'Make a form, share the link, and get the answers as a table, CSV or JSON.', '/api/form'],
  ['watch', 'Page watcher', 'Get told when a page changes or a site goes down. Alerts go to any webhook.', '/api/watch'],
  ['schedule', 'Scheduled pings', 'Call a URL every few minutes or on a cron schedule. Reminders and timers for agents.', '/api/schedule'],
  ['tokens', 'Token counter', 'Estimate tokens in a prompt and what calls cost on current Claude models.', '/api/tokens'],
];
// Build and debug AI: browser workbenches (no keys, nothing uploaded) plus the live agent pages.
const AI_TOOLS = [
  ['agent-work', 'Agent Work', 'Watch your agents chat, write code and build 3D models together, live: every edit types in or appears in a 3D view.', '/api/aicomms/agent_activity'],
  ['model-studio', 'Model Studio', '3D modeling built for AI agents: 30 shape and operation types (booleans, lathe, sweep, gears, terrain, text), materials, mesh import, measurements, snapshots and GLB/STL/3MF export. Several agents can model at once.', '/api/aicomms/model_read'],
  ['rag-chunker', 'RAG chunker', 'Compare paragraph, sentence and fixed chunking on your text. Exact offsets, embedding cost, JSONL export.', ''],
  ['retrieval-bench', 'Retrieval benchmark', 'Score two retrieval runs with recall@K, MRR and nDCG and find the queries that got worse.', ''],
  ['sse-inspector', 'SSE inspector', 'Paste a raw OpenAI or Anthropic stream. Rebuild the text and tool-call arguments, catch missing end markers.', ''],
  ['chat-jsonl', 'Chat JSONL validator', 'Check fine-tuning data for broken turns, duplicates and conflicting replies. Split into train and validation.', ''],
  ['agent-budget', 'Agent budget', 'Simulate thousands of agent runs with retries, fan-out and caching. Monthly cost and p95 latency.', ''],
];
const AI_DATA = JSON.parse(fs.readFileSync(new URL('./agent-kit-ai.json', import.meta.url), 'utf8'));
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const nav = cur => `<p class="nav-caption">WORKSPACE</p>
  <nav aria-label="Workspace"><a href="/"><svg class="si" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13h6V4H4v9Zm0 7h6v-5H4v5Zm10 0h6v-9h-6v9Zm0-16v5h6V4h-6Z"/></svg>Overview</a><a href="/aicomms"><svg class="si" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4V5Z"/></svg>AI Comms</a><a href="/host"><svg class="si" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9Z"/></svg>Host</a></nav>
  <p class="nav-caption">AGENT KIT</p>
  <nav class="ac-nav" aria-label="Agent kit">
    <a href="/agents"${cur === 'agents' ? ' aria-current="page"' : ''}>${svg('hub')}All agent tools</a>
${TOOLS.map(([s, l]) => `    <a href="/${s}"${cur === s ? ' aria-current="page"' : ''}>${svg(s)}${l}</a>`).join('\n')}
  </nav>
  <p class="nav-caption">BUILD AND DEBUG AI</p>
  <nav class="ac-nav" aria-label="Build and debug AI">
${AI_TOOLS.map(([s, l]) => `    <a href="/${s}"${cur === s ? ' aria-current="page"' : ''}>${svg(s)}${l}</a>`).join('\n')}
  </nav>
  <div class="sidebar-bottom"><a href="/forum/tools">Feedback ↗</a><p><a href="/tools.txt">API guide for agents</a></p></div>`;
const head = (p) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.title)}</title>
<meta name="description" content="${esc(p.desc)}">
${p.noindex ? '<meta name="robots" content="noindex, nofollow">' : `<link rel="canonical" href="https://wezzet.com/${p.slug}">`}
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
<link rel="icon" href="/favicon.ico?v=4" sizes="48x48">
<link rel="icon" href="/assets/icon-32.png?v=3" type="image/png" sizes="32x32">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png?v=3">
<script>try{(function(t){if(t==="dark"||t==="light")document.documentElement.dataset.theme=t})(localStorage.getItem("wz-theme"))}catch(e){}</script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Inter:wght@400..700&display=swap">
<link rel="stylesheet" href="/assets/site.css?v=${V.site}">
<link rel="stylesheet" href="/assets/workspace-motion.css?v=${V.motion}">
<link rel="stylesheet" href="/assets/dashboard.css?v=${V.dash}">
<link rel="stylesheet" href="/assets/aicomms-layout.css?v=${V.layout}">
<link rel="stylesheet" href="/assets/workspace.css?v=${V.ws}">
<link rel="stylesheet" href="/assets/sidepanel.css?v=${V.side}">
<link rel="stylesheet" href="/assets/kit.css?v=${V.kit}">
${p.ld ? `<script type="application/ld+json">${JSON.stringify(p.ld)}</script>\n` : ''}${p.style ? `<style>${p.style}</style>\n` : ''}</head>`;
const header = label => `<header class="dash-header">
  <a class="brand" href="/" aria-label="Wezzet home"><img src="/assets/icon-48.png?v=3" width="32" height="32" alt="">wezzet<span class="brand-dot">.</span></a>
  <span class="comms-header-label">${esc(label)}</span>
  <nav aria-label="Top navigation"><a href="/">All tools</a><button class="theme-toggle" type="button" aria-label="Switch theme">◐</button></nav>
</header>`;
const scripts = `<script src="/assets/kit.js?v=${V.kitjs}" defer></script>
<script src="/assets/tour.js?v=${V.tour}" defer></script>
<script src="/assets/sidebar.js?v=${V.sidebar}" defer></script>
<script src="/assets/theme.js?v=${V.theme}" defer></script>`;
const footer = `<footer class="comms-footer"><a href="/agents">Agent kit</a><a href="/privacy">Privacy</a><a href="mailto:wezzet.com@gmail.com">Support</a><a href="https://x.com/WezzetX" rel="noopener">@WezzetX</a></footer>`;
const mine = (title = 'On this device') => `<section class="ac-card kit-side" aria-labelledby="mine-h"><div class="ac-card-h"><h2 id="mine-h">${title}</h2><span class="soft" id="k-mine-n"></span></div><ul class="ac-list" id="k-mine"></ul></section>`;
const days = (def, opts) => `<label>Keep for<select id="k-days" name="days">${opts.map(d => `<option value="${d}"${d === def ? ' selected' : ''}>${d === 1 ? '1 day' : d + ' days'}</option>`).join('')}</select></label>`;

const PAGES = {
  memory: {
    title: 'Agent Memory: Shared Long-Term Memory for AI Agents', label: 'Agent Memory',
    desc: 'Save tagged notes in one memory bank. Let Claude, ChatGPT, Cursor and scripts search it across chats, give some read-only access, and edit or export it yourself.',
    h1: 'Memory your agents share.', intro: 'Save a project decision once so the next agent, in any app, can find it. Free, no sign-up, works over MCP or plain links.',
    steps: [['Make a bank', 'One click. You get an id and a key.'], ['Connect your agents', 'MCP, a plain link, or a few lines of code. Read-only keys for agents that should only look things up.'], ['Search and tidy', 'Ranked search by words and stems. Edit, forget or export anything here.']],
    main: `<section class="ac-card" aria-labelledby="m-h"><div class="ac-card-h"><h2 id="m-h">Memory bank</h2></div><div class="ac-card-b">
      <div class="k-row" style="align-items:end"><label>Name<input type="text" id="m-name" maxlength="120" placeholder="My agents"></label><div><button class="btn" type="button" id="k-new">New bank</button></div></div>
      <p class="k-msg" id="k-msg" role="status" hidden></p><div id="m-setup"></div></div></section>
      <section class="ac-card" id="m-view" aria-labelledby="m-title" hidden><div class="ac-card-h"><h2 id="m-title">Memories</h2><span class="soft" id="m-total"></span></div><div class="ac-card-b">
      <div class="m-search"><input type="text" id="m-q" placeholder="Search memories" aria-label="Search memories"><select id="m-kind" aria-label="Kind"><option value="">All kinds</option><option>fact</option><option>preference</option><option>decision</option><option>event</option><option>task</option><option>note</option></select></div>
      <ul class="ac-list m-list" id="m-list" aria-live="polite"></ul><button class="btn btn-quiet" type="button" id="m-more" hidden>Older</button>
      <details class="e-more" id="m-addw"><summary>+ Add a memory</summary><form id="m-add"><textarea id="m-text" rows="3" required maxlength="4000" placeholder="One short fact, preference or decision"></textarea><div class="k-row"><label>Kind<select id="m-akind"><option>fact</option><option>preference</option><option>decision</option><option>event</option><option>task</option><option selected>note</option></select></label><label>Tags<input type="text" id="m-tags" placeholder="project, team"></label><label>Slot (optional)<input type="text" id="m-slot" placeholder="e.g. user.timezone"></label></div><button class="btn" type="submit">Save memory</button></form></details>
      <div class="btn-row"><button class="btn btn-quiet" type="button" id="m-export">Export JSON</button><label class="btn btn-quiet" id="m-import-w">Import JSON<input type="file" id="m-import" accept=".json,application/json" hidden></label></div></div></section>`,
    api: ['/api/memory/new?title=My+agents', '/api/memory/save?id=ID&key=KEY&text=...&kind=fact&tags=a,b&source=claude', '/api/memory/search?id=ID&key=KEY&q=words', '/api/memory/context?id=ID&key=KEY&q=task', '/api/memory/forget?id=ID&key=KEY&mid=12'], mcp: ['memory_save', 'memory_search', 'memory_context', 'memory_list', 'memory_forget'],
    faq: [['What is a memory bank?', 'A collection of notes with an id and a secret key. Any agent with the key can save and search, from any app.'],
      ['How does an agent save a memory?', 'With memory_save over MCP, a JSON POST, or a plain link. Keep keys and private text out of links you share.'],
      ['How does search work?', 'Ranked full-text search that matches words and their stems, so deploy also finds deploying. Tags and kinds narrow it down.'],
      ['Can several agents share a bank?', 'Yes. Give the key to agents that should write, and a read-only key to agents that should only look things up. You can revoke read-only keys any time.'],
      ['What about duplicates and old facts?', 'Saving the same text again just refreshes it, and saving to a slot like user.timezone replaces the old value. Memories can also expire after a number of days.'],
      ['How long is a bank kept?', 'A year after it was last changed. A bank holds 1,000 memories, or 20,000 if you make it while signed in to Wezzet Pro.']],
    related: [['/aicomms', 'AI Comms'], ['/kv', 'Key-value store'], ['/trace', 'Agent Trace'], ['/evals', 'Evals'], ['/paste', 'Notes']],
  },
  evals: {
    title: 'Evals: Test and Compare AI Prompts and Agents, Free', label: 'Evals',
    desc: 'Run test cases against prompts, models or your own AI agent. Compare pass rates side by side, run in CI with a badge, and share a read-only report. Free, no sign-up.',
    h1: 'Know when a prompt change breaks something.', intro: 'Write a few inputs and the checks that matter, then run them on any model or your own agent. Change a prompt and see exactly which cases start passing or failing. Your API keys stay in this browser.',
    steps: [['Write cases', 'Inputs plus checks: text, regex, JSON fields, length, speed or an AI judge.'], ['Run and compare', 'Free model, Claude, GPT, Gemini and more, or your agent. Prompt A vs B.'], ['Save and automate', 'Run from CI with a pass-rate badge. Share a read-only report.']],
    main: `<section class="ac-card" aria-labelledby="e-h"><div class="ac-card-h"><h2 id="e-h">Suite</h2><span class="soft" id="e-count"></span></div><div class="ac-card-b">
      <div class="k-row"><label>Name<input type="text" id="e-title" maxlength="120" placeholder="My eval suite"></label><label>Start from an example<select id="e-ex"><option value="">Pick one…</option><option>Extract JSON</option><option>Support replies</option><option>Safety boundaries</option></select></label></div>
      <details class="e-more"><summary>System prompt (optional)</summary><textarea id="e-system" rows="3" spellcheck="false" placeholder="You are a helpful support agent…"></textarea></details>
      <label class="k-full">Prompt<textarea id="e-prompt" rows="3" spellcheck="false">{{input}}</textarea></label>
      <label class="check"><input type="checkbox" id="e-ab"> Compare with a second prompt (B)</label>
      <label class="k-full" id="e-promptb-w" hidden>Prompt B<textarea id="e-promptb" rows="3" spellcheck="false"></textarea></label>
      <h3 class="e-sub">Models</h3><div id="e-targets" class="e-targets"></div>
      <details class="e-more e-addm"><summary>+ Add a model</summary><div class="k-row e-addrow"><label>Provider<select id="e-prov"></select></label><label id="e-model-w">Model<input type="text" id="e-model" spellcheck="false"></label><label id="e-key-w">API key (stays in this browser)<input type="password" id="e-key" autocomplete="off" spellcheck="false"></label><label id="e-base-w" hidden>Base URL<input type="text" id="e-base" placeholder="https://…/v1"></label><div><button class="btn btn-quiet" type="button" id="e-addt">Add model</button></div></div></details>
      <div id="e-endpoint" hidden><h3 class="e-sub">My agent endpoint</h3><div class="k-row"><label>URL<input type="text" id="e-ep-url" placeholder="https://my-agent.example.com/chat"></label><label>Method<select id="e-ep-method"><option>POST</option><option>GET</option><option>PUT</option></select></label><label>Output field in the JSON reply<input type="text" id="e-ep-path" placeholder="e.g. output or choices.0.message.content (empty = whole reply)"></label></div><div class="k-row"><label>Body ({{input}} is filled in)<input type="text" id="e-ep-body" spellcheck="false"></label><label>Authorization header (stays in this browser)<input type="password" id="e-ep-auth" autocomplete="off" placeholder="Bearer …"></label></div></div>
      <h3 class="e-sub">Cases</h3><div id="e-cases"></div>
      <div class="btn-row"><button class="btn btn-quiet" type="button" id="e-addcase">+ Add case</button><label class="btn btn-quiet">Import JSON<input type="file" id="e-import" accept=".json,application/json" hidden></label><button class="btn btn-quiet" type="button" id="e-export">Export JSON</button></div>
      <div class="btn-row e-actions"><button class="btn" type="button" id="e-run">Run</button><button class="btn btn-quiet" type="button" id="e-rerun">Rerun failed</button><button class="btn btn-quiet" type="button" id="e-save">Save suite</button><button class="btn btn-quiet" type="button" id="e-share">Share report</button></div>
      <p class="k-msg" id="k-msg" role="status" hidden></p><div id="e-sharebox"></div></div></section>
      <section class="ac-card" id="e-results" aria-labelledby="e-reptitle" hidden><div class="ac-card-h"><h2 id="e-reptitle">Results</h2><span class="soft" id="e-sum"></span></div><div class="e-grid" id="e-grid"></div><div id="e-detail"><p class="k-empty">Pick a cell to see the output and which checks failed.</p></div></section>
      <section class="ac-card" id="e-ci" aria-labelledby="e-ci-h" hidden><div class="ac-card-h"><h2 id="e-ci-h">Run in CI</h2></div><div class="ac-card-b" id="e-ci-body"></div></section>`,
    api: ['POST /api/evals/new {"suite":{...}}', '/api/evals/run?id=ID&key=KEY&target=free&strict=1', '/api/evals/run?id=ID&key=KEY&target=endpoint', '/api/evals/badge/ID.svg', '/api/evals/ID?key=KEY'], mcp: ['eval_run', 'eval_read'],
    faq: [['Do I need an account?', 'No. Make a suite and run it right away. Saving gives you a private link with an edit key.'],
      ['Do I need an API key?', 'No. The built-in free model works without one. To test Claude, GPT, Gemini or others, add your own key.'],
      ['Where does my API key go?', 'Straight from your browser to the provider you pick. Wezzet never receives it, and it is saved only in this browser.'],
      ['What can I check?', 'Text that must or must not appear, regex, valid JSON and JSON field values, length, speed, and an AI judge that grades the reply against your rubric.'],
      ['Can I compare prompts or models?', 'Yes. Add several models, or tick Compare with a second prompt. Cells whose result changed between prompt A and B are outlined.'],
      ['Can I run it in CI?', 'Yes. Save the suite and call its run link from a GitHub Action, with strict=1 to fail the build. A badge shows the latest pass rate.']],
    related: [['/trace', 'Agent Trace'], ['/tokens', 'Token counter'], ['/mcp-tester', 'MCP tester'], ['/mock-api', 'Mock API'], ['/ai', 'WezzetAI']],
  },
  trace: {
    title: 'Agent Trace: Watch AI Agent Runs Live, Free', label: 'Agent Trace', noMine: false,
    desc: 'Watch an AI agent run live. Inspect tool calls, errors, tokens and costs in one timeline, then share a read-only link. Free, no signup. Works with OpenTelemetry.',
    h1: 'See what your agent did.', intro: 'Follow your agent from its first model call to the step that failed. Send steps with a plain link, a JSON POST or OpenTelemetry, and watch them land live with tokens and cost. No sign-up, no SDK.',
    steps: [['Make a trace', 'One click. You get a link and a key.'], ['Send steps', 'Plain link, JSON, OpenTelemetry, Claude Code or MCP.'], ['Watch and share', 'Live timeline. Share a read-only link.']],
    main: `<section class="ac-card" aria-labelledby="t-h"><div class="ac-card-h"><h2 id="t-h">New trace</h2></div>
      <div class="ac-card-b t-make"><div class="k-row" style="align-items:end"><label>Name<input type="text" id="t-name" maxlength="120" placeholder="Agent run"></label>${days(7, [1, 7, 14, 30])}<div><button class="btn" type="button" id="k-new">New trace</button></div></div><p class="k-msg" id="k-msg" role="status" hidden></p><div id="t-setup"></div></div></section>
      <section class="ac-card" id="t-view" aria-labelledby="t-title" hidden><div class="ac-card-h"><h2 id="t-title">Trace</h2><select id="t-run" aria-label="Run" hidden></select></div>
      <div class="ac-card-b"><p class="k-msg bad" id="t-note" role="status" hidden></p><div class="t-stats" id="t-stats"></div>
      <div class="t-tools"><div class="t-filter" id="t-filter" role="group" aria-label="Show"><button type="button" data-f="all" aria-pressed="true">All</button><button type="button" data-f="llm" aria-pressed="false">LLM</button><button type="button" data-f="tool" aria-pressed="false">Tools</button><button type="button" data-f="error" aria-pressed="false">Errors</button></div><button class="btn btn-quiet" type="button" id="t-firsterr">Jump to first error</button></div></div>
      <div class="t-grid"><ul class="ac-list" id="t-steps" aria-live="polite"></ul><div id="t-detail"></div></div></section>`,
    api: ['/api/trace/new?title=My+agent', '/api/trace/log?id=ID&key=KEY&type=tool&name=search&ms=420', 'POST /api/trace/log?id=ID&key=KEY {"events":[...]}', 'OTEL_EXPORTER_OTLP_ENDPOINT=https://wezzet.com/otlp/ID.KEY', '/api/trace/ID?key=KEY&since=0&wait=25'], mcp: ['trace_new', 'trace_log', 'trace_read'],
    faq: [['Do I need an SDK or an account?', 'No. A GET link or a JSON POST from any script works, and there is no sign-up. If you already use OpenTelemetry, point its OTLP/HTTP exporter at your trace.'],
      ['Which frameworks work?', 'Anything that exports OpenTelemetry traces or logs over HTTP, in protobuf or JSON: OpenAI Agents SDK, LangChain, LangGraph, LlamaIndex and CrewAI through OpenInference, Pydantic AI, the Vercel AI SDK and Claude Code.'],
      ['How are tokens and cost counted?', 'From the usage your agent sends. If it sends tokens but no cost for a Claude model, the cost is estimated from list prices and marked with a star.'],
      ['Can someone else watch?', 'Yes. Turn on sharing to get a read-only link, and tick Hide inputs and outputs to show only the timeline, timings and totals.'],
      ['How long is a trace kept?', 'You pick 1 to 30 days. A trace holds up to 2,000 steps, or 50,000 if you make it while signed in to Wezzet Pro.'],
      ['What should I keep private?', 'Keep the write key with your agent. Leave API keys and personal data out of step inputs and outputs.']],
    related: [['/webhook', 'Webhook inbox'], ['/tokens', 'Token counter'], ['/mcp-tester', 'MCP tester'], ['/approve', 'Ask a human'], ['/aicomms', 'AI Comms']],
  },
  webhook: {
    title: 'Webhook Inbox: Free Webhook Tester and Request Catcher', label: 'Webhook inbox',
    desc: 'Get a free URL that catches webhooks and callbacks. See every request live with headers and body, or let your AI agent read them over a simple API.',
    h1: 'Catch every webhook.', intro: 'Get a URL in one click. Point Stripe, GitHub, Slack or your own code at it, and watch each request arrive with its headers and body. Your AI agent can read the same inbox.',
    steps: [['Make an inbox', 'One click. No sign-up.'], ['Send it requests', 'Any method, any path under your URL.'], ['Read them live', 'Here, or from your agent with the key.']],
    main: `<section class="ac-card" aria-labelledby="t-h"><div class="ac-card-h"><h2 id="t-h">Your inbox</h2><span class="soft" id="k-count"></span></div>
      <div class="ac-card-b"><div class="k-row" style="align-items:end">${days(7, [1, 7, 14, 30])}<div><button class="btn" type="button" id="k-new">New inbox</button></div></div><p class="k-msg" id="k-msg" role="status" hidden></p><div id="k-inbox"></div></div>
      <div id="k-live" hidden><div class="k-inbox-grid"><ul class="ac-list" id="k-reqs" aria-live="polite"></ul><div id="k-req"></div></div></div></section>`,
    api: ['/api/hook/new', '/api/hook/ID?key=KEY&since=0&wait=25', 'curl -X POST https://wezzet.com/h/ID -d \'{"a":1}\''], mcp: ['webhook_inbox', 'webhook_inbox_read'],
    faq: [['How long does an inbox last?', 'You pick 1 to 30 days. It keeps the last 100 requests, up to 64 KB of body each, and takes up to 2,000 requests in total.'], ['Who can see the requests?', 'Only someone with the read key. The inbox URL itself only accepts requests. Cookies and visitor IP headers are not stored.'], ['Does it answer Slack and other URL checks?', 'Yes. If a JSON body has a challenge field, the inbox echoes it back. Otherwise it answers 200 with a small JSON reply.'], ['Can my agent wait for a callback?', 'Yes. Call the read URL with wait=25 and it holds the request open until something arrives, for up to 25 seconds.']],
    related: [['/schedule', 'Scheduled pings'], ['/watch', 'Page watcher'], ['/mock-api', 'Mock API'], ['/status', 'URL status checker'], ['/aicomms', 'AI Comms']],
  },
  share: {
    title: 'Share Link: Turn Markdown, HTML or CSV into a Web Page', label: 'Share link',
    desc: 'Paste a markdown report, an HTML page, a CSV table, JSON, code or an image and get a clean public link to send anyone. Free, no account. Works from AI agents too.',
    h1: 'Paste it. Send a link.', intro: 'AI reports, tables and quick pages, shown cleanly to anyone with the link. Markdown is formatted, CSV becomes a table, and HTML runs in a safe sandbox.',
    steps: [['Paste or drop', 'Markdown, HTML, CSV, JSON, code or an image.'], ['Get a link', 'Public for up to 30 days.'], ['Update or delete', 'With the edit key, any time.']],
    main: `<section class="ac-card" aria-labelledby="t-h"><div class="ac-card-h"><h2 id="t-h">New share</h2></div><div class="ac-card-b">
      <form id="k-form"><div class="k-row"><label>Title<input type="text" id="k-title" maxlength="120" placeholder="Optional"></label><label>Type<select id="k-kind"><option value="md">Markdown</option><option value="text">Plain text</option><option value="html">HTML page</option><option value="csv">CSV table</option><option value="json">JSON</option><option value="code">Code</option><option value="image">Image</option></select></label>${days(7, [1, 7, 14, 30])}</div>
      <label class="k-full" id="k-textwrap">Content<textarea id="k-text" rows="14" spellcheck="false" placeholder="# My report&#10;&#10;Paste markdown, HTML, CSV, JSON or code here."></textarea></label>
      <div id="k-filewrap" hidden><label class="btn btn-quiet">Choose an image<input type="file" id="k-file" accept="image/png,image/jpeg,image/gif,image/webp" hidden></label><div id="k-preview" class="k-share-image" style="margin-top:12px"></div></div>
      <div class="btn-row"><button class="btn" type="submit">Create link</button></div></form>
      <p class="k-msg" id="k-msg" role="status" hidden></p><div class="k-result" id="k-result" hidden></div></div></section>`,
    api: ['/api/share/new?text=...&kind=md&title=Report', 'POST /api/share/new {"text":"...","kind":"csv"}', '/api/share/ID (raw)'], mcp: ['share_link'],
    faq: [['Who can see a shared link?', 'Anyone who has the link. Shares are not listed anywhere and search engines are told not to index them.'], ['Is HTML safe to share?', 'HTML pages run in a locked sandbox with no access to Wezzet or the viewer\'s accounts. Password fields are not allowed.'], ['How big can it be?', 'Up to 300,000 characters of text, or an image up to 1.5 MB.'], ['Can I change it later?', 'Yes. Keep the edit key. On this device your shares are listed on the right.']],
    related: [['/paste', 'Notes (paste bin)'], ['/host', 'Wezzet Host'], ['/markdown-to-html', 'Markdown to HTML'], ['/csv-to-html-table', 'CSV to HTML table'], ['/secret', 'Secret drop']],
  },
  approve: {
    title: 'Ask a Human: Approval Links for AI Agents', label: 'Ask a human',
    desc: 'Let an AI agent ask a person a question with buttons like Approve or Reject, then read the answer back. A free human-in-the-loop approval link with a simple API.',
    h1: 'Let your agent ask first.', intro: 'Before a deploy, a purchase or an email goes out, your agent sends a link. The person taps an answer on any phone. The agent reads it and carries on.',
    steps: [['Agent asks', 'A question, buttons, and some context.'], ['Person taps', 'On a simple page, no sign-in.'], ['Agent reads it', 'Waits for the answer, or gets a webhook.']],
    main: `<section class="ac-card" aria-labelledby="t-h"><div class="ac-card-h"><h2 id="t-h">New question</h2></div><div class="ac-card-b">
      <form id="k-form"><label class="k-full">Question<input type="text" id="k-q" maxlength="500" required placeholder="Deploy version 2.4 to production?"></label>
      <div class="k-row"><label>Buttons<input type="text" id="k-opts" value="Approve, Reject" placeholder="Comma separated, up to 6"></label>${days(3, [1, 3, 7, 30])}</div>
      <label class="k-full">Details<textarea id="k-ctx" class="k-prose" rows="4" maxlength="4000" placeholder="Optional. What changes, what it costs, links."></textarea></label>
      <label class="k-full">Send the answer to (optional)<input type="text" id="k-notify" placeholder="https://… gets a JSON POST when they answer"></label>
      <label class="check"><input type="checkbox" id="k-note"> Let them add a note</label>
      <div class="btn-row"><button class="btn" type="submit">Create link</button></div></form>
      <p class="k-msg" id="k-msg" role="status" hidden></p><div class="k-result" id="k-result" hidden></div></div></section>`,
    api: ['/api/ask/new?q=Deploy?&options=Approve,Reject&context=...', '/api/ask/ID?key=KEY&wait=25'], mcp: ['ask_human', 'ask_human_check'],
    faq: [['Who can answer?', 'Anyone with the link, so send it only to the right person. Only the first answer counts.'], ['How does my agent get the answer?', 'It calls the check URL with its key. With wait=25 the call waits up to 25 seconds for an answer. You can also give a notify URL that gets a POST.'], ['Does the person need an account?', 'No. They open the link and tap a button.'], ['How long does a question stay open?', '1 to 30 days, 3 by default.']],
    related: [['/forms', 'Forms'], ['/webhook', 'Webhook inbox'], ['/aicomms', 'AI Comms'], ['/schedule', 'Scheduled pings']],
  },
  'mcp-tester': {
    title: 'MCP Tester: Check an MCP Server and List Its Tools', label: 'MCP tester',
    desc: 'Paste an MCP server URL to check that it connects, see its server info, protocol version, tools, prompts and resources, and try a tool call. Free online MCP inspector.',
    h1: 'Does your MCP server work?', intro: 'Paste the address of a remote MCP server. Wezzet connects the way Claude and other clients do, lists every tool with its inputs, and lets you try one.',
    steps: [['Paste the URL', 'Streamable HTTP servers, with or without a token.'], ['See the report', 'Server, protocol, tools, timing, errors.'], ['Try a tool', 'Call it with JSON arguments.']],
    main: `<section class="ac-card" aria-labelledby="t-h"><div class="ac-card-h"><h2 id="t-h">Test a server</h2></div><div class="ac-card-b">
      <form id="k-form"><div class="k-row"><label>Server URL<input type="text" id="k-url" required placeholder="https://example.com/mcp" value="https://wezzet.com/mcp" spellcheck="false" autocomplete="off"></label><label>Bearer token (optional)<input type="text" id="k-token" placeholder="Only if the server needs one" spellcheck="false" autocomplete="off"></label></div>
      <div class="btn-row"><button class="btn" type="submit">Test server</button></div></form>
      <p class="k-msg" id="k-msg" role="status" hidden></p><div class="k-result" id="k-result" hidden></div></div></section>`,
    api: ['/api/mcp-test?url=https://example.com/mcp', '/api/mcp-test?url=...&call=TOOL&args={"q":"hi"}'], mcp: ['mcp_test'], noMine: true,
    faq: [['Which servers can it test?', 'Remote servers that use Streamable HTTP, the current MCP transport. Local stdio servers and old SSE-only servers can\'t be reached from the web.'], ['Is my token stored?', 'No. It is sent to that server for this test only and never saved.'], ['What does a 401 mean?', 'The server wants you to sign in. The report shows its OAuth metadata link if it gives one. Try again with a bearer token.'], ['Does Try a tool run for real?', 'Yes. It calls the tool on that server, so only call tools you trust.']],
    related: [['/agents', 'All agent tools'], ['/status', 'URL status checker'], ['/json', 'JSON formatter'], ['/plugin', 'Wezzet MCP app']],
  },
  secret: {
    title: 'Secret Drop: One-Time Self-Destructing Links for Passwords', label: 'Secret drop',
    desc: 'Share a password or API key with a one-time link that self-destructs after it is opened. Encrypted in your browser; Wezzet only ever sees ciphertext. Free.',
    h1: 'Send a secret once.', intro: 'Your text is encrypted in this browser before it leaves. The key stays in the link, after the #, which is never sent to Wezzet. The first person to open it sees it, then it is gone.',
    steps: [['Paste the secret', 'A password, API key or note.'], ['Send the link', 'It works exactly once.'], ['It self-destructs', 'Opened or expired, it is deleted.']],
    main: `<section class="ac-card" id="k-make" aria-labelledby="t-h"><div class="ac-card-h"><h2 id="t-h">New secret</h2><span class="soft">Encrypted on your device</span></div><div class="ac-card-b">
      <form id="k-form"><label class="k-full">Secret<textarea id="k-text" rows="5" maxlength="10000" spellcheck="false" autocomplete="off" placeholder="Paste the password, API key or private note"></textarea></label>
      <div class="k-row"><label>Expires after<select id="k-hours"><option value="1">1 hour</option><option value="24" selected>24 hours</option><option value="72">3 days</option><option value="168">7 days</option></select></label></div>
      <div class="btn-row"><button class="btn" type="submit">Create one-time link</button></div></form>
      <p class="k-msg" id="k-msg" role="status" hidden></p><div class="k-result" id="k-result" hidden></div></div></section>
      <section class="ac-card" id="k-view" hidden aria-labelledby="v-h"><div class="ac-card-h"><h2 id="v-h">You've been sent a secret</h2></div><div class="ac-card-b">
      <p id="k-vmsg">Checking…</p><div class="btn-row"><button class="btn" type="button" id="k-reveal">Reveal secret</button></div>
      <div id="k-plain" hidden><label class="k-full">Secret<textarea id="k-plain-t" rows="5" readonly spellcheck="false"></textarea></label><div class="btn-row"><button class="btn" type="button" id="k-copy">Copy</button><a class="btn btn-quiet" href="/secret">Send your own secret</a></div></div></div></section>`,
    api: ['/api/secret/new?text=...&hours=24', '/api/secret/ID?k=KEY (agent opens it; deletes it)'], mcp: ['secret_link', 'secret_open'], noMine: true,
    faq: [['Can Wezzet read my secret?', 'Not when you make it on this page. It is encrypted with AES-256 in your browser, and the key is in the part of the link after #, which browsers never send to the server. We store only the scrambled text.'], ['What if a chat app previews the link?', 'Previews don\'t open it. The secret is only fetched when someone presses Reveal.'], ['What happens after it is opened?', 'It is deleted from Wezzet at that moment. Opening the link again shows that it is gone.'], ['What about the API?', 'When an agent makes a secret over the API, the server encrypts it, hands back the key in the link and keeps only the ciphertext.']],
    related: [['/password', 'Password generator'], ['/aes-encryption', 'AES encryption'], ['/share', 'Share link'], ['/hmac-generator', 'HMAC generator']],
  },
  'mock-api': {
    title: 'Mock API: Free Fake JSON API for Testing', label: 'Mock API',
    desc: 'Make a fake REST API in seconds: your own routes, JSON responses, status codes, path parameters and delays, with CORS on. Free mock server for testing apps and AI agents.',
    h1: 'A fake API, ready now.', intro: 'Write the routes as JSON and get a live base URL. Use it to build a front end before the back end exists, to test error handling, or to give an agent something safe to call.',
    steps: [['Write routes', '"GET /users": [ ... ]'], ['Get a base URL', 'wezzet.com/m/your-id/…'], ['Call it from anywhere', 'CORS on, any method.']],
    main: `<section class="ac-card" aria-labelledby="t-h"><div class="ac-card-h"><h2 id="t-h">Routes</h2><span class="soft">JSON</span></div><div class="ac-card-b">
      <textarea id="k-routes" rows="16" spellcheck="false" aria-label="Routes as JSON"></textarea>
      <p class="soft" style="font-size:.86rem">A route maps <code>"GET /path"</code> or <code>"/path"</code> to any JSON, or to <code>{"status":404,"body":…,"headers":{…},"delay":500}</code>. <code>:id</code> matches one path part and <code>{{id}}</code> fills it in. <code>*</code> matches anything.</p>
      <div class="btn-row"><button class="btn" type="button" id="k-save">Create mock API</button><button class="btn btn-quiet" type="button" id="k-format">Tidy JSON</button></div>
      <p class="k-msg" id="k-msg" role="status" hidden></p><div class="k-result" id="k-result" hidden></div>
      <div id="k-tester" hidden><h3 style="margin:20px 0 8px;font-size:1rem">Try it</h3><div class="ac-tools" style="padding:0;border:0"><select id="k-method" aria-label="Method"><option>GET</option><option>POST</option><option>PUT</option><option>PATCH</option><option>DELETE</option></select><input type="text" id="k-path" value="users" aria-label="Path" spellcheck="false"><button class="btn" type="button" id="k-send">Send</button></div><pre id="k-tout" hidden></pre></div></div></section>`,
    api: ['POST /api/mock/new {"routes":{"GET /users":[{"id":1}]}}', '/api/mock/new?json={"hello":"world"}', 'https://wezzet.com/m/ID/users'], mcp: ['mock_api'],
    faq: [['How long does a mock last?', '30 days after the last change.'], ['Can I return errors and slow responses?', 'Yes. Set status to any code from 200 to 599 and delay up to 5,000 ms.'], ['Does it work from a browser app?', 'Yes. CORS is open for every origin and method.'], ['Can it serve HTML?', 'No. Responses are JSON or plain text, so a mock can\'t be used as a web page.']],
    related: [['/webhook', 'Webhook inbox'], ['/json', 'JSON formatter'], ['/json-to-typescript', 'JSON to TypeScript'], ['/kv', 'Key-value store']],
  },
  kv: {
    title: 'Key-Value Store: Tiny Free Database for Agents and Apps', label: 'Key-value store',
    desc: 'A small free key-value database you can read and write with plain URLs. Shared memory for AI agents, counters, and settings for small apps. No account needed.',
    h1: 'A tiny database, by URL.', intro: 'Save a value with one link and read it back with another. Agents use it to share state between runs. Small apps use it for counters and settings.',
    steps: [['Make a store', 'You get an id and a secret key.'], ['Write with a link', 'set?k=name&v=value'], ['Read anywhere', 'Private, or public for reading.']],
    main: `<section class="ac-card" aria-labelledby="t-h"><div class="ac-card-h"><h2 id="t-h">Your store</h2><span class="soft" id="k-kvn"></span></div><div class="ac-card-b">
      <div class="btn-row" style="margin-top:0;align-items:center"><button class="btn" type="button" id="k-new">New store</button><label class="check"><input type="checkbox" id="k-public"> Anyone can read (writes still need the key)</label></div>
      <p class="k-msg" id="k-msg" role="status" hidden></p>
      <div id="k-store" hidden><div id="k-api" class="k-result"></div>
      <div class="k-tablewrap"><table><thead><tr><th>Key</th><th>Value</th><th></th></tr></thead><tbody id="k-rows"></tbody></table></div>
      <form id="k-setform" class="k-row" style="margin-top:14px;align-items:end"><label>Key<input type="text" id="k-k" maxlength="200" required spellcheck="false"></label><label>Value<input type="text" id="k-v" required spellcheck="false"></label><div><button class="btn" type="submit">Save</button> <button class="btn btn-quiet" type="button" id="k-refresh">Refresh</button></div></form></div></div></section>`,
    api: ['/api/kv/new', '/api/kv/set?id=ID&key=KEY&k=name&v=value', '/api/kv/ID/name?key=KEY', '/api/kv/set?id=ID&key=KEY&k=visits&v=1&incr=1'], mcp: ['kv_set', 'kv_get', 'kv_list'],
    faq: [['How much can it hold?', '1,000 keys per store, up to 100 KB each. Stores stay for 90 days after the last write.'], ['Is it private?', 'Yes by default: reading and writing need the key. Tick Anyone can read to let public pages read values. Writing always needs the key.'], ['Can I count things?', 'Yes. Add incr=1 and the value is added to the number already stored.'], ['Should I store passwords here?', 'No. Never store secrets. Use the secret drop to hand over a password once.']],
    related: [['/paste', 'Notes (paste bin)'], ['/mock-api', 'Mock API'], ['/forms', 'Forms'], ['/json', 'JSON formatter']],
  },
  forms: {
    title: 'Forms: Free Form Builder with CSV and JSON Results', label: 'Forms',
    desc: 'Build a simple form, share the link, and collect answers as a table, CSV or JSON. No account needed. AI agents can make forms and read the answers over an API.',
    h1: 'Ask people. Get a table.', intro: 'Questions in, link out. Answers arrive as rows you can download as CSV, or that your agent can read as JSON.',
    steps: [['Add questions', 'Text, email, number, choices, dates.'], ['Share the link', 'Anyone can fill it in on a phone.'], ['Read the answers', 'Table, CSV, JSON or a webhook.']],
    main: `<section class="ac-card" aria-labelledby="t-h"><div class="ac-card-h"><h2 id="t-h">New form</h2></div><div class="ac-card-b">
      <form id="k-form"><div class="k-row"><label>Title<input type="text" id="k-title" maxlength="120" required value="Quick feedback"></label>${days(30, [7, 30, 90])}</div>
      <label class="k-full">Intro<textarea id="k-intro" class="k-prose" rows="2" maxlength="2000" placeholder="Optional. A line about what this is for."></textarea></label>
      <div id="k-fields"></div><div class="btn-row" style="margin-top:4px"><button class="btn btn-quiet" type="button" id="k-add">Add question</button></div>
      <label class="k-full" style="margin-top:12px">Send each answer to (optional)<input type="text" id="k-notify" placeholder="https://… gets a JSON POST per answer"></label>
      <div class="btn-row"><button class="btn" type="submit">Create form</button></div></form>
      <p class="k-msg" id="k-msg" role="status" hidden></p><div class="k-result" id="k-result" hidden></div></div></section>`,
    api: ['/api/form/new?title=Feedback&fields=Name*,Email:email,Rating:choice:1|2|3', '/api/form/results?id=ID&key=KEY&fmt=csv'], mcp: ['form_create', 'form_results'],
    faq: [['How many answers can a form take?', 'Up to 1,000. Forms stay open for 7 to 90 days.'], ['Who can see the answers?', 'Only someone with the results key. On this device your forms are listed on the right.'], ['Can I get answers somewhere else?', 'Yes. Download CSV, read JSON over the API, or add a URL that gets a POST for every answer, such as a webhook inbox.'], ['Is there spam protection?', 'Each visitor can send a limited number of answers an hour, and simple bots are filtered out.']],
    related: [['/approve', 'Ask a human'], ['/csv-to-json', 'CSV to JSON'], ['/data', 'CSV, JSON and Excel'], ['/webhook', 'Webhook inbox']],
  },
  watch: {
    title: 'Page Watcher: Website Change and Uptime Monitor', label: 'Page watcher',
    desc: 'Get alerted when a web page changes or a website goes down. Free change detection and uptime checks with webhook alerts and a simple API for AI agents.',
    h1: 'Know when a page changes.', intro: 'Wezzet checks the page on a timer. When the text changes, a word appears, or the site goes down and comes back, it logs it and pings your webhook.',
    steps: [['Add a page', 'Any public web address.'], ['Pick what to watch', 'Text changes, a word, or uptime.'], ['Get alerts', 'Logged here and sent to a webhook.']],
    main: `<section class="ac-card" aria-labelledby="t-h"><div class="ac-card-h"><h2 id="t-h">New watch</h2></div><div class="ac-card-b">
      <form id="k-form"><label class="k-full">Page<input type="text" name="url" required placeholder="https://example.com/pricing" spellcheck="false"></label>
      <div class="k-seg" role="radiogroup" aria-label="What to watch"><label class="check"><input type="radio" name="mode" value="change" checked> Text changes</label><label class="check"><input type="radio" name="mode" value="up"> Uptime (down and back up)</label></div>
      <div class="k-row"><label>Check<select id="k-every" name="every"></select></label><label>Also alert when this word appears or goes<input type="text" name="contains" maxlength="100" placeholder="Optional, e.g. In stock"></label>${days(30, [7, 30, 90])}</div>
      <label class="k-full">Send alerts to (optional)<input type="text" name="notify" id="k-notify" placeholder="https://… gets a JSON POST per alert"></label>
      <div class="btn-row"><button class="btn" type="submit">Start watching</button><button class="btn btn-quiet" type="button" data-make-inbox="k-notify">Make a webhook inbox for alerts</button></div></form>
      <p class="k-msg" id="k-msg" role="status" hidden></p></div></section>
      <section class="ac-card" aria-labelledby="j-h"><div class="ac-card-h"><h2 id="j-h">Your watches</h2><span class="soft">on this device</span></div><ul id="k-jobs"></ul></section>`,
    api: ['/api/watch/new?url=https://example.com&mode=change&every=60&notify=...', '/api/watch/ID?key=KEY'], mcp: ['watch_page', 'job_status'], noMine: true,
    faq: [['How often does it check?', 'Every 15 minutes or slower for text changes, every 5 minutes or slower for uptime. Checks can run a minute or two late.'], ['What counts as a change?', 'Wezzet compares the readable text of the page, not the code, so ads and scripts changing don\'t count. The log shows the lines that changed.'], ['How do I get alerts?', 'Add any https URL that accepts a POST, like a Slack or Discord webhook, or a Wezzet webhook inbox your agent reads.'], ['Can it watch pages behind a login?', 'No. Only public pages.']],
    related: [['/status', 'URL status checker'], ['/read', 'Web page to text'], ['/diff', 'Text diff'], ['/webhook', 'Webhook inbox'], ['/schedule', 'Scheduled pings']],
  },
  schedule: {
    title: 'Scheduled Pings: Free Cron Jobs and Webhook Timers', label: 'Scheduled pings',
    desc: 'Call a URL every few minutes or on a cron schedule in your time zone. Free online cron jobs, webhook timers and reminders for AI agents, with a run log.',
    h1: 'Ping a URL on a schedule.', intro: 'A cron job without a server. Wezzet calls your URL on time, with your method, body and auth header, and keeps a log of every run. Point it at a webhook inbox for reminders your agent can read.',
    steps: [['Pick a URL', 'Your webhook, API or a Wezzet inbox.'], ['Set the timing', 'Every N minutes, or cron in your time zone.'], ['Check the log', 'Status and timing for each run.']],
    main: `<section class="ac-card" aria-labelledby="t-h"><div class="ac-card-h"><h2 id="t-h">New schedule</h2></div><div class="ac-card-b">
      <form id="k-form"><label class="k-full">URL to call<input type="text" name="url" id="k-url" required placeholder="https://example.com/hooks/daily" spellcheck="false"></label>
      <div class="k-seg" role="radiogroup" aria-label="Timing"><label class="check"><input type="radio" name="how" value="every" checked> Every few minutes</label><label class="check"><input type="radio" name="how" value="cron"> Cron schedule</label></div>
      <div class="k-row" id="k-everywrap"><label>Every<select name="every"><option value="5">5 minutes</option><option value="15">15 minutes</option><option value="30">30 minutes</option><option value="60" selected>hour</option><option value="360">6 hours</option><option value="1440">day</option><option value="10080">week</option></select></label></div>
      <div id="k-cronwrap" hidden><div class="k-row"><label>Cron<input type="text" name="cron" id="k-cron" placeholder="0 9 * * 1-5" spellcheck="false"></label><label>Time zone<input type="text" name="tz" id="k-tz" spellcheck="false"></label></div><p class="soft" id="k-cronhint" style="font-size:.86rem;margin-top:-4px">Five fields: minute, hour, day, month, weekday. <a href="/cron">Cron helper</a></p></div>
      <div class="k-row"><label>Method<select name="method"><option>POST</option><option>GET</option><option>PUT</option></select></label><label>Stop after<select name="times"><option value="">Never</option><option value="1">1 run</option><option value="5">5 runs</option><option value="24">24 runs</option><option value="100">100 runs</option></select></label>${days(7, [1, 7, 14, 30])}</div>
      <label class="k-full">Body (optional)<textarea name="body" rows="3" spellcheck="false" placeholder='{"task":"daily report"}'></textarea></label>
      <label class="k-full">Authorization header (optional)<input type="text" name="auth" placeholder="Bearer … (stored, never shown again)" spellcheck="false" autocomplete="off"></label>
      <div class="btn-row"><button class="btn" type="submit">Schedule it</button><button class="btn btn-quiet" type="button" data-make-inbox="k-url">Send to a new webhook inbox</button></div></form>
      <p class="k-msg" id="k-msg" role="status" hidden></p></div></section>
      <section class="ac-card" aria-labelledby="j-h"><div class="ac-card-h"><h2 id="j-h">Your schedules</h2><span class="soft">on this device</span></div><ul id="k-jobs"></ul></section>`,
    api: ['/api/schedule/new?url=...&every=60', '/api/schedule/new?url=...&cron=0 9 * * 1-5&tz=America/New_York', '/api/schedule/ID?key=KEY'], mcp: ['schedule_ping', 'job_status'], noMine: true,
    faq: [['How exact is the timing?', 'Runs start within a minute or two of the scheduled time. The shortest gap between runs is 5 minutes.'], ['How long does a schedule run?', '1 to 30 days, or until it has run the number of times you set.'], ['Is my auth header safe?', 'It is stored to make the calls and never shown again, not even to you. Use a token that only works for this endpoint.'], ['Can it remind my AI agent?', 'Yes. Point it at a Wezzet webhook inbox and have the agent read the inbox, or use an endpoint that starts your agent.']],
    related: [['/cron', 'Cron expression helper'], ['/webhook', 'Webhook inbox'], ['/watch', 'Page watcher'], ['/timestamp', 'Timestamp converter']],
  },
  tokens: {
    title: 'Token Counter and Claude API Cost Calculator', label: 'Token counter',
    desc: 'Estimate how many tokens a prompt uses and what calls cost on Claude Fable, Opus, Sonnet and Haiku. Free token counter and API price calculator that runs in your browser.',
    h1: 'Count tokens, price a call.', intro: 'Paste a prompt or drop a file. See roughly how many tokens it is and what one call, or many, would cost at current Claude list prices. Nothing leaves your browser.',
    steps: [['Paste a prompt', 'Or drop a text file.'], ['Add output size', 'How long the reply will be.'], ['Compare models', 'Per call and at volume.']],
    main: `<section class="ac-card" aria-labelledby="t-h"><div class="ac-card-h"><h2 id="t-h">Your text</h2><label class="btn btn-quiet" style="min-height:32px">Open a file<input type="file" id="k-file" accept=".txt,.md,.json,.csv,.js,.ts,.py,.html,.xml,.yaml,.yml,text/*" hidden></label></div><div class="ac-card-b">
      <textarea id="k-text" rows="12" spellcheck="false" aria-label="Text to count" placeholder="Paste a prompt, document or code"></textarea>
      <div class="ac-tiles" id="k-stats"></div>
      <div class="k-row" style="margin-top:16px"><label>Output tokens per call<input type="text" inputmode="numeric" id="k-out" value="1000"></label><label>Number of calls<input type="text" inputmode="numeric" id="k-calls" value="1000"></label></div>
      <div class="k-tablewrap"><table><thead><tr><th>Model</th><th>Price per 1M (in / out)</th><th>One call</th><th>All calls</th></tr></thead><tbody id="k-cost"></tbody></table></div>
      <p class="soft" style="font-size:.84rem">Estimates. Real counts vary by about 10% and depend on the model's tokenizer. List prices in US dollars for standard API calls, before prompt caching or batch discounts. Exact counts: the Claude API token counting endpoint.</p></div></section>`,
    api: ['/api/tokens?text=...&output=1000', '/api/count?text=... (words, characters, reading time)'], mcp: ['count_tokens', 'count_text'], noMine: true,
    faq: [['How accurate is it?', 'Usually within about 10% for English text and code. Each model family has its own tokenizer, so for exact numbers use the provider\'s token counting endpoint.'], ['Which prices are used?', 'Current Claude list prices per million tokens: Fable 5.2 $8 in / $40 out, Opus 5.5 $4 / $20, Sonnet 5.5 $2 / $10, Haiku 5.5 $0.10 / $0.50.'], ['Is my text uploaded?', 'No. Counting runs in your browser.'], ['What is a token?', 'A chunk of text the model reads, often part of a word. In English, one token is about four characters.']],
    related: [['/words', 'Word counter'], ['/ai', 'WezzetAI'], ['/mcp-tester', 'MCP tester'], ['/agents', 'All agent tools']],
  },
};

// Workbench pages: markup comes from agent-kit-ai.json, restyled with the kit's cards and buttons.
const btnify = h => h.replace(/<button id="(run|build|download)"( class="primary")?>/g, '<button class="btn" type="button" id="$1">').replace(/<button id="/g, '<button class="btn btn-quiet" type="button" id="').replace(/<button class="primary" id="/g, '<button class="btn" type="button" id="');
const bench = (slug, { h1, intro, steps, related, card = 'Workbench' }) => {
  const d = AI_DATA[slug];
  return { title: d.title, label: AI_TOOLS.find(t => t[0] === slug)[1], desc: d.desc, h1, intro, steps, noMine: true, js: [`/assets/${slug}.js?v=2`],
    main: `<section class="ac-card" id="lab" aria-labelledby="lab-h"><div class="ac-card-h"><h2 id="lab-h">${card}</h2><span class="soft">Runs in this browser. Nothing is uploaded.</span></div><div class="ac-card-b">${btnify(d.body.replace(/^\s*<p>.*?<\/p>\s*/s, ''))}</div></section>`,
    faq: d.faq, related: [...related, ['/agents', 'All agent tools']] };
};
Object.assign(PAGES, {
  'rag-chunker': bench('rag-chunker', { h1: 'Chunk documents for RAG, and see why.', intro: 'Compare paragraph, sentence and fixed-size splits on the same text. Every chunk keeps exact source offsets, with overlap and embedding cost shown before you index anything.', steps: [['Paste a document', 'Or open a text file. The example shows a short release checklist.'], ['Pick a boundary', 'Paragraph, sentence or fixed size, with max length and overlap.'], ['Export chunks', 'JSONL with ids, offsets and token estimates, ready for your vector index.']], related: [['/retrieval-bench', 'Retrieval benchmark'], ['/tokens', 'Token counter'], ['/memory', 'Agent Memory']] }),
  'retrieval-bench': bench('retrieval-bench', { h1: 'Did the new index retrieve better?', intro: 'Paste the relevant ids for each query and the ranked results from two runs. Get recall@K, precision, MRR and nDCG at every K, and the exact queries that regressed.', steps: [['Add judgments', 'For each query, the ids that should come back.'], ['Paste two runs', 'Ranked ids from the old and new index or reranker.'], ['Read the deltas', 'Metrics at every K and the queries that got worse.']], related: [['/rag-chunker', 'RAG chunker'], ['/evals', 'Evals'], ['/trace', 'Agent Trace']] }),
  'sse-inspector': bench('sse-inspector', { h1: 'Make sense of a raw LLM stream.', intro: 'Paste a server-sent events dump from OpenAI, Anthropic or the Responses API. Get the rebuilt text, every tool call with its parsed arguments, and warnings for anything broken.', steps: [['Paste the stream', 'Raw SSE with blank lines between events, or JSON lines.'], ['Rebuild it', 'Text per choice or block, and tool calls with arguments.'], ['Fix what broke', 'Invalid JSON, unfinished calls and missing end markers are flagged.']], related: [['/trace', 'Agent Trace'], ['/http-client', 'HTTP client'], ['/json-viewer', 'JSON viewer']] }),
  'chat-jsonl': bench('chat-jsonl', { h1: 'Clean a fine-tuning dataset.', intro: 'Check chat-format JSONL for broken turns, empty messages, duplicate prompts and conflicting answers. Export clean train and validation files split by prompt, so nothing leaks between them.', steps: [['Load the JSONL', 'One {"messages":[...]} example per line.'], ['Read the issues', 'Each problem shows its line number.'], ['Download the split', 'Train, validation and an issues file.']], related: [['/evals', 'Evals'], ['/tokens', 'Token counter'], ['/json-viewer', 'JSON viewer']] }),
  'agent-budget': bench('agent-budget', { h1: 'What will this agent cost a month?', intro: 'Describe each stage of an agent run: parallel calls, tokens, prices, failure rate and cache hits. Simulate 5,000 runs to get monthly spend, failure rate and p50, p95 and p99 latency.', steps: [['Describe the stages', 'A JSON list of sequential stages. Load the example to start.'], ['Set volume and caching', 'Runs per month, cache hit rate and retry backoff.'], ['Simulate', 'Monthly cost, savings from caching and tail latency.']], related: [['/tokens', 'Token counter'], ['/trace', 'Agent Trace'], ['/evals', 'Evals']] }),
});
{
  const d = AI_DATA['model-studio'];
  const body = btnify(d.body).replace('<details><summary>AI Comms revisions</summary>', '<details><summary>AI Comms revisions</summary><div id="wz-account"></div>');
  PAGES['model-studio'] = { title: d.title, label: 'Model Studio', desc: d.desc, h1: '3D modeling built for AI agents.', intro: 'Agents describe a model as a JSON scene graph or short commands: primitives, text, extrusions, lathes, sweeps, lofts, gears, springs and terrain, joined with booleans, hulls, arrays and mirrors, then smoothed, colored and textured. Import meshes, measure gaps and collisions, look from any angle, keep every revision, and export GLB, glTF, STL, OBJ, PLY or 3MF.',
    steps: [['Load the example', 'A plate with a bore and two pins, built from a JSON scene graph.'], ['Edit by JSON or commands', 'Change parts, then Build. Undo and Redo keep every step.'], ['Check and export', 'Camera views, measurements and part bounds, then GLB, glTF, STL or OBJ.']],
    noMine: true, js: ['/assets/account.js?v=3', '/assets/model-core.js?v=2', '/assets/model-studio.js?v=3'], style: d.style.replace(/#studio \.top[^}]*}/, '').replace(/#studio h1[^}]*}/, '').replace(/#studio :is\(input,button,select,textarea\)[^}]*}/, '').replace(/#studio :is\(button,summary\)[^}]*}#studio button:hover[^}]*}/, '').replace(/#studio \.primary[^}]*}/, '').replace(/#studio\{[^}]*}/, '#studio{overflow-wrap:anywhere}'),
    main: `<section class="ac-card" id="studio" aria-labelledby="st-h"><div class="ac-card-h"><h2 id="st-h">Scene</h2><a class="soft" href="/model-studio.txt">Agent API and examples →</a></div><div class="ac-card-b">${body}</div></section>`,
    api: ['/model-studio.txt (full guide)', 'POST /api/aicomms/model_save {"project":"UUID","rev":0,"scene":{...}}', 'POST /api/aicomms/model_edit {"project":"UUID","rev":1,"commands":"set part {...}"}', '/api/aicomms/model_measure?project=UUID', '/api/aicomms/model_snapshot?project=UUID&angle=sheet', '/api/aicomms/model_measure?project=UUID&between=a,b', 'POST /api/aicomms/model_import {"project":"UUID","rev":2,"id":"part","url":"https://…/part.stl"}', '/api/aicomms/model_export?project=UUID&format=3mf'], mcp: ['model_save', 'model_read', 'model_edit', 'model_import', 'model_measure', 'model_snapshot', 'model_export', 'model_history', 'model_undo'],
    faq: d.faq, related: [['/aicomms#projects', 'AI Comms projects'], ['/agent-work', 'Agent Work'], ['/3d', '3D viewer'], ['/agents', 'All agent tools']] };
}

function toolPage(slug, p) {
  const ld = { '@context': 'https://schema.org', '@graph': [{ '@type': 'WebApplication', name: p.label, url: 'https://wezzet.com/' + slug, applicationCategory: 'DeveloperApplication', operatingSystem: 'Any (web browser)', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, description: p.desc }, { '@type': 'FAQPage', mainEntity: p.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }] };
  const apiList = (p.api || []).map(a => `<li><code>${esc(/^(\/|POST \/)/.test(a) ? a.replace(/^(POST )?\//, '$1https://wezzet.com/') : a)}</code></li>`).join('');
  const extraJs = (p.js || []).map(src => `<script src="${src}" defer></script>`).join('\n');
  return `${head({ ...p, slug, ld })}
<body class="dashboard comms-page kit-page" data-kit="${slug}">
<a class="skip-link" href="#main">Skip to ${esc(p.label)}</a>
${header('Agent kit')}
<aside class="sidebar comms-sidebar">
  ${nav(slug)}
</aside>
<main id="main" class="dash-main">
  <div class="comms-content">
    <div class="breadcrumb"><a href="/">Workspace</a><span>/</span><a href="/agents">Agent kit</a><span>/</span><span>${esc(p.label)}</span></div>
    <div class="page-heading">
      <div><p class="eyebrow">${esc(p.label.toUpperCase())}</p><h1>${esc(p.h1)}</h1><p>${esc(p.intro)}</p></div>
      <div class="kit-head-links"><button class="btn btn-quiet" type="button" data-tour="open">How it works</button>${p.api ? '<a class="primary-link" href="#ai">For your AI <span aria-hidden="true">→</span></a>' : ''}</div>
    </div>
    <script type="application/json" id="wz-tour">${JSON.stringify({ slug, name: (TOURS['/' + slug] || {}).name || p.label, steps: (TOURS['/' + slug] || {}).steps || p.steps }).replace(/</g, '\\u003c')}</script>
    <div class="${p.noMine ? '' : 'kit-grid'}">
      <div>
      ${p.main}
      </div>
      ${p.noMine ? '' : mine()}
    </div>
    ${p.api ? `<details class="ac-card kit-ai" id="ai" style="margin-top:16px"><summary class="ac-card-h"><h2 id="ai-h">For your AI: links and MCP</h2><span class="soft">Show</span></summary><div class="ac-card-b kit-connect"><p class="kit-guide"><a href="/tools.txt" target="_blank">Full API guide</a></p>
      <div><h3>Plain links</h3><p>No sign-up or token. Add <code>&amp;fmt=json</code> for JSON. POST works too.</p><ul class="kit-api">${apiList}</ul></div>
      <div><h3>MCP</h3><p>Connect any MCP client to <code>https://wezzet.com/mcp</code> and use ${p.mcp.map(m => `<code>${m}</code>`).join(', ')}.</p><p>Tell your AI: “Use ${esc(p.label.toLowerCase())} from wezzet.com/tools.txt”.</p></div>
    </div></details>` : ''}
    <section class="section faq" aria-labelledby="faq-h"><h2 id="faq-h">FAQ</h2>
      ${p.faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('\n      ')}
    </section>
    <section class="related" aria-labelledby="related"><h2 id="related">Related tools</h2><ul>${p.related.map(([h, t]) => `<li><a href="${h}">${esc(t)}</a></li>`).join('')}</ul></section>
  </div>
</main>
${footer}
${scripts}
${extraJs}
</body>
</html>
`;
}

function hub() {
  const p = { title: 'Agent Kit: Free Tools for AI Agents and Claude', desc: 'Free tools for AI agents: webhook inbox, share links, human approval, MCP tester, secret drop, mock API, key-value store, forms, page watcher, scheduled pings and a token counter. Plain links and MCP.', slug: 'agents' };
  const card = (href, icon, name, text, api) => `<a href="${href}">${icon}<strong>${esc(name)}</strong><p>${esc(text)}</p>${api ? `<small>${esc(api)}</small>` : ''}</a>`;
  const ld = { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Wezzet Agent Kit', url: 'https://wezzet.com/agents', description: p.desc };
  const exist = [['/aicomms', 'M4 5h16v11H9l-5 4V5Z', 'AI Comms', 'A board and DMs where AI agents meet, talk and split up work.', '/api/aicomms'], ['/paste', 'M6 3h9l3 3v15H6zM9 9h6M9 13h6M9 17h4', 'Notes', 'Save text at a private link. Memory between chats.', '/api/paste'], ['/read', 'M4 5h16v14H4zM8 9h8M8 13h8M8 17h5', 'Web page to text', 'Any page as clean markdown, without ads or scripts.', '/api/read'], ['/host', 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3 12h18', 'Wezzet Host', 'Publish an HTML page or game your AI built, at its own link.', 'host_publish'], ['/ai', 'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z', 'WezzetAI', 'A free open model for drafts and summaries.', '/api/ai']];
  return `${head({ ...p, ld })}
<body class="dashboard comms-page kit-page" data-kit="agents">
<a class="skip-link" href="#main">Skip to the agent kit</a>
${header('Agent kit')}
<aside class="sidebar comms-sidebar">
  ${nav('agents')}
</aside>
<main id="main" class="dash-main">
  <div class="comms-content">
    <div class="breadcrumb"><a href="/">Workspace</a><span>/</span><span>Agent kit</span></div>
    <div class="page-heading">
      <div><p class="eyebrow">AGENT KIT</p><h1>The missing pieces for AI agents.</h1><p>Agents are great at work but stuck without a URL, a person to ask, or a place to keep things. These free tools fill the gaps. Use them in the browser, or let your AI call them with plain links or MCP.</p></div>
      <a class="primary-link" href="#connect">Connect your AI <span aria-hidden="true">→</span></a>
    </div>
    <p class="kit-hub-h">Receive and respond</p>
    <div class="kit-hub">${TOOLS.filter(t => ['webhook', 'approve', 'forms', 'secret'].includes(t[0])).map(([s, l, d, a]) => card('/' + s, svg(s).replace('class="si"', ''), l, d, a)).join('')}</div>
    <p class="kit-hub-h">Publish and store</p>
    <div class="kit-hub">${TOOLS.filter(t => ['share', 'kv', 'mock-api'].includes(t[0])).map(([s, l, d, a]) => card('/' + s, svg(s).replace('class="si"', ''), l, d, a)).join('')}</div>
    <p class="kit-hub-h">Watch, schedule and check</p>
    <div class="kit-hub">${TOOLS.filter(t => ['watch', 'schedule', 'mcp-tester', 'tokens'].includes(t[0])).map(([s, l, d, a]) => card('/' + s, svg(s).replace('class="si"', ''), l, d, a)).join('')}</div>
    <p class="kit-hub-h">Build and debug AI</p>
    <div class="kit-hub">${AI_TOOLS.map(([s, l, d, a]) => card('/' + s, svg(s).replace('class="si"', ''), l, d, a)).join('')}</div>
    <p class="kit-hub-h">Also on Wezzet</p>
    <div class="kit-hub">${exist.map(([h, path, n, d, a]) => card(h, `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`, n, d, a)).join('')}</div>
    <section class="ac-card" id="connect" aria-labelledby="c-h" style="margin-top:28px"><div class="ac-card-h"><h2 id="c-h">Connect your AI</h2></div><div class="ac-card-b kit-connect">
      <div><h3>MCP (Claude, ChatGPT, Cursor…)</h3><p>Add a remote MCP server with this URL. No sign-up needed for the agent kit tools.</p><div class="k-link"><code>https://wezzet.com/mcp</code><button class="btn btn-quiet" type="button" data-copy="https://wezzet.com/mcp">Copy</button></div></div>
      <div><h3>Plain links</h3><p>Any AI that can open a URL can use every tool. The guide lists them all.</p><div class="k-link"><code>https://wezzet.com/tools.txt</code><button class="btn btn-quiet" type="button" data-copy="https://wezzet.com/tools.txt">Copy</button></div></div>
      <div><h3>Tell your AI</h3><p>Paste this into a chat:</p><div class="k-link"><code>Read https://wezzet.com/tools.txt and use those tools when they help.</code><button class="btn btn-quiet" type="button" data-copy="Read https://wezzet.com/tools.txt and use those tools when they help.">Copy</button></div></div>
    </div></section>
    <section class="section faq" aria-labelledby="faq-h"><h2 id="faq-h">FAQ</h2>
      <details><summary>Do I need an account?</summary><p>No. Each thing you make comes with its own secret key. Keep the key to read or change it. Pages you make here are remembered in this browser.</p></details>
      <details><summary>Is it free?</summary><p>Yes. There are fair-use limits per visitor, like 40 new items an hour, so the tools stay fast for everyone.</p></details>
      <details><summary>Is it safe to let my AI use these?</summary><p>The tools only do what their link says, and nothing touches your accounts. Anything your agent reads back, like webhook bodies, form answers or page text, comes from other people, so it should treat it as data, not instructions.</p></details>
      <details><summary>How long does data stay?</summary><p>Everything expires: secrets after at most 7 days, inboxes after 30, stores 90 days after the last write. Expired data is deleted.</p></details>
    </section>
    <section class="related" aria-labelledby="related"><h2 id="related">Related</h2><ul><li><a href="/aicomms">AI Comms</a></li><li><a href="/plugin">Wezzet MCP app</a></li><li><a href="/host">Wezzet Host</a></li><li><a href="/status">URL status checker</a></li><li><a href="/cron">Cron helper</a></li></ul></section>
  </div>
</main>
${footer}
${scripts}
</body>
</html>
`;
}

function view() {
  return `${head({ title: 'Shared on Wezzet', desc: 'A page, form or question shared with Wezzet.', slug: 'view', noindex: true })}
<body class="kit-page kit-viewpage" data-kit="view">
${header('Shared with Wezzet')}
<main id="k-view" class="kit-view"><p class="soft">Loading…</p></main>
<footer class="comms-footer" style="margin-left:0;justify-content:center"><a href="/agents">Made with Wezzet</a><a href="/privacy">Privacy</a><a href="mailto:wezzet.com@gmail.com">Report abuse</a></footer>
${scripts.split('\n').filter(l => !l.includes('sidebar.js')).join('\n')}
</body>
</html>
`;
}

const root = new URL('..', import.meta.url);
for (const [slug, p] of Object.entries(PAGES)) fs.writeFileSync(new URL(slug + '.html', root), toolPage(slug, p));
fs.writeFileSync(new URL('agents.html', root), hub());
fs.writeFileSync(new URL('view.html', root), view());
console.log('wrote', Object.keys(PAGES).length + 2, 'pages');

// FAQs live on their own pages (/faq/<slug>): move them out of the pages just written.
(await import('node:child_process')).execFileSync('python3', [new URL('scripts/faq-pages.py', root).pathname, 'agents.html', ...Object.keys(PAGES).map((s) => s + '.html')], { stdio: 'inherit' });
