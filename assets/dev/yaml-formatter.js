/* YAML formatter, validator and YAML <-> JSON, using js-yaml 4.1.0 (vendored). */
(() => {
  const docs = (s) => { const all = []; jsyaml.loadAll(s, (d) => all.push(d)); return all; };
  const pos = (e) => (e.mark ? ` (line ${e.mark.line + 1}, column ${e.mark.column + 1})` : "");
  DV.io((src, mode, o) => {
    const ind = +o.indent || 2;
    const dump = (d) => jsyaml.dump(d, { indent: ind, lineWidth: -1, noRefs: true, sortKeys: !!o.sort });
    try {
      if (mode === "from-json") {
        let data;
        try { data = JSON.parse(src); } catch (e) { throw new Error("That is not valid JSON: " + e.message); }
        return { text: dump(data), status: "Converted to YAML", kind: "good" };
      }
      const d = docs(src);
      if (mode === "to-json") {
        const v = d.length === 1 ? d[0] : d;
        return { text: JSON.stringify(v, null, ind) + "\n", status: d.length > 1 ? `${d.length} documents, shown as a JSON array` : "Valid YAML, converted to JSON", kind: "good" };
      }
      const text = d.map(dump).join("---\n");
      return { text, status: `Valid YAML${d.length > 1 ? `, ${d.length} documents` : ""}`, kind: "good" };
    } catch (e) {
      if (e.name === "YAMLException") throw new Error("Not valid YAML: " + (e.reason || e.message) + pos(e));
      throw e;
    }
  }, {
    file: (m) => (m === "to-json" ? "data.json" : "data.yaml"),
    swap: true,
    sample: (m) => m === "from-json" ? '{\n  "name": "web",\n  "image": "nginx:1.27",\n  "ports": ["80:80", "443:443"],\n  "env": { "TZ": "UTC", "DEBUG": false }\n}' : "services:\n  web:\n    image: nginx:1.27\n    ports: [\"80:80\", \"443:443\"]\n    environment:\n        TZ: UTC\n        DEBUG: false\n  db:\n    image: postgres:16\n    volumes:\n    - data:/var/lib/postgresql/data\nvolumes:\n  data: {}\n",
  });
})();
