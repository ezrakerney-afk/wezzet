/* SQL formatter and minifier. A small tokenizer, no dependencies. */
(() => {
  const KW = new Set(("select from where and or not in is null like ilike between exists as on join inner left right full outer cross natural group order by having limit offset union all distinct insert into values update set delete create table alter drop index view primary key foreign references default unique check constraint case when then else end asc desc with recursive returning top fetch next rows row only over partition window cast if replace truncate add column grant revoke begin commit rollback transaction using lateral similar intersect except any some true false nulls first last interval collate escape materialized temporary temp database schema procedure function trigger declare return returns language exec execute merge matched conflict do nothing lock for share no key cascade restrict sequence").split(" "));
  const CLAUSE = new Set(["select", "select distinct", "from", "where", "group by", "order by", "having", "limit", "offset", "union", "union all", "intersect", "except", "insert into", "values", "update", "set", "delete from", "returning", "with", "with recursive", "window", "fetch", "on conflict", "partition by"]);
  const JOIN = /^(?:(?:natural )?(?:(?:left|right|full)(?: outer)?|inner|cross) )?join$/;
  const RE = /(\s+)|(--[^\n]*|\/\*[\s\S]*?\*\/)|('(?:[^']|'')*'?|"(?:[^"]|"")*"?|`[^`]*`?)|(\d+(?:\.\d+)?(?:e[+-]?\d+)?\b)|([A-Za-z_@$:#][\w$#]*(?:\.(?:[A-Za-z_][\w$]*|\*|"[^"]*"))*)|(<=|>=|<>|!=|::|\|\||->>|->|[(),;.*=<>+\-\/%^&|~\[\]])|([\s\S])/y;
  function tokenize(s) {
    const t = []; let m; RE.lastIndex = 0;
    while (RE.lastIndex < s.length && (m = RE.exec(s))) {
      if (m[1]) continue;
      const type = m[2] ? "c" : m[3] ? "s" : m[4] ? "n" : m[5] ? "w" : "p";
      t.push({ type, v: m[0] });
    }
    // Merge multi-word keywords.
    const out = [];
    for (let i = 0; i < t.length; i++) {
      const a = t[i], low = (k) => t[k] && t[k].type === "w" ? t[k].v.toLowerCase() : "";
      if (a.type === "w") {
        let words = [a.v], j = i, l = a.v.toLowerCase();
        const take = (...opts) => { const n = low(j + 1); if (opts.includes(n)) { j++; words.push(t[j].v); return n; } return ""; };
        if (["group", "order", "partition"].includes(l)) take("by");
        else if (["left", "right", "full"].includes(l)) { take("outer"); take("join"); }
        else if (["inner", "cross"].includes(l)) take("join");
        else if (l === "natural") { take("left", "right", "full", "inner"); take("outer"); take("join"); }
        else if (l === "insert") take("into");
        else if (l === "delete") take("from");
        else if (l === "union") take("all");
        else if (l === "select") take("distinct");
        else if (l === "with") take("recursive");
        else if (l === "on" && low(j + 1) === "conflict") take("conflict");
        if (words.length > 1 && !(CLAUSE.has(words.join(" ").toLowerCase()) || JOIN.test(words.join(" ").toLowerCase()))) { out.push(a); continue; }
        out.push({ type: words.length > 1 ? "k" : KW.has(l) ? "k" : "w", v: words.join(" ") });
        i = j;
      } else out.push(a);
    }
    return out;
  }
  const caseKw = (v, c) => (c === "upper" ? v.toUpperCase() : c === "lower" ? v.toLowerCase() : v);
  function format(src, o) {
    const toks = tokenize(src), unit = o.indent === "tab" ? "\t" : " ".repeat(+o.indent || 2);
    let out = "", base = 0, ind = 0, depth = 0, between = false, lineStart = true, inJoin = false;
    const stack = [];
    const nl = (n = ind) => { out = out.replace(/[ \t]+$/, "") + "\n" + unit.repeat(n); lineStart = true; };
    const put = (s, space = true) => { if (!lineStart && space && !/[\s(]$/.test(out)) out += " "; out += s; lineStart = false; };
    let clauseDepth = 0;
    for (let i = 0; i < toks.length; i++) {
      const t = toks[i], l = t.v.toLowerCase(), prev = toks[i - 1], next = toks[i + 1];
      const v = t.type === "k" ? caseKw(t.v, o.kw) : t.v;
      if (t.type === "c") { if (t.v.startsWith("--")) { put(t.v); nl(); } else put(t.v); continue; }
      if (t.type === "k" && CLAUSE.has(l) && !(l === "set" && prev && prev.v.toLowerCase() === "on conflict do update")) {
        if (out) nl(base);
        put(v); ind = base + 1; clauseDepth = depth; inJoin = false;
        if (!["union", "union all", "intersect", "except"].includes(l)) nl(); else nl(base);
        continue;
      }
      if (t.type === "k" && JOIN.test(l)) { nl(base + 1); put(v); ind = base + 2; inJoin = true; continue; }
      if (t.type === "k" && l === "on" && depth === clauseDepth) { put(v); continue; }
      if (t.type === "k" && l === "between") between = true;
      if (t.type === "k" && (l === "and" || l === "or") && depth === clauseDepth) {
        if (l === "and" && between) { between = false; put(v); continue; }
        nl(base + (inJoin ? 2 : 1)); put(v); continue;
      }
      if (t.v === "(") {
        const sub = next && next.type === "k" && /^(select|with)/.test(next.v.toLowerCase());
        const fn = prev && (prev.type === "w" || (prev.type === "k" && /^(count|sum|avg|min|max|cast|coalesce|exists|in|values|over|if|replace|any|some)$/.test(prev.v.toLowerCase()) && !/^(in|values|exists|over)$/.test(prev.v.toLowerCase())));
        put("(", !fn);
        stack.push({ base, ind, clauseDepth, sub });
        depth++;
        if (sub) { base = ind + 1; ind = base; }
        continue;
      }
      if (t.v === ")") {
        const s = stack.pop() || { base: 0, ind: 0, clauseDepth: 0 };
        depth = Math.max(0, depth - 1);
        if (s.sub) { base = s.base; ind = s.ind; nl(ind); out += ")"; lineStart = false; }
        else { out = out.replace(/\s+$/, ""); out += ")"; lineStart = false; }
        clauseDepth = s.clauseDepth;
        continue;
      }
      if (t.v === ",") { out = out.replace(/\s+$/, "") + ","; lineStart = false; if (depth === clauseDepth) nl(); continue; }
      if (t.v === ";") { out = out.replace(/\s+$/, "") + ";"; base = 0; ind = 0; depth = 0; clauseDepth = 0; stack.length = 0; out += "\n"; nl(0); continue; }
      if (t.v === "." || t.v === "::" || (prev && (prev.v === "." || prev.v === "::"))) { out = out.replace(/ $/, ""); out += v; lineStart = false; continue; }
      put(v);
    }
    return out.replace(/[ \t]+$/gm, "").replace(/\n{3,}/g, "\n\n").trim() + "\n";
  }
  function minify(src, o) {
    let out = "", prev = null;
    for (const t of tokenize(src)) {
      if (t.type === "c") continue;
      const v = t.type === "k" ? caseKw(t.v, o.kw) : t.v;
      const tight = prev && (",;()=<>+-*/.:".includes(v) && t.type === "p" && v !== "*" || [",", "(", ".", "::", "=", "<", ">", "<=", ">=", "<>", "!="].includes(prev.v) || v === "::" || v === "." || v === ")");
      out += (out && !tight ? " " : "") + v;
      prev = t;
    }
    return out.replace(/;(?=\S)/g, "; ");
  }
  DV.io((src, mode, o) => {
    const r = mode === "minify" ? minify(src, o) : format(src, o);
    return { text: r, status: mode === "minify" ? `${src.length.toLocaleString()} \u2192 ${r.length.toLocaleString()} characters` : `${r.split("\n").length - 1} lines` };
  }, {
    file: (m) => (m === "minify" ? "query.min.sql" : "query.sql"),
    sample: "select u.id, u.name, count(o.id) as orders, sum(o.total) total from users u left join orders o on o.user_id = u.id and o.status = 'paid' where u.created_at between '2025-01-01' and '2025-12-31' and u.id in (select user_id from subscriptions where plan <> 'free') group by u.id, u.name having count(o.id) > 2 order by total desc limit 20;",
  });
})();
