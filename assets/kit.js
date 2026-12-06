/* Wezzet agent kit pages: webhook inbox, share, ask a human, MCP tester, secret drop, mock API, KV store, forms, page watcher, schedules, tokens, and the public viewer. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const B = location.origin;
  const el = (tag, attrs = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kids.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c)));
    return e;
  };
  const api = async (path, body, method) => {
    const u = path + (path.includes('?') ? '&' : '?') + 'fmt=json';
    const r = await fetch(u, body ? { method: method || 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {});
    let j; try { j = await r.json(); } catch { j = { error: 'unexpected reply (' + r.status + ')' }; }
    if (!r.ok && !j.error) j.error = 'HTTP ' + r.status;
    j._status = r.status; return j;
  };
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem('wz-kit-' + k) || '[]'); } catch { return []; } },
    set(k, v) { try { localStorage.setItem('wz-kit-' + k, JSON.stringify(v.slice(0, 30))); } catch {} },
    add(k, item) { this.set(k, [item, ...this.get(k).filter(x => x.id !== item.id)]); },
    del(k, id) { this.set(k, this.get(k).filter(x => x.id !== id)); },
  };
  const ago = t => { const s = (Date.now() - new Date(t)) / 1000; return s < 60 ? 'just now' : s < 3600 ? Math.floor(s / 60) + ' min ago' : s < 86400 ? Math.floor(s / 3600) + ' h ago' : new Date(t).toLocaleDateString(); };
  const when = t => t ? new Date(t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '';
  const msg = (box, text, bad) => { if (!box) return; box.hidden = !text; box.textContent = text || ''; box.classList.toggle('bad', !!bad); };
  async function copy(text, btn) {
    try { await navigator.clipboard.writeText(text); } catch { const t = el('textarea', {}, text); document.body.append(t); t.select(); document.execCommand('copy'); t.remove(); }
    if (btn) { const o = btn.textContent; btn.textContent = 'Copied'; setTimeout(() => (btn.textContent = o), 1200); }
  }
  const linkRow = (label, value, open = true) => el('div', { class: 'k-link' },
    el('span', { class: 'k-link-l', text: label }),
    el('code', { text: value }),
    el('button', { class: 'btn btn-quiet', type: 'button', onclick: e => copy(value, e.currentTarget) }, 'Copy'),
    open && /^https?:/.test(value) ? el('a', { class: 'btn btn-quiet', href: value, target: '_blank', rel: 'noopener' }, 'Open') : null);
  const secretRow = (label, value) => el('div', { class: 'k-link' }, el('span', { class: 'k-link-l', text: label }), el('code', { class: 'k-secret', text: value }), el('button', { class: 'btn btn-quiet', type: 'button', onclick: e => copy(value, e.currentTarget) }, 'Copy'));
  const hashItem = () => { const m = location.hash.match(/^#([a-z0-9]{8,24})\.([A-Za-z0-9_-]{10,80})$/); return m ? { id: m[1], key: m[2] } : null; };
  const pretty = s => { try { return JSON.stringify(JSON.parse(s), null, 2); } catch { return s; } };
  // My items on this device (ids + keys stay in this browser only).
  function mineList(kind, render, onOpen) {
    const ul = $('#k-mine'); if (!ul) return () => {};
    const draw = () => {
      const items = store.get(kind); ul.replaceChildren();
      $('#k-mine-n') && ($('#k-mine-n').textContent = items.length ? items.length + ' saved in this browser' : '');
      if (!items.length) { ul.append(el('li', { class: 'k-empty' }, 'Nothing yet. What you make here is listed on this device only.')); return; }
      for (const it of items) ul.append(el('li', { class: 'click', onclick: e => { if (!e.target.closest('button')) onOpen(it); } },
        el('div', { class: 'k-mine-i' }, el('b', { text: it.label || it.id }), el('span', { class: 'soft', text: (render ? render(it) : '') + ' · ' + ago(it.at) })),
        el('button', { class: 'btn btn-quiet', type: 'button', onclick: () => { if (confirm('Forget this on this device? (It stays online until it expires.)')) { store.del(kind, it.id); draw(); } } }, 'Forget')));
    };
    draw(); return draw;
  }

  // ---------- Markdown (safe subset) for share views ----------
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function inline(s) {
    const codes = [];
    s = esc(s).replace(/`([^`]+)`/g, (m, c) => { codes.push('<code>' + c + '</code>'); return '\u0000' + (codes.length - 1) + '\u0000'; });
    s = s.replace(/!\[([^\]]*)\]\((https?:[^)\s]+)\)/g, '<img src="$2" alt="$1" loading="lazy">')
      .replace(/\[([^\]]+)\]\(((?:https?:|mailto:)[^)\s]+)\)/g, '<a href="$2" rel="noopener nofollow ugc" target="_blank">$1</a>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>').replace(/~~([^~]+)~~/g, '<del>$1</del>')
      .replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, '$1<a href="$2" rel="noopener nofollow ugc" target="_blank">$2</a>');
    return s.replace(/\u0000(\d+)\u0000/g, (m, i) => codes[i]);
  }
  function md(src) {
    const lines = src.replace(/\r\n/g, '\n').split('\n'), out = []; let i = 0;
    const isTable = j => /^\s*\|.*\|\s*$/.test(lines[j] || '') && /^\s*\|?\s*:?-{2,}/.test(lines[j + 1] || '');
    while (i < lines.length) {
      const l = lines[i];
      if (/^```/.test(l)) { const buf = []; i++; while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]); i++; out.push('<pre><code>' + esc(buf.join('\n')) + '</code></pre>'); continue; }
      let m;
      if ((m = l.match(/^(#{1,6})\s+(.*)$/))) { out.push('<h' + m[1].length + '>' + inline(m[2]) + '</h' + m[1].length + '>'); i++; continue; }
      if (/^\s*([-*_])\s*\1\s*\1[\s\-*_]*$/.test(l)) { out.push('<hr>'); i++; continue; }
      if (isTable(i)) {
        const row = s => s.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
        const head = row(lines[i]); i += 2; const body = [];
        while (i < lines.length && /^\s*\|/.test(lines[i])) body.push(row(lines[i++]));
        out.push('<div class="k-tablewrap"><table><thead><tr>' + head.map(c => '<th>' + inline(c) + '</th>').join('') + '</tr></thead><tbody>' + body.map(r => '<tr>' + r.map(c => '<td>' + inline(c) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>'); continue;
      }
      if (/^>\s?/.test(l)) { const buf = []; while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, '')); out.push('<blockquote>' + md(buf.join('\n')) + '</blockquote>'); continue; }
      if ((m = l.match(/^\s*([-*+]|\d+[.)])\s+/))) {
        const ol = /\d/.test(m[1]), items = [];
        while (i < lines.length && /^\s*([-*+]|\d+[.)])\s+/.test(lines[i])) { let t = lines[i++].replace(/^\s*([-*+]|\d+[.)])\s+/, ''); const cb = t.match(/^\[([ xX])\]\s+/); items.push(cb ? '<input type="checkbox" disabled' + (cb[1] !== ' ' ? ' checked' : '') + '> ' + inline(t.slice(cb[0].length)) : inline(t)); }
        out.push((ol ? '<ol>' : '<ul>') + items.map(x => '<li>' + x + '</li>').join('') + (ol ? '</ol>' : '</ul>')); continue;
      }
      if (!l.trim()) { i++; continue; }
      const buf = []; while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|```|>|\s*([-*+]|\d+[.)])\s)/.test(lines[i]) && !isTable(i)) buf.push(lines[i++]);
      out.push('<p>' + buf.map(inline).join('<br>') + '</p>');
    }
    return out.join('\n');
  }
  function csvTable(text) {
    const head = text.slice(0, 2000), d = [',', ';', '\t', '|'].sort((a, b) => head.split(b).length - head.split(a).length)[0];
    const rows = []; let row = [], f = '', q = false;
    for (let i = 0; i < text.length && rows.length < 5000; i++) {
      const c = text[i];
      if (q) { if (c === '"' && text[i + 1] === '"') { f += '"'; i++; } else if (c === '"') q = false; else f += c; }
      else if (c === '"') q = true; else if (c === d) { row.push(f); f = ''; } else if (c === '\n') { row.push(f.replace(/\r$/, '')); rows.push(row); row = []; f = ''; } else f += c;
    }
    if (f || row.length) { row.push(f); rows.push(row); }
    const t = el('table'), th = el('thead'), tb = el('tbody');
    th.append(el('tr', {}, (rows[0] || []).map(c => el('th', { text: c }))));
    for (const r of rows.slice(1)) tb.append(el('tr', {}, r.map(c => el('td', { text: c }))));
    t.append(th, tb); return el('div', { class: 'k-tablewrap' }, t);
  }

  const kit = document.body.dataset.kit;
  const P = {};

  // ---------- Webhook inbox ----------
  P.webhook = () => {
    const box = $('#k-inbox'), list = $('#k-reqs'), detail = $('#k-req'), info = $('#k-msg');
    let cur = null, since = 0, rows = [], loop = 0;
    const open = it => { cur = it; since = 0; rows = []; location.hash = it.id + '.' + it.key; show(); poll(++loop); };
    function show() {
      box.replaceChildren(); list.replaceChildren(); detail.replaceChildren(el('p', { class: 'k-empty' }, 'Requests show up here the moment they arrive.'));
      $('#k-live').hidden = !cur; if (!cur) return;
      const url = B + '/h/' + cur.id;
      box.append(linkRow('Send to', url), secretRow('Read key', cur.key),
        el('div', { class: 'k-try' }, el('span', { class: 'soft' }, 'Try it:'), el('code', { text: "curl -X POST " + url + " -H 'content-type: application/json' -d '{\"hello\":\"world\"}'" })),
        el('div', { class: 'btn-row' }, el('button', { class: 'btn btn-quiet', type: 'button', onclick: () => fetch(url + '/test', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ test: true, from: 'wezzet.com/webhook', at: new Date().toISOString() }) }) }, 'Send a test request'),
          el('button', { class: 'btn btn-quiet', type: 'button', onclick: async () => { if (!confirm('Delete this inbox and all its requests?')) return; await api('/api/hook/delete?id=' + cur.id + '&key=' + cur.key); store.del('hook', cur.id); cur = null; history.replaceState(null, '', location.pathname); show(); draw(); } }, 'Delete inbox')));
      list.append(el('li', { class: 'k-empty' }, 'Waiting for the first request…'));
    }
    function addRows(nw) {
      if (!nw.length) return;
      if (!rows.length) list.replaceChildren();
      rows.push(...nw);
      for (const r of nw) {
        const li = el('li', { class: 'click', onclick: () => pick(r, li) }, el('span', { class: 'k-method k-m-' + r.method.toLowerCase(), text: r.method }), el('span', { class: 'k-path', text: r.path }), el('span', { class: 'soft', text: new Date(r.at).toLocaleTimeString() }));
        list.prepend(li);
        if (rows.length === nw.length && r === nw[nw.length - 1]) pick(r, li);
      }
      $('#k-count').textContent = rows.length + ' request' + (rows.length === 1 ? '' : 's');
    }
    function pick(r, li) {
      $$('li.on', list).forEach(x => x.classList.remove('on')); li.classList.add('on');
      detail.replaceChildren(el('h3', {}, r.method + ' ' + r.path), el('p', { class: 'soft' }, when(r.at) + ' · #' + r.id),
        el('h4', {}, 'Headers'), el('pre', { text: Object.entries(r.headers || {}).map(([k, v]) => k + ': ' + v).join('\n') }),
        el('h4', {}, 'Body'), r.body ? el('pre', { text: pretty(r.body) }) : el('p', { class: 'soft' }, '(empty)'),
        el('div', { class: 'btn-row' }, el('button', { class: 'btn btn-quiet', type: 'button', onclick: e => copy(r.body || '', e.currentTarget) }, 'Copy body'), el('button', { class: 'btn btn-quiet', type: 'button', onclick: e => copy(JSON.stringify(r, null, 2), e.currentTarget) }, 'Copy as JSON')));
    }
    async function poll(n) {
      while (cur && n === loop) {
        if (document.hidden) { await new Promise(r => setTimeout(r, 3000)); continue; }
        const j = await api('/api/hook/' + cur.id + '?key=' + cur.key + '&since=' + since + '&wait=20').catch(() => null);
        if (n !== loop) return;
        if (!j || j.error) { if (j && j._status === 404) { msg(info, 'This inbox has expired or was deleted.', true); store.del('hook', cur.id); cur = null; show(); draw(); return; } await new Promise(r => setTimeout(r, 5000)); continue; }
        since = j.last || since; addRows(j.requests || []);
      }
    }
    $('#k-new').onclick = async () => {
      const j = await api('/api/hook/new?days=' + $('#k-days').value);
      if (j.error) return msg(info, j.error, true); msg(info, '');
      const it = { id: j.id, key: j.key, at: new Date().toISOString(), label: 'Inbox ' + j.id.slice(0, 6), days: j.days };
      store.add('hook', it); draw(); open(it);
    };
    const draw = mineList('hook', it => B.replace(/^https?:\/\//, '') + '/h/' + it.id, open);
    const h = hashItem(); if (h) open({ ...h, label: 'Inbox ' + h.id.slice(0, 6), at: new Date().toISOString() }); else show();
  };

  // ---------- Share ----------
  P.share = () => {
    const kind = $('#k-kind'), text = $('#k-text'), file = $('#k-file'), info = $('#k-msg'), res = $('#k-result');
    let img = '';
    const sync = () => { const im = kind.value === 'image'; $('#k-textwrap').hidden = im; $('#k-filewrap').hidden = !im; };
    kind.onchange = sync; sync();
    file.onchange = () => { const f = file.files[0]; if (!f) return; if (f.size > 1.5e6) { msg(info, 'Images up to 1.5 MB.', true); file.value = ''; return; } const r = new FileReader(); r.onload = () => { img = r.result; $('#k-preview').replaceChildren(el('img', { src: img, alt: '' })); }; r.readAsDataURL(f); };
    $('#k-form').onsubmit = async e => {
      e.preventDefault(); msg(info, '');
      const body = { kind: kind.value, title: $('#k-title').value, days: $('#k-days').value, text: kind.value === 'image' ? img : text.value };
      if (!body.text) return msg(info, kind.value === 'image' ? 'Choose an image.' : 'Paste something to share.', true);
      const btn = e.submitter; btn.disabled = true; const j = await api('/api/share/new', body); btn.disabled = false;
      if (j.error) return msg(info, j.error, true);
      store.add('share', { id: j.id, key: j.key, at: new Date().toISOString(), label: body.title || ('Share ' + j.id.slice(0, 6)), kind: body.kind });
      done(j.id, j.key); draw();
    };
    function done(id, key) {
      res.hidden = false;
      res.replaceChildren(el('h3', {}, 'Your link is live'), linkRow('Public link', B + '/s/' + id), linkRow('Raw', B + '/api/share/' + id), secretRow('Edit key', key),
        el('div', { class: 'btn-row' }, el('button', { class: 'btn btn-quiet', type: 'button', onclick: async () => { if (!confirm('Delete this link?')) return; const j = await api('/api/share/delete?id=' + id + '&key=' + key); if (!j.error) { store.del('share', id); draw(); res.hidden = true; msg(info, 'Deleted.'); } else msg(info, j.error, true); } }, 'Delete link')));
      res.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    const draw = mineList('share', it => (it.kind || 'md').toUpperCase(), it => done(it.id, it.key));
  };

  // ---------- Ask a human ----------
  P.approve = () => {
    const info = $('#k-msg'), res = $('#k-result'); let loop = 0;
    $('#k-form').onsubmit = async e => {
      e.preventDefault(); msg(info, '');
      const j = await api('/api/ask/new', { q: $('#k-q').value, options: $('#k-opts').value, context: $('#k-ctx').value, comment: $('#k-note').checked ? '1' : '0', days: $('#k-days').value, notify: $('#k-notify').value.trim() || undefined });
      if (j.error) return msg(info, j.error, true);
      const it = { id: j.id, key: j.key, at: new Date().toISOString(), label: $('#k-q').value.slice(0, 80) };
      store.add('ask', it); draw(); open(it);
    };
    async function open(it) {
      location.hash = it.id + '.' + it.key;
      res.hidden = false; const st = el('div', { class: 'k-status' }, 'Checking…');
      res.replaceChildren(el('h3', {}, it.label || 'Your question'), linkRow('Send this to the person', B + '/a/' + it.id), linkRow('Agent check URL', B + '/api/ask/' + it.id + '?key=' + it.key + '&wait=25', false), st);
      const n = ++loop;
      for (;;) {
        const j = await api('/api/ask/' + it.id + '?key=' + it.key + '&wait=20').catch(() => null);
        if (n !== loop) return;
        if (!j || j.error) { st.textContent = j?._status === 404 ? 'This question has expired.' : 'Could not check. Retrying…'; if (j?._status === 404) return; await new Promise(r => setTimeout(r, 5000)); continue; }
        if (j.status === 'answered') { st.className = 'k-status ok'; st.replaceChildren(el('b', {}, 'Answered: ' + j.answer), j.note ? el('p', { text: 'Note: ' + j.note }) : '', el('span', { class: 'soft', text: when(j.answered_at) })); it.answer = j.answer; store.add('ask', it); draw(); return; }
        st.className = 'k-status'; st.replaceChildren(el('span', { class: 'k-dot' }), 'Waiting for an answer. This updates by itself.');
      }
    }
    const draw = mineList('ask', it => it.answer ? 'Answered: ' + it.answer : 'Waiting', open);
    const h = hashItem(); if (h) open({ ...h, label: 'Your question', at: new Date().toISOString() });
  };

  // ---------- MCP tester ----------
  P['mcp-tester'] = () => {
    const info = $('#k-msg'), out = $('#k-result'); let last = null;
    const q = new URLSearchParams(location.search); if (q.get('url')) $('#k-url').value = q.get('url');
    $('#k-form').onsubmit = async e => {
      e.preventDefault(); msg(info, ''); out.hidden = false; out.replaceChildren(el('p', { class: 'k-status' }, el('span', { class: 'k-dot' }), 'Connecting…'));
      const url = $('#k-url').value.trim(); if (!url) return;
      const j = await api('/api/mcp-test', { url, auth: $('#k-token').value.trim() || undefined });
      last = { url, j }; render(j);
    };
    function render(j) {
      out.replaceChildren();
      if (j.error && !j.steps) { out.append(el('div', { class: 'k-status bad' }, j.error)); return; }
      if (!j.ok) { out.append(el('div', { class: 'k-status bad' }, el('b', {}, 'Not working'), el('p', { text: j.error }), j.oauth_metadata ? el('p', {}, 'OAuth metadata: ', el('code', { text: j.oauth_metadata })) : '', el('p', { class: 'soft' }, 'If the server takes an API key, put it in Bearer token and test again.'))); return; }
      out.append(el('div', { class: 'k-status ok' }, el('b', {}, 'Working'), ' · ', (j.server.title || j.server.name || 'Unnamed server') + ' ' + (j.server.version || '')),
        el('div', { class: 'ac-tiles' }, [['Tools', j.tools.length], ['Prompts', j.prompts ? j.prompts.length : '—'], ['Resources', j.resources ? j.resources.length : '—'], ['Protocol', j.protocol], ['Total time', j.total_ms + ' ms']].map(([a, b]) => el('div', { class: 'ac-tile' }, el('b', { text: b }), el('span', { text: a })))),
        el('p', { class: 'soft' }, j.transport + (j.session ? ' · uses a session id' : '') + ' · ' + j.steps.map(s => s.step + ' ' + (s.error ? '✗' : s.status) + ' ' + s.ms + ' ms').join(' · ')),
        j.instructions ? el('details', {}, el('summary', {}, 'Server instructions'), el('pre', { text: j.instructions })) : '');
      const tl = el('div', { class: 'k-tools' });
      for (const t of j.tools) {
        const p = t.inputSchema?.properties || {}, req = t.inputSchema?.required || [];
        tl.append(el('details', { class: 'k-tool' }, el('summary', {}, el('b', { text: t.name }), el('span', { class: 'soft', text: ' (' + Object.keys(p).map(k => k + (req.includes(k) ? '*' : '')).join(', ') + ')' }), t.annotations?.readOnlyHint ? el('span', { class: 'k-tag', text: 'read-only' }) : '', t.annotations?.destructiveHint ? el('span', { class: 'k-tag bad', text: 'destructive' }) : ''),
          t.description ? el('p', { text: t.description }) : '', el('pre', { text: JSON.stringify(t.inputSchema || {}, null, 2) })));
      }
      out.append(el('h3', {}, 'Tools'), j.tools.length ? tl : el('p', { class: 'soft' }, 'This server lists no tools.'));
      if (j.tools.length) {
        const sel = el('select', { 'aria-label': 'Tool' }, j.tools.map(t => el('option', { value: t.name, text: t.name })));
        const args = el('textarea', { rows: 4, class: 'mono', 'aria-label': 'Arguments (JSON)', spellcheck: 'false' }, '{}');
        const res = el('pre', { hidden: true });
        const fill = () => { const t = j.tools.find(x => x.name === sel.value), o = {}; for (const [k, s] of Object.entries(t?.inputSchema?.properties || {})) if ((t.inputSchema.required || []).includes(k)) o[k] = s.type === 'integer' || s.type === 'number' ? 0 : s.type === 'boolean' ? false : s.type === 'array' ? [] : s.type === 'object' ? {} : ''; args.value = JSON.stringify(o, null, 2); };
        sel.onchange = fill; fill();
        out.append(el('h3', {}, 'Try a tool'), el('p', { class: 'soft' }, 'Runs the tool for real on that server. Only call tools you trust.'), el('div', { class: 'k-row' }, sel), args,
          el('div', { class: 'btn-row' }, el('button', { class: 'btn', type: 'button', onclick: async e => { let a; try { a = JSON.stringify(JSON.parse(args.value)); } catch { res.hidden = false; res.textContent = 'Arguments must be JSON.'; return; } e.target.disabled = true; res.hidden = false; res.textContent = 'Running…'; const r = await api('/api/mcp-test', { url: last.url, auth: $('#k-token').value.trim() || undefined, call: sel.value, args: a }); e.target.disabled = false; res.textContent = r.call ? JSON.stringify(r.call.result ?? r.call.error, null, 2) : (r.error || 'No result'); } }, 'Call tool')), res);
      }
    }
  };

  // ---------- Secret drop ----------
  P.secret = () => {
    const info = $('#k-msg');
    const b64u = u8 => { let s = ''; for (const c of u8) s += String.fromCharCode(c); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
    const unb = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    const m = location.hash.match(/^#([a-z0-9]{16})\.([A-Za-z0-9_-]{43})$/);
    if (m) {
      $('#k-make').hidden = true; const v = $('#k-view'); v.hidden = false;
      api('/api/secret/' + m[1] + '/exists').then(j => { if (!j.available) { $('#k-reveal').hidden = true; $('#k-vmsg').textContent = 'This secret was already opened, deleted or has expired. Ask the sender for a new link.'; } else $('#k-vmsg').textContent = 'Someone sent you a secret. It can be opened once: after you reveal it, the link stops working. Copy it somewhere safe.' + (j.expires ? ' Expires ' + when(j.expires) + '.' : ''); });
      $('#k-reveal').onclick = async () => {
        $('#k-reveal').disabled = true;
        const j = await api('/api/secret/' + m[1]);
        if (j.error) { $('#k-vmsg').textContent = j.error; return; }
        try {
          const buf = unb(j.ct), key = await crypto.subtle.importKey('raw', unb(m[2]), 'AES-GCM', false, ['decrypt']);
          const t = new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.subarray(0, 12) }, key, buf.subarray(12)));
          $('#k-reveal').hidden = true; $('#k-vmsg').textContent = 'Deleted from Wezzet. This is the only copy now.';
          $('#k-plain').hidden = false; $('#k-plain-t').value = t; $('#k-copy').onclick = e => copy(t, e.currentTarget);
          history.replaceState(null, '', location.pathname);
        } catch { $('#k-vmsg').textContent = 'The link is damaged (wrong key), so it cannot be decrypted. It has been deleted.'; }
      };
      return;
    }
    $('#k-form').onsubmit = async e => {
      e.preventDefault(); msg(info, '');
      const text = $('#k-text').value; if (!text) return msg(info, 'Type or paste the secret.', true);
      const raw = crypto.getRandomValues(new Uint8Array(32)), iv = crypto.getRandomValues(new Uint8Array(12));
      const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt']);
      const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(text)));
      const buf = new Uint8Array(12 + c.length); buf.set(iv); buf.set(c, 12);
      const j = await api('/api/secret/new', { ct: b64u(buf), hours: $('#k-hours').value });
      if (j.error) return msg(info, j.error, true);
      $('#k-text').value = '';
      const link = B + '/secret#' + j.id + '.' + b64u(raw);
      const res = $('#k-result'); res.hidden = false;
      res.replaceChildren(el('h3', {}, 'One-time link ready'), linkRow('Send this link', link, false), el('p', { class: 'soft' }, 'It works once and expires in ' + j.hours + ' hours. Send it over a different channel than the username, if you can.'),
        el('div', { class: 'btn-row' }, el('button', { class: 'btn btn-quiet', type: 'button', onclick: async () => { const d = await api('/api/secret/delete?id=' + j.id + '&key=' + j.delete_key); msg(info, d.error ? d.error : 'Deleted. The link no longer works.', !!d.error); if (!d.error) res.hidden = true; } }, 'Delete it now')));
    };
  };

  // ---------- Mock API ----------
  P['mock-api'] = () => {
    const ed = $('#k-routes'), info = $('#k-msg'), res = $('#k-result'); let cur = null;
    const TPL = { 'GET /users': [{ id: 1, name: 'Ada' }, { id: 2, name: 'Linus' }], 'GET /users/:id': { id: '{{id}}', name: 'User {{id}}' }, 'POST /users': { status: 201, body: { ok: true, id: 3 } }, 'GET /slow': { delay: 1500, body: { ok: true } }, 'GET /error': { status: 500, body: { error: 'Something broke' } } };
    if (!ed.value) ed.value = JSON.stringify(TPL, null, 2);
    const open = async it => {
      cur = it; location.hash = it.id + '.' + it.key;
      const j = await api('/api/mock/' + it.id + '?key=' + it.key);
      if (j.error) { msg(info, j.error, true); if (j._status === 404) { store.del('mock', it.id); draw(); } return; }
      ed.value = JSON.stringify(j.routes, null, 2); shown();
    };
    function shown() {
      $('#k-save').textContent = cur ? 'Save changes' : 'Create mock API';
      res.hidden = !cur; if (!cur) return;
      const base = B + '/m/' + cur.id;
      res.replaceChildren(linkRow('Base URL', base), secretRow('Edit key', cur.key),
        el('div', { class: 'btn-row' }, el('button', { class: 'btn btn-quiet', type: 'button', onclick: () => { cur = null; history.replaceState(null, '', location.pathname); ed.value = JSON.stringify(TPL, null, 2); shown(); } }, 'Start a new one'),
          el('button', { class: 'btn btn-quiet', type: 'button', onclick: async () => { if (!confirm('Delete this mock API?')) return; await api('/api/mock/delete?id=' + cur.id + '&key=' + cur.key); store.del('mock', cur.id); cur = null; history.replaceState(null, '', location.pathname); shown(); draw(); } }, 'Delete')));
      $('#k-tester').hidden = false;
    }
    $('#k-save').onclick = async () => {
      let routes; try { routes = JSON.parse(ed.value); } catch (e) { return msg(info, 'That is not valid JSON: ' + e.message, true); }
      const j = await api('/api/mock/new', cur ? { id: cur.id, key: cur.key, routes } : { routes });
      if (j.error) return msg(info, j.error, true);
      msg(info, cur ? 'Saved. Changes show within 20 seconds.' : 'Your mock API is live.');
      if (!cur) { cur = { id: j.id, key: j.key, at: new Date().toISOString(), label: 'Mock ' + j.id.slice(0, 6) }; store.add('mock', cur); location.hash = cur.id + '.' + cur.key; draw(); }
      shown();
    };
    $('#k-format').onclick = () => { try { ed.value = JSON.stringify(JSON.parse(ed.value), null, 2); msg(info, ''); } catch (e) { msg(info, 'Not valid JSON: ' + e.message, true); } };
    $('#k-send').onclick = async () => {
      if (!cur) return; const out = $('#k-tout'); out.hidden = false; out.textContent = 'Sending…';
      const t0 = performance.now(), method = $('#k-method').value;
      const r = await fetch(B + '/m/' + cur.id + '/' + $('#k-path').value.replace(/^\/+/, ''), { method, headers: method === 'GET' ? {} : { 'content-type': 'application/json' }, body: method === 'GET' ? undefined : '{}' });
      out.textContent = r.status + ' ' + r.statusText + ' · ' + Math.round(performance.now() - t0) + ' ms\n\n' + pretty(await r.text());
    };
    const draw = mineList('mock', it => B.replace(/^https?:\/\//, '') + '/m/' + it.id, open);
    const h = hashItem(); if (h) open({ ...h, at: new Date().toISOString() }); else shown();
  };

  // ---------- Key-value store ----------
  P.kv = () => {
    const info = $('#k-msg'), area = $('#k-store'); let cur = null;
    const open = async it => {
      cur = it; location.hash = it.id + '.' + it.key; area.hidden = false;
      $('#k-api').replaceChildren(linkRow('Store id', it.id, false), secretRow('Key', it.key),
        linkRow('Set', B + '/api/kv/set?id=' + it.id + '&key=' + it.key + '&k=NAME&v=VALUE', false), linkRow('Get', B + '/api/kv/' + it.id + '/NAME' + (it.public ? '' : '?key=' + it.key), false));
      await refresh();
    };
    async function refresh() {
      const j = await api('/api/kv/list?id=' + cur.id + '&key=' + cur.key + '&values=1');
      const tb = $('#k-rows'); tb.replaceChildren();
      if (j.error) { msg(info, j.error, true); if (j._status === 404) { store.del('kv', cur.id); draw(); area.hidden = true; } return; }
      $('#k-kvn').textContent = j.count + ' of 1000 keys' + (j.public ? ' · public reads' : ' · private');
      if (!j.keys.length) tb.append(el('tr', {}, el('td', { colspan: 3, class: 'k-empty' }, 'No keys yet. Add one below, or let your agent write some.')));
      for (const k of j.keys) tb.append(el('tr', {}, el('td', {}, el('code', { text: k.k })), el('td', { class: 'k-val', text: (j.values?.[k.k] ?? '').slice(0, 300) }),
        el('td', {}, el('button', { class: 'btn btn-quiet', type: 'button', onclick: () => { $('#k-k').value = k.k; $('#k-v').value = j.values?.[k.k] ?? ''; $('#k-v').focus(); } }, 'Edit'), ' ',
          el('button', { class: 'btn btn-quiet', type: 'button', onclick: async () => { await api('/api/kv/del?id=' + cur.id + '&key=' + cur.key + '&k=' + encodeURIComponent(k.k)); refresh(); } }, 'Delete'))));
    }
    $('#k-new').onclick = async () => {
      const j = await api('/api/kv/new?public=' + ($('#k-public').checked ? 1 : 0));
      if (j.error) return msg(info, j.error, true); msg(info, '');
      const it = { id: j.id, key: j.key, public: j.public, at: new Date().toISOString(), label: 'Store ' + j.id.slice(0, 6) };
      store.add('kv', it); draw(); open(it);
    };
    $('#k-setform').onsubmit = async e => {
      e.preventDefault(); if (!cur) return;
      const j = await api('/api/kv/set', { id: cur.id, key: cur.key, k: $('#k-k').value, v: $('#k-v').value });
      if (j.error) return msg(info, j.error, true); msg(info, ''); $('#k-k').value = ''; $('#k-v').value = ''; refresh();
    };
    $('#k-refresh').onclick = () => cur && refresh();
    const draw = mineList('kv', it => it.public ? 'public reads' : 'private', open);
    const h = hashItem(); if (h) open({ ...h, at: new Date().toISOString() });
  };

  // ---------- Forms ----------
  P.forms = () => {
    const info = $('#k-msg'), fl = $('#k-fields');
    const TYPES = [['text', 'Short text'], ['long', 'Long text'], ['email', 'Email'], ['number', 'Number'], ['choice', 'Pick one'], ['multi', 'Pick several'], ['date', 'Date'], ['yesno', 'Yes / No']];
    const addField = (f = {}) => {
      const opts = el('input', { type: 'text', placeholder: 'Options, comma separated', value: (f.options || []).join(', '), 'aria-label': 'Options' });
      const type = el('select', { 'aria-label': 'Field type' }, TYPES.map(([v, t]) => el('option', { value: v, text: t, selected: f.type === v })));
      const sync = () => { opts.hidden = !['choice', 'multi'].includes(type.value); }; type.onchange = sync; sync();
      const row = el('div', { class: 'k-field' }, el('input', { type: 'text', placeholder: 'Question', value: f.label || '', 'aria-label': 'Question', class: 'k-flabel' }), type,
        el('label', { class: 'check' }, el('input', { type: 'checkbox', checked: !!f.required }), 'Required'),
        el('button', { class: 'btn btn-quiet', type: 'button', 'aria-label': 'Remove field', onclick: () => row.remove() }, '✕'), opts);
      fl.append(row);
    };
    [{ label: 'Name', required: true }, { label: 'Email', type: 'email' }, { label: 'How did it go?', type: 'choice', options: ['Great', 'OK', 'Not good'] }, { label: 'Anything else?', type: 'long' }].forEach(addField);
    $('#k-add').onclick = () => addField();
    $('#k-form').onsubmit = async e => {
      e.preventDefault(); msg(info, '');
      const fields = $$('.k-field', fl).map(r => ({ label: $('.k-flabel', r).value.trim(), type: $('select', r).value, required: $('input[type=checkbox]', r).checked, options: $('input[placeholder^=Options]', r).value.split(',').map(s => s.trim()).filter(Boolean) })).filter(f => f.label);
      const j = await api('/api/form/new', { title: $('#k-title').value, intro: $('#k-intro').value, fields, days: $('#k-days').value, notify: $('#k-notify').value.trim() || undefined });
      if (j.error) return msg(info, j.error, true);
      const it = { id: j.id, key: j.key, at: new Date().toISOString(), label: $('#k-title').value || 'Untitled form' };
      store.add('form', it); draw(); open(it);
    };
    async function open(it) {
      location.hash = it.id + '.' + it.key;
      const res = $('#k-result'); res.hidden = false;
      const csv = B + '/api/form/results?id=' + it.id + '&key=' + it.key + '&fmt=csv';
      const tbl = el('div', { class: 'k-tablewrap' }, el('p', { class: 'soft' }, 'Loading answers…'));
      res.replaceChildren(el('h3', {}, it.label), linkRow('Share this form', B + '/f/' + it.id), secretRow('Results key', it.key),
        el('div', { class: 'btn-row' }, el('a', { class: 'btn btn-quiet', href: csv, download: 'answers.csv' }, 'Download CSV'), el('button', { class: 'btn btn-quiet', type: 'button', onclick: () => load() }, 'Refresh'),
          el('button', { class: 'btn btn-quiet', type: 'button', onclick: async () => { if (!confirm('Delete this form and all answers?')) return; await api('/api/form/delete?id=' + it.id + '&key=' + it.key); store.del('form', it.id); draw(); res.hidden = true; history.replaceState(null, '', location.pathname); } }, 'Delete form')), tbl);
      async function load() {
        const j = await api('/api/form/results?id=' + it.id + '&key=' + it.key);
        if (j.error) { tbl.replaceChildren(el('p', { class: 'bad', text: j.error })); return; }
        if (!j.answers.length) { tbl.replaceChildren(el('p', { class: 'k-empty' }, 'No answers yet. Share the link above.')); return; }
        const labels = j.fields.map(f => f.label);
        tbl.replaceChildren(el('table', {}, el('thead', {}, el('tr', {}, el('th', { text: 'When' }), labels.map(l => el('th', { text: l })))),
          el('tbody', {}, j.answers.slice().reverse().map(a => el('tr', {}, el('td', { text: when(a.at) }), labels.map(l => el('td', { text: [].concat(a.answers[l] ?? '').join(', ') })))))));
      }
      load(); res.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    const draw = mineList('form', () => 'form', open);
    const h = hashItem(); if (h) open({ ...h, label: 'Your form', at: new Date().toISOString() });
  };

  // ---------- Watch and schedule (jobs) ----------
  function jobs(kind, tool) {
    const info = $('#k-msg'), list = $('#k-jobs');
    async function draw() {
      const items = store.get(kind); list.replaceChildren();
      if (!items.length) { list.append(el('li', { class: 'k-empty' }, 'Nothing yet. Yours are listed here on this device.')); return; }
      for (const it of items) {
        const body = el('div', { class: 'k-job-b' }, el('p', { class: 'soft' }, 'Loading…'));
        const li = el('li', { class: 'k-job' }, el('div', { class: 'k-job-h' }, el('b', { text: it.label }), el('span', { class: 'k-job-st soft' })), body);
        list.append(li);
        api('/api/' + tool + '/' + it.id + '?key=' + it.key).then(j => render(it, j, li, body));
      }
    }
    function render(it, j, li, body) {
      if (j.error) { if (j._status === 404) { body.replaceChildren(el('p', { class: 'soft' }, 'Expired or deleted.'), el('button', { class: 'btn btn-quiet', type: 'button', onclick: () => { store.del(kind, it.id); draw(); } }, 'Remove')); } else body.replaceChildren(el('p', { class: 'bad', text: j.error })); return; }
      const st = $('.k-job-st', li);
      if (kind === 'watch') { st.textContent = j.mode === 'up' ? (j.last ? (j.down ? 'DOWN' : 'Up') : 'Not checked yet') : (j.changes ? j.changes + ' change' + (j.changes === 1 ? '' : 's') : 'No changes yet'); st.classList.toggle('bad', !!j.down); }
      else st.textContent = j.runs + ' run' + (j.runs === 1 ? '' : 's') + (j.times ? ' of ' + j.times : '');
      body.replaceChildren(
        el('p', { class: 'soft' }, kind === 'watch' ? (j.mode === 'up' ? 'Uptime' : 'Changes') + ' · every ' + j.every + ' min' + (j.last ? ' · last check ' + ago(new Date(j.last.at).toISOString()) + ': ' + (j.last.error || 'HTTP ' + j.last.status + ', ' + j.last.ms + ' ms') : '') : j.method + ' · ' + j.desc + (j.last ? ' · last: ' + (j.last.error || 'HTTP ' + j.last.status) : ''), ' · next ', when(j.next) || 'none'),
        j.events.length ? el('ul', { class: 'k-events' }, j.events.slice(0, 8).map(e => el('li', {}, el('span', { class: 'soft', text: when(e.at) }), el('pre', { text: e.msg })))) : el('p', { class: 'soft' }, 'No events yet.'),
        el('div', { class: 'btn-row' }, el('button', { class: 'btn btn-quiet', type: 'button', onclick: async e => { e.target.disabled = true; const r = await api('/api/' + tool + '/' + it.id + '?key=' + it.key + '&now=1'); render(it, r, li, body); } }, kind === 'watch' ? 'Check now' : 'Run now'),
          el('button', { class: 'btn btn-quiet', type: 'button', onclick: e => copy(B + '/api/' + tool + '/' + it.id + '?key=' + it.key, e.currentTarget) }, 'Copy status URL'),
          el('button', { class: 'btn btn-quiet', type: 'button', onclick: async () => { if (!confirm('Stop and delete this?')) return; await api('/api/' + tool + '/delete?id=' + it.id + '&key=' + it.key); store.del(kind, it.id); draw(); } }, 'Delete')));
    }
    $$('[data-make-inbox]').forEach(b => b.onclick = async () => {
      const j = await api('/api/hook/new?days=30'); if (j.error) return msg(info, j.error, true);
      store.add('hook', { id: j.id, key: j.key, at: new Date().toISOString(), label: (kind === 'watch' ? 'Alerts' : 'Reminders') + ' inbox ' + j.id.slice(0, 6) });
      $('#' + b.dataset.makeInbox).value = j.url; msg(info, 'Made a webhook inbox. Its requests show at wezzet.com/webhook on this device.');
    });
    $('#k-form').onsubmit = async e => {
      e.preventDefault(); msg(info, '');
      const body = Object.fromEntries($$('[name]', e.target).filter(x => x.type !== 'radio' || x.checked).filter(x => x.value !== '' && !x.closest('[hidden]')).map(x => [x.name, x.value]));
      const j = await api('/api/' + tool + '/new', body);
      if (j.error) return msg(info, j.error, true);
      store.add(kind, { id: j.id, key: j.key, at: new Date().toISOString(), label: (body.url || '').replace(/^https?:\/\//, '').slice(0, 70) });
      msg(info, kind === 'watch' ? 'Watching. The first check runs within a couple of minutes.' : 'Scheduled. First run ' + when(j.next) + '.');
      draw();
    };
    draw(); setInterval(() => { if (!document.hidden) draw(); }, 120000);
  }
  P.watch = () => {
    const sync = () => { const up = $('input[name=mode]:checked').value === 'up'; $('#k-every').replaceChildren(...(up ? [5, 10, 15, 30, 60] : [15, 30, 60, 180, 360, 1440]).map(n => el('option', { value: n, text: n < 60 ? 'Every ' + n + ' minutes' : n === 60 ? 'Every hour' : n === 1440 ? 'Once a day' : 'Every ' + n / 60 + ' hours', selected: n === (up ? 10 : 60) }))); };
    $$('input[name=mode]').forEach(r => r.onchange = sync); sync(); jobs('watch', 'watch');
  };
  P.schedule = () => {
    try { $('#k-tz').value = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch {}
    const sync = () => { const c = $('input[name=how]:checked').value === 'cron'; $('#k-cronwrap').hidden = !c; $('#k-everywrap').hidden = c; };
    $$('input[name=how]').forEach(r => r.onchange = sync); sync();
    const prev = async () => { const v = $('#k-cron').value.trim(); if (!v) return; const r = await fetch('/api/cron?fmt=json&n=3&expr=' + encodeURIComponent(v) + '&tz=' + encodeURIComponent($('#k-tz').value)); const j = await r.json(); $('#k-cronhint').textContent = j.error ? j.error : j.description + '. Next: ' + j.next.map(t => when(t)).join(', '); };
    $('#k-cron').oninput = () => { clearTimeout(prev.t); prev.t = setTimeout(prev, 400); };
    jobs('ping', 'schedule');
  };

  // ---------- Token counter ----------
  P.tokens = () => {
    const MODELS = [['Claude Fable 5.2', 8, 40], ['Claude Opus 5.5', 4, 20], ['Claude Sonnet 5.5', 2, 10], ['Claude Haiku 5.5', 0.1, 0.5]];
    const t = $('#k-text'), o = $('#k-out'), n = $('#k-calls');
    const money = v => v < 0.01 ? '$' + v.toFixed(5) : v < 1 ? '$' + v.toFixed(4) : '$' + v.toLocaleString(undefined, { maximumFractionDigits: 2 });
    const run = () => {
      const s = t.value, words = (s.match(/[\p{L}\p{N}][\p{L}\p{N}'’_-]*/gu) || []).length, cjk = (s.match(/[぀-ヿ㐀-鿿가-힯]/g) || []).length, code = (s.match(/[{}()[\];=<>]/g) || []).length;
      const tok = s ? Math.ceil(Math.max(s.length / 3.8, words * 1.33) + cjk * 0.8 + code * 0.3) : 0, out = Math.max(0, +o.value || 0), calls = Math.max(1, +n.value || 1);
      $('#k-stats').replaceChildren(...[['Tokens (about)', tok.toLocaleString()], ['Characters', [...s].length.toLocaleString()], ['Words', words.toLocaleString()], ['Share of 1M context', (tok / 1e4).toFixed(tok < 1e4 ? 3 : 1) + '%']].map(([a, b]) => el('div', { class: 'ac-tile' }, el('b', { text: b }), el('span', { text: a }))));
      $('#k-cost').replaceChildren(...MODELS.map(([name, i, op]) => { const c1 = (tok * i + out * op) / 1e6; return el('tr', {}, el('td', { text: name }), el('td', { text: '$' + i + ' / $' + op }), el('td', { text: money(c1) }), el('td', { text: money(c1 * calls) })); }));
    };
    [t, o, n].forEach(x => x.addEventListener('input', run));
    $('#k-file').onchange = async e => { const f = e.target.files[0]; if (f) { t.value = (await f.text()).slice(0, 5e6); run(); } };
    run();
  };

  // ---------- Hub ----------
  P.agents = () => { $$('[data-copy]').forEach(b => b.onclick = () => copy(b.dataset.copy, b)); };

  // ---------- Public viewer: /s/ID, /f/ID, /a/ID ----------
  P.view = async () => {
    const m = location.pathname.match(/^\/(s|f|a)\/([a-z0-9]{10,14})\/?$/), main = $('#k-view');
    const fail = t => { main.replaceChildren(el('div', { class: 'k-viewcard' }, el('h1', {}, 'Not available'), el('p', { text: t }), el('p', {}, el('a', { href: '/agents' }, 'What is this? Wezzet tools for AI agents')))); document.title = 'Not available · Wezzet'; };
    if (!m) return fail('This link is not valid.');
    const [, type, id] = m;
    if (type === 's') {
      const j = await api('/api/share/' + id);
      if (j.error) return fail(j._status === 410 ? 'This page was hidden after reports.' : 'This link has expired or was deleted.');
      document.title = (j.title || 'Shared page') + ' · Wezzet';
      const body = el('div', { class: 'k-share k-share-' + j.kind });
      if (j.kind === 'md') body.innerHTML = md(j.text);
      else if (j.kind === 'csv') body.append(csvTable(j.text));
      else if (j.kind === 'json') body.append(el('pre', { text: pretty(j.text) }));
      else if (j.kind === 'image') body.append(el('img', { src: j.text, alt: j.title || 'Shared image' }));
      else if (j.kind === 'html') { const f = el('iframe', { sandbox: 'allow-scripts allow-forms allow-modals', title: j.title || 'Shared page', referrerpolicy: 'no-referrer' }); f.srcdoc = j.text; body.append(f); }
      else body.append(el('pre', { class: j.kind === 'code' ? 'k-code' : 'k-plain', text: j.text }));
      main.replaceChildren(el('div', { class: 'k-viewbar' }, el('div', {}, el('b', { text: j.title || 'Shared on Wezzet' }), el('span', { class: 'soft', text: ' · updated ' + when(j.updated) + ' · expires ' + when(j.expires) })),
        el('div', { class: 'btn-row' }, j.kind !== 'image' ? el('button', { class: 'btn btn-quiet', type: 'button', onclick: e => copy(j.text, e.currentTarget) }, 'Copy') : '', el('a', { class: 'btn btn-quiet', href: '/api/share/' + id, target: '_blank', rel: 'noopener' }, 'Raw'),
          el('button', { class: 'btn btn-quiet', type: 'button', onclick: async e => { if (!confirm('Report this page as spam, phishing or abuse?')) return; await api('/api/share/report?id=' + id); e.target.textContent = 'Reported'; e.target.disabled = true; } }, 'Report'))),
        el('p', { class: 'k-warn' }, 'Shared by a Wezzet user or their AI. Wezzet did not write it. Never enter passwords here.'), body);
      return;
    }
    if (type === 'a') {
      const j = await api('/api/ask/' + id);
      if (j.error) return fail('This question has expired or was deleted.');
      document.title = 'Question: ' + j.q.slice(0, 60) + ' · Wezzet';
      const note = j.comment ? el('textarea', { rows: 3, placeholder: 'Add a note (optional)', 'aria-label': 'Note', maxlength: 2000 }) : null;
      const st = el('p', { class: 'k-status', hidden: true });
      const card = el('div', { class: 'k-viewcard' }, el('p', { class: 'eyebrow' }, (j.from ? j.from + ' is asking' : 'An AI agent is asking').toUpperCase()), el('h1', { text: j.q }), j.context ? el('div', { class: 'k-ctx', text: j.context }) : '');
      if (j.answered) { card.append(el('div', { class: 'k-status ok' }, 'Already answered' + (j.answer ? ': ' + j.answer : '') + '. Only the first answer counts.')); main.replaceChildren(card); return; }
      const btns = el('div', { class: 'k-choices' }, j.options.map(o => el('button', { class: 'btn', type: 'button', onclick: async () => {
        $$('button', btns).forEach(b => (b.disabled = true));
        const r = await api('/api/ask/answer', { id, choice: o, note: note ? note.value : undefined });
        st.hidden = false;
        if (r.error) { st.className = 'k-status bad'; st.textContent = r.error; $$('button', btns).forEach(b => (b.disabled = false)); return; }
        st.className = 'k-status ok'; st.textContent = 'Sent: ' + o + '. You can close this page.'; btns.remove(); note && note.remove();
      } }, o)));
      card.append(note || '', btns, st, el('p', { class: 'soft k-fine' }, 'Your answer goes back to whoever made this link. Expires ' + when(j.expires) + '.'));
      main.replaceChildren(card); return;
    }
    const j = await api('/api/form/' + id);
    if (j.error) return fail('This form has expired or was deleted.');
    document.title = j.title + ' · Wezzet';
    const form = el('form', { class: 'k-viewcard k-fill', novalidate: true }, el('h1', { text: j.title }), j.intro ? el('p', { class: 'k-ctx', text: j.intro }) : '');
    if (j.full) { form.append(el('p', { class: 'k-status bad' }, 'This form is not taking more answers.')); main.replaceChildren(form); return; }
    j.fields.forEach((f, i) => {
      const nm = 'f' + i, lab = el('span', { class: 'k-flab' }, f.label, f.required ? el('b', { class: 'k-req', 'aria-hidden': 'true' }, ' *') : '');
      let input;
      if (f.type === 'long') input = el('textarea', { name: nm, rows: 4, required: f.required, maxlength: 5000 });
      else if (f.type === 'choice' || f.type === 'yesno') input = el('div', { class: 'k-opts', role: 'radiogroup' }, (f.type === 'yesno' ? ['Yes', 'No'] : f.options).map(o => el('label', { class: 'check' }, el('input', { type: 'radio', name: nm, value: o, required: f.required }), o)));
      else if (f.type === 'multi') input = el('div', { class: 'k-opts' }, f.options.map(o => el('label', { class: 'check' }, el('input', { type: 'checkbox', name: nm, value: o }), o)));
      else input = el('input', { type: f.type === 'number' ? 'text' : f.type === 'date' ? 'date' : 'text', inputmode: f.type === 'number' ? 'decimal' : f.type === 'email' ? 'email' : null, name: nm, required: f.required, maxlength: 500, autocomplete: f.type === 'email' ? 'email' : 'off' });
      form.append(el('div', { class: 'k-q' }, f.type === 'choice' || f.type === 'multi' || f.type === 'yesno' ? el('fieldset', {}, el('legend', {}, lab), input) : el('label', {}, lab, input), f.help ? el('small', { class: 'soft', text: f.help }) : ''));
    });
    const st = el('p', { class: 'k-status', hidden: true });
    form.append(el('input', { type: 'text', name: 'website', class: 'k-hp', tabindex: '-1', autocomplete: 'off', 'aria-hidden': 'true' }), el('div', { class: 'btn-row' }, el('button', { class: 'btn', type: 'submit' }, 'Send')), st, el('p', { class: 'soft k-fine' }, 'Made with Wezzet Forms. Do not share passwords or card numbers here.'));
    form.onsubmit = async e => {
      e.preventDefault();
      const answers = {};
      j.fields.forEach((f, i) => { const els = $$('[name=f' + i + ']', form); answers[i] = f.type === 'multi' ? els.filter(x => x.checked).map(x => x.value) : els[0]?.type === 'radio' ? (els.find(x => x.checked)?.value || '') : els[0].value; });
      const b = $('button[type=submit]', form); b.disabled = true;
      const r = await api('/api/form/submit', { id, answers, website: $('.k-hp', form).value });
      b.disabled = false; st.hidden = false;
      if (r.error) { st.className = 'k-status bad'; st.textContent = r.error; return; }
      form.replaceChildren(el('h1', { text: j.title }), el('div', { class: 'k-status ok' }, r.thanks || 'Thanks, your answer was sent.'));
    };
    main.replaceChildren(form);
  };

  // ---------- Agent Trace ----------
  P.trace = () => {
    const setup = $('#t-setup'), info = $('#k-msg'), view = $('#t-view'), list = $('#t-steps'), detail = $('#t-detail'), stats = $('#t-stats'), runSel = $('#t-run'), note = $('#t-note');
    let cur = null, since = 0, steps = new Map(), order = [], loop = 0, run = '', filter = 'all', sel = null, shared = false, hidden = false;
    const fmtMs = ms => ms == null ? '' : ms < 1000 ? Math.round(ms) + ' ms' : ms < 60000 ? (ms / 1000).toFixed(ms < 10000 ? 2 : 1) + ' s' : Math.floor(ms / 60000) + 'm ' + Math.round(ms % 60000 / 1000) + 's';
    const fmtN = n => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e4 ? Math.round(n / 1e3) + 'k' : String(n);
    const fmtC = c => c ? (c < 0.01 ? '$' + c.toFixed(4) : '$' + c.toFixed(2)) : '$0';
    const draw = mineList('trace', it => it.title || 'Trace', it => open(it));
    const snippet = (lang, code) => el('div', { class: 't-snip' }, el('div', { class: 't-snip-h' }, el('span', { text: lang }), el('button', { class: 'btn btn-quiet', type: 'button', onclick: e => copy(code, e.currentTarget) }, 'Copy')), el('pre', {}, el('code', { text: code })));
    function setupTabs(id, key) {
      const otlp = B + '/otlp/' + id + '.' + key, logu = B + '/api/trace/log?id=' + id + '&key=' + key;
      const tabs = {
        'Plain link': snippet('Any language, or just open it', logu + '&type=tool&name=search&input=cats&output=3+results&ms=420') ,
        'Python': snippet('Python (no packages)', `import json, time, urllib.request\nTRACE = "${logu}"\n\ndef log(**step):  # type, name, input, output, model, tokens_in, tokens_out, ms, error, id, parent\n    req = urllib.request.Request(TRACE, json.dumps({"events": [step]}).encode(), {"content-type": "application/json"})\n    urllib.request.urlopen(req, timeout=5)\n\nlog(type="llm", name="plan", model="claude-sonnet-5-5", input="Find cheap flights", output="I'll search first", tokens_in=812, tokens_out=64, ms=900)\nlog(type="tool", name="search", input={"q": "flights"}, output="3 results", ms=420)`),
        'Node': snippet('JavaScript (fetch)', `const TRACE = "${logu}";\nconst log = (step) => fetch(TRACE, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ events: [step] }) });\n\nawait log({ type: "llm", name: "plan", model: "claude-sonnet-5-5", tokens_in: 812, tokens_out: 64, ms: 900 });\nawait log({ type: "tool", name: "search", input: { q: "flights" }, output: "3 results", ms: 420 });`),
        'OpenTelemetry': snippet('Any OpenTelemetry SDK (OTLP/HTTP, protobuf or JSON)', `OTEL_TRACES_EXPORTER=otlp\nOTEL_EXPORTER_OTLP_PROTOCOL=http/protobuf\nOTEL_EXPORTER_OTLP_ENDPOINT=${otlp}\n\n# Python agents: pip install opentelemetry-distro opentelemetry-exporter-otlp-proto-http\n#   plus an OpenInference adapter, e.g. openinference-instrumentation-openai-agents,\n#   -langchain, -llama-index or -crewai. Then: opentelemetry-instrument python app.py\n# Pydantic AI: Agent.instrument_all()   Vercel AI SDK: experimental_telemetry: { isEnabled: true }`),
        'Claude Code': snippet('Claude Code: see every model call, tool use, token and cost', `export CLAUDE_CODE_ENABLE_TELEMETRY=1\nexport OTEL_LOGS_EXPORTER=otlp\nexport OTEL_EXPORTER_OTLP_PROTOCOL=http/protobuf\nexport OTEL_EXPORTER_OTLP_ENDPOINT=${otlp}\nclaude`),
        'MCP': snippet('Any MCP client', `Connect https://wezzet.com/mcp and tell your agent:\n"Log each step you take with trace_log, id ${id}, key ${key}."`),
      };
      const bar = el('div', { class: 't-tabs', role: 'tablist' }), body = el('div', { class: 't-tabbody' });
      const pick = name => { $$('button', bar).forEach(b => b.setAttribute('aria-selected', b.textContent === name)); body.replaceChildren(tabs[name]); };
      for (const n of Object.keys(tabs)) bar.append(el('button', { type: 'button', role: 'tab', onclick: () => pick(n) }, n));
      pick('Plain link'); return el('div', {}, bar, body);
    }
    function open(it) {
      cur = it; since = 0; steps = new Map(); order = []; run = ''; sel = null;
      location.hash = it.key ? it.id + '.' + it.key : it.id;
      setup.replaceChildren(); view.hidden = false; list.replaceChildren(el('li', { class: 'k-empty' }, 'Waiting for the first step… Send one with any snippet above.'));
      detail.replaceChildren(el('p', { class: 'k-empty' }, 'Pick a step to see its input, output and details.'));
      $('#t-title').textContent = it.title || 'Trace';
      if (it.key) {
        const shareBox = el('div', { class: 't-share' });
        const drawShare = () => shareBox.replaceChildren(
          el('label', { class: 'check' }, el('input', { type: 'checkbox', checked: shared, onchange: e => setShare(e.target.checked, hidden) }), 'Anyone with the link can watch (read-only)'),
          shared ? el('label', { class: 'check' }, el('input', { type: 'checkbox', checked: hidden, onchange: e => setShare(true, e.target.checked) }), 'Hide inputs and outputs') : null,
          shared ? linkRow('Viewer link', B + '/trace#' + it.id) : null);
        const setShare = async (on, hide) => { const r = await api('/api/trace/share?id=' + it.id + '&key=' + it.key + '&on=' + (on ? 1 : 0) + '&hide=' + (hide ? 1 : 0)); if (r.error) return msg(info, r.error, true); shared = r.shared; hidden = r.hidden; drawShare(); };
        P.trace.drawShare = drawShare;
        setup.append(linkRow('Watch (owner)', B + '/trace#' + it.id + '.' + it.key), secretRow('Write key', it.key), setupTabs(it.id, it.key), shareBox,
          el('div', { class: 'btn-row' },
            el('button', { class: 'btn btn-quiet', type: 'button', onclick: async () => { await api('/api/trace/log?id=' + it.id + '&key=' + it.key, { events: demo() }); } }, 'Send a test run'),
            el('button', { class: 'btn btn-quiet', type: 'button', onclick: async () => { if (!confirm('Remove every step from this trace?')) return; await api('/api/trace/clear?id=' + it.id + '&key=' + it.key); open(it); } }, 'Clear'),
            el('button', { class: 'btn btn-quiet', type: 'button', onclick: async () => { if (!confirm('Delete this trace for good?')) return; await api('/api/trace/delete?id=' + it.id + '&key=' + it.key); store.del('trace', it.id); draw(); cur = null; loop++; view.hidden = true; setup.replaceChildren(); history.replaceState(null, '', location.pathname); } }, 'Delete')));
        drawShare();
      } else { document.body.classList.add('t-public'); }
      poll(++loop);
    }
    function demo() {
      const now = Date.now(), r = 'demo-' + Math.random().toString(36).slice(2, 7);
      const s = (o, a, b) => ({ run: r, start: now - 9000 + a, end: now - 9000 + b, ...o });
      return [
        s({ id: 'root', type: 'agent', name: 'trip planner' }, 0, 8600),
        s({ id: 'p1', parent: 'root', type: 'llm', name: 'plan', model: 'claude-sonnet-5-5', input: 'Plan a weekend in Lisbon under $600', output: 'I will search flights, then hotels.', tokens_in: 812, tokens_out: 96 }, 50, 1300),
        s({ id: 't1', parent: 'root', type: 'tool', name: 'search_flights', input: { from: 'MAD', to: 'LIS' }, output: '3 flights from $89' }, 1350, 2400),
        s({ id: 't2', parent: 'root', type: 'tool', name: 'search_hotels', input: { city: 'Lisbon' }, error: 'timeout after 5s' }, 2450, 7450),
        s({ id: 'p2', parent: 'root', type: 'llm', name: 'answer', model: 'claude-sonnet-5-5', input: 'Hotel search failed. Answer with flights only.', output: 'Fly MAD to LIS for $89. Hotel search is down, try again soon.', tokens_in: 1430, tokens_out: 210 }, 7500, 8550),
      ];
    }
    async function poll(my) {
      while (my === loop && cur) {
        const r = await api('/api/trace/' + cur.id + '?' + (cur.key ? 'key=' + cur.key + '&' : '') + 'since=' + since + '&wait=' + (since ? 20 : 0));
        if (my !== loop) return;
        if (r.error) { msg(info, r.error, true); if (r._status === 404 || r._status === 403) { view.hidden = true; return; } await new Promise(x => setTimeout(x, 5000)); continue; }
        msg(info, '');
        if (!since && cur.key) { shared = r.shared; hidden = r.hidden; P.trace.drawShare && P.trace.drawShare(); }
        if (r.title && !cur.key) $('#t-title').textContent = r.title;
        note.hidden = !r.note; note.textContent = r.note || '';
        for (const e of r.events) { const k = e.run + '\u0000' + e.sid; if (!steps.has(k)) order.push(k); const old = steps.get(k) || {}; steps.set(k, { ...old, ...e }); }
        if (r.events.length || !since) render();
        since = r.last || since;
        if (!r.more && !r.events.length && !since) await new Promise(x => setTimeout(x, 3000));
      }
    }
    function render() {
      const all = order.map(k => steps.get(k));
      const runs = [...new Set(all.map(e => e.run))];
      if (!run || !runs.includes(run)) run = runs[runs.length - 1] || '';
      runSel.hidden = runs.length < 2;
      runSel.replaceChildren(...runs.map((x, i) => { const es = all.filter(e => e.run === x), root = es.find(e => !e.pid) || es[0]; return el('option', { value: x, selected: x === run }, 'Run ' + (i + 1) + ': ' + (root ? root.n : x) + ' (' + es.length + ')'); }));
      const es = all.filter(e => e.run === run);
      const t0 = Math.min(...es.map(e => e.t0 ?? e.t1)), t1 = Math.max(...es.map(e => e.t1 ?? e.t0)), span = Math.max(1, t1 - t0);
      const sum = es.reduce((s, e) => { s.ti += e.ti || 0; s.to += e.to || 0; s.c += e.c || 0; if (e.k === 'llm') s.llm++; if (e.k === 'tool') s.tool++; if (e.st === 'error' || e.k === 'error') s.err++; if (e.ce) s.est = 1; return s; }, { ti: 0, to: 0, c: 0, llm: 0, tool: 0, err: 0, est: 0 });
      stats.replaceChildren(...[['Duration', es.length ? fmtMs(t1 - t0) : '–'], ['Steps', es.length], ['LLM calls', sum.llm], ['Tool calls', sum.tool], ['Errors', sum.err, sum.err ? 'bad' : ''], ['Tokens in / out', fmtN(sum.ti) + ' / ' + fmtN(sum.to)], ['Cost', fmtC(sum.c) + (sum.est ? '*' : ''), '', sum.est ? 'Starred: estimated from Claude list prices' : '']].map(([a, b, c, t]) => el('div', { class: 't-stat ' + (c || ''), title: t || null }, el('span', { text: a }), el('b', { text: String(b) }))));
      // tree order: children follow parents
      const ids = new Map(es.map(e => [e.sid, e])), kids = new Map();
      for (const e of es) { const p = e.pid && ids.has(e.pid) ? e.pid : ''; if (!kids.has(p)) kids.set(p, []); kids.get(p).push(e); }
      const rows = []; const walk = (p, d) => { for (const e of (kids.get(p) || []).sort((a, b) => (a.t0 ?? 0) - (b.t0 ?? 0) || a.id - b.id)) { rows.push([e, d]); if (d < 12) walk(e.sid, d + 1); } }; walk('', 0);
      const show = rows.filter(([e]) => filter === 'all' || (filter === 'error' ? e.st === 'error' || e.k === 'error' : e.k === filter));
      list.replaceChildren(...(show.length ? show.map(([e, d]) => {
        const bad = e.st === 'error' || e.k === 'error', left = ((e.t0 ?? e.t1) - t0) / span * 100, w = Math.max(0.6, ((e.t1 ?? e.t0) - (e.t0 ?? e.t1)) / span * 100);
        return el('li', { class: 't-row' + (bad ? ' t-bad' : '') + (sel === e ? ' t-sel' : ''), tabindex: '0', onclick: () => pick(e), onkeydown: ev => { if (ev.key === 'Enter') pick(e); } },
          el('div', { class: 't-name', style: 'padding-left:' + (d * 14) + 'px' }, el('span', { class: 't-kind t-k-' + e.k, text: e.k }), el('span', { class: 't-n', text: e.n || e.k }), e.st === 'running' ? el('span', { class: 'k-dot', title: 'running' }) : null),
          el('div', { class: 't-bar' }, el('i', { style: 'left:' + Math.min(99.4, left).toFixed(2) + '%;width:' + Math.min(100 - left, w).toFixed(2) + '%' })),
          el('div', { class: 't-meta' }, (e.t1 != null && e.t0 != null ? fmtMs(e.t1 - e.t0) : '') + (e.ti || e.to ? ' · ' + fmtN((e.ti || 0) + (e.to || 0)) + ' tok' : '') + (e.c ? ' · ' + fmtC(e.c) : '')));
      }) : [el('li', { class: 'k-empty' }, es.length ? 'No steps match this filter.' : 'Waiting for the first step…')]));
      if (sel) { const k = sel.run + '\u0000' + sel.sid; if (steps.get(k) !== sel) { sel = steps.get(k); pick(sel, true); } }
    }
    function pick(e, quiet) {
      sel = e; if (!quiet) $$('.t-row', list).forEach(r => r.classList.remove('t-sel'));
      const box = el('div', {});
      box.append(el('h3', { text: e.n || e.k }), el('p', { class: 'soft' }, [e.k, e.m, e.t1 != null && e.t0 != null ? fmtMs(e.t1 - e.t0) : null, e.ti != null ? e.ti + ' in' : null, e.to != null ? e.to + ' out' : null, e.c ? fmtC(e.c) + (e.ce ? ' (estimate)' : '') : null, e.sv].filter(Boolean).join(' · ')));
      if (e.err) box.append(el('h4', { text: 'Error' }), el('pre', { class: 't-err', text: e.err }));
      if (e.in) box.append(el('h4', { text: 'Input' }), el('pre', { text: pretty(e.in) }));
      if (e.out) box.append(el('h4', { text: 'Output' }), el('pre', { text: pretty(e.out) }));
      if (e.a) box.append(el('h4', { text: 'Attributes' }), el('pre', { text: pretty(e.a) }));
      box.append(el('p', { class: 'soft t-ids', text: 'step ' + e.sid + (e.pid ? ' · parent ' + e.pid : '') + ' · run ' + e.run + (e.t0 ? ' · ' + new Date(e.t0).toLocaleTimeString() : '') }));
      detail.replaceChildren(box); render();
    }
    runSel.onchange = () => { run = runSel.value; sel = null; render(); };
    $$('#t-filter button').forEach(b => b.onclick = () => { filter = b.dataset.f; $$('#t-filter button').forEach(x => x.setAttribute('aria-pressed', x === b)); render(); });
    $('#t-firsterr').onclick = () => { const e = order.map(k => steps.get(k)).filter(e => e.run === run).sort((a, b) => (a.t0 ?? 0) - (b.t0 ?? 0)).find(e => e.st === 'error' || e.k === 'error'); if (!e) return msg(info, 'No errors in this run.'); filter = 'all'; pick(e); $('.t-sel', list)?.scrollIntoView({ block: 'center' }); };
    $('#k-new').onclick = async () => {
      const b = $('#k-new'); b.disabled = true;
      const r = await api('/api/trace/new?title=' + encodeURIComponent($('#t-name').value.trim() || 'Agent run') + '&days=' + $('#k-days').value);
      b.disabled = false; if (r.error) return msg(info, r.error, true);
      const it = { id: r.id, key: r.key, title: $('#t-name').value.trim() || 'Agent run', label: $('#t-name').value.trim() || 'Agent run', at: new Date().toISOString() };
      store.add('trace', it); draw(); open(it);
    };
    const h = location.hash.match(/^#([a-z0-9]{12})(?:\.(wzk_[a-z0-9]{24}))?$/);
    if (h) { const known = store.get('trace').find(x => x.id === h[1]); open(h[2] ? { id: h[1], key: h[2], title: known?.title } : { id: h[1] }); }
  };

  if (P[kit]) P[kit]();
})();
