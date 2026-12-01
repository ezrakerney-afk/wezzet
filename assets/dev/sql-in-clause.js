/* List of values -> SQL IN (...) clause. */
(() => {
  DV.io((src, mode, o) => {
    let vals = src.split(o.split === "comma" ? /[,\n]/ : o.split === "space" ? /[\s,]+/ : /\n/).map((v) => (o.trim ? v.trim() : v)).filter((v) => v !== "");
    vals = vals.map((v) => v.replace(/^(['"`])(.*)\1$/, "$2"));
    const total = vals.length;
    if (o.dedupe) vals = [...new Set(vals)];
    if (o.sort) vals.sort(new Intl.Collator(undefined, { numeric: true }).compare);
    const numeric = mode === "auto" ? vals.every((v) => /^-?\d+(\.\d+)?$/.test(v)) : mode === "number";
    const lit = (v) => (numeric ? v : "'" + v.replace(/'/g, "''") + "'");
    const size = Math.max(1, +o.chunk || 1000);
    const col = (o.col || "id").trim();
    const chunks = [];
    for (let i = 0; i < vals.length; i += size) chunks.push(vals.slice(i, i + size));
    const pad = o.multi ? "\n  " : "";
    const one = (c) => `${o.not ? "NOT IN" : "IN"} (${pad}${c.map(lit).join(o.multi ? ",\n  " : ", ")}${o.multi ? "\n" : ""})`;
    const text = !chunks.length ? "" : chunks.length === 1 ? `${col} ${one(chunks[0])}` : "(" + chunks.map((c) => `${col} ${one(c)}`).join(o.not ? "\n  AND " : "\n  OR ") + ")";
    return { text, status: `${vals.length} value${vals.length === 1 ? "" : "s"}${total !== vals.length ? ` (${total - vals.length} duplicates removed)` : ""}, ${numeric ? "as numbers" : "as quoted strings"}${chunks.length > 1 ? `, split into ${chunks.length} lists of up to ${size}` : ""}` };
  }, { sample: "1042\n1043\n1050\n1043\n1101\n1200", file: "in-clause.sql" });
})();
