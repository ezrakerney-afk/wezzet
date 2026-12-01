/* GitHub URL parser: owner, repo, branch and path, plus raw, clone, ZIP, API and CDN links. */
(() => {
  const { $, el } = DV;
  function parse(s) {
    s = s.trim();
    let m;
    if ((m = s.match(/^(?:git@|ssh:\/\/git@)github\.com[:/]([^/]+)\/([^/\s]+?)(?:\.git)?\/?$/))) return { owner: m[1], repo: m[2], kind: "repo" };
    if ((m = s.match(/^(?:gh:|github:)?([A-Za-z0-9-]+)\/([\w.-]+)$/)) && !s.includes(".com")) return { owner: m[1], repo: m[2].replace(/\.git$/, ""), kind: "repo" };
    let u; try { u = new URL(/^[a-z]+:\/\//i.test(s) ? s : "https://" + s); } catch (e) { throw new Error("That isn't a GitHub link."); }
    const parts = u.pathname.split("/").filter(Boolean).map(decodeURIComponent);
    if (u.hostname === "raw.githubusercontent.com") { const [owner, repo, ...rest] = parts; const ref = rest[0] === "refs" ? rest.slice(0, 3).join("/").replace(/^refs\/heads\//, "") : rest[0]; const p = rest.slice(rest[0] === "refs" ? 3 : 1); return { owner, repo, ref, path: p.join("/"), kind: "file" }; }
    if (u.hostname === "cdn.jsdelivr.net" && parts[0] === "gh") { const [owner, rr, ...p] = parts.slice(1); const [repo, ref] = rr.split("@"); return { owner, repo, ref, path: p.join("/"), kind: p.length ? "file" : "repo" }; }
    if (u.hostname === "api.github.com" && parts[0] === "repos") { const [owner, repo, kind, ...p] = parts.slice(1); return { owner, repo, path: kind === "contents" ? p.join("/") : "", ref: u.searchParams.get("ref") || "", kind: kind === "contents" ? "file" : "repo" }; }
    if (!/(^|\.)github\.com$/.test(u.hostname)) throw new Error("That isn't a github.com link.");
    const [owner, repo, kind, ...rest] = parts;
    if (!owner) throw new Error("The link needs at least an owner.");
    if (!repo) return { owner, kind: "user" };
    const r = { owner, repo: repo.replace(/\.git$/, ""), kind: "repo" };
    if (kind === "blob" || kind === "tree" || kind === "blame" || kind === "commits" || kind === "raw") { r.ref = rest[0]; r.path = rest.slice(1).join("/"); r.kind = kind === "tree" ? (r.path ? "folder" : "branch") : "file"; }
    else if (kind === "pull" || kind === "issues") { r.kind = kind === "pull" ? "pull request" : "issue"; r.number = rest[0]; }
    else if (kind === "commit") { r.kind = "commit"; r.sha = rest[0]; }
    else if (kind === "releases" && rest[0] === "tag") { r.kind = "release"; r.ref = rest[1]; }
    const line = u.hash.match(/^#L(\d+)(?:-L(\d+))?/); if (line) r.lines = line[2] ? `${line[1]}\u2013${line[2]}` : line[1];
    return r;
  }
  function run() {
    const cards = $("#cards"), links = $("#links");
    cards.textContent = ""; links.textContent = "";
    if (!$("#in").value.trim()) return DV.status("");
    let r;
    try { r = parse($("#in").value); } catch (e) { return DV.status(e.message, "bad"); }
    DV.status("Parsed. Click any value or link to copy it.", "good");
    const card = (k, v) => v && cards.append(el("div", { class: "dv-card" }, el("span", { text: k }), el("b", { text: v })));
    card("Type", r.kind); card("Owner", r.owner); card("Repository", r.repo); card("Branch or tag", r.ref); card("Path", r.path); card("File name", r.path && r.kind === "file" ? r.path.split("/").pop() : ""); card("Lines", r.lines); card("Number", r.number); card("Commit", r.sha);
    const base = `https://github.com/${r.owner}${r.repo ? "/" + r.repo : ""}`;
    const ref = r.ref || "HEAD";
    const L = [["Profile", `https://github.com/${r.owner}`]];
    if (r.repo) {
      L.push(["Repository", base], ["Clone (HTTPS)", `${base}.git`], ["Clone (SSH)", `git@github.com:${r.owner}/${r.repo}.git`], ["git clone command", `git clone ${base}.git`], ["Download ZIP", `${base}/archive/${r.ref ? "refs/heads/" + r.ref : "HEAD"}.zip`], ["API", `https://api.github.com/repos/${r.owner}/${r.repo}`]);
      if (r.path && r.kind === "file") L.push(["Raw file", `https://raw.githubusercontent.com/${r.owner}/${r.repo}/${ref}/${r.path}`], ["jsDelivr CDN", `https://cdn.jsdelivr.net/gh/${r.owner}/${r.repo}@${r.ref || "latest"}/${r.path}`], ["View file", `${base}/blob/${ref}/${r.path}`], ["Blame", `${base}/blame/${ref}/${r.path}`], ["History", `${base}/commits/${ref}/${r.path}`], ["API contents", `https://api.github.com/repos/${r.owner}/${r.repo}/contents/${r.path}${r.ref ? "?ref=" + r.ref : ""}`]);
      if (r.path && r.kind === "folder") L.push(["Folder", `${base}/tree/${ref}/${r.path}`]);
      L.push(["Issues", `${base}/issues`], ["Pull requests", `${base}/pulls`], ["Releases", `${base}/releases`]);
    }
    L.forEach(([k, v]) => links.append(el("li", {}, el("span", { class: "dv-copy", "data-copy": v, title: "Click to copy" }, el("b", { text: k + ": ", style: "font-family:var(--font-sans)" }), v), el("a", { href: v.startsWith("http") ? v : "#", target: "_blank", rel: "noopener", text: "Open", hidden: !v.startsWith("http") }))));
  }
  $("#in").addEventListener("input", DV.debounce(run, 120));
  if (!$("#in").value) $("#in").value = "https://github.com/microsoft/vscode/blob/main/src/vs/editor/editor.main.ts#L10-L20";
  run();
})();
