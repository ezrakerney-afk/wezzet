/* Conventional commit builder and git branch name generator (data-tool picks one). */
(() => {
  const { $ } = DV;
  const tool = $("#app").dataset.tool;
  const slug = (s, sep, max) => s.normalize("NFKD").replace(/[\u0300-\u036F]/g, "").toLowerCase().replace(/['\u2019]/g, "").replace(/[^a-z0-9]+/g, sep).replace(new RegExp(`^\\${sep}+|\\${sep}+$`, "g"), "").slice(0, max).replace(new RegExp(`\\${sep}+$`), "");
  if (tool === "commit") {
    const run = () => {
      const type = $("#type").value, scope = $("#scope").value.trim(), bang = $("#breaking").checked;
      let desc = $("#desc").value.trim().replace(/\.$/, "");
      if ($("#lowerfirst").checked && desc) desc = desc[0].toLowerCase() + desc.slice(1);
      const head = `${type}${scope ? `(${scope})` : ""}${bang ? "!" : ""}: ${desc}`;
      const body = $("#body").value.trim();
      const foot = [];
      if (bang && $("#bnote").value.trim()) foot.push("BREAKING CHANGE: " + $("#bnote").value.trim());
      $("#refs").value.split(/[\s,]+/).filter(Boolean).forEach((r) => foot.push(`${$("#reftype").value} ${/^\d+$/.test(r) ? "#" + r : r}`));
      $("#coauth").value.split("\n").map((x) => x.trim()).filter(Boolean).forEach((c) => foot.push("Co-authored-by: " + c));
      $("#out").value = [head, body, foot.join("\n")].filter(Boolean).join("\n\n");
      $("#cmd").textContent = `git commit -m ${JSON.stringify(head)}${body ? " -m " + JSON.stringify(body) : ""}${foot.length ? " -m " + JSON.stringify(foot.join("\n")) : ""}`;
      const warn = [];
      if (!desc) warn.push("Add a short description.");
      if (head.length > 72) warn.push(`The first line is ${head.length} characters; keep it under 72 (50 is ideal).`);
      if (/^(added|fixed|updated|changed|removed|adds|fixes|updates)\b/i.test(desc)) warn.push('Write it as a command: "add", not "added".');
      DV.status(warn.join(" ") || `First line: ${head.length} characters. Looks good.`, warn.length ? "" : "good");
      $("#bnotewrap").hidden = !bang;
    };
    $("#app").addEventListener("input", run); $("#app").addEventListener("change", run);
    $("#copy").onclick = () => DV.copy($("#out").value, $("#copy"));
    $("#copycmd").onclick = () => DV.copy($("#cmd").textContent, $("#copycmd"));
    run();
  } else {
    const run = () => {
      const sep = $("#sep").value, max = +$("#max").value || 60;
      const type = $("#type").value, ticket = $("#ticket").value.trim(), user = $("#user").value.trim();
      const words = slug($("#desc").value, sep, max);
      const tk = ticket.replace(/\s+/g, "-").replace(/[^\w.-]/g, "");
      const tail = [$("#tcase").value === "upper" ? tk.toUpperCase() : tk.toLowerCase(), words].filter(Boolean).join(sep);
      const name = [user && slug(user, "-", 30), type, tail].filter(Boolean).join("/");
      $("#out").value = name;
      $("#cmd").textContent = name ? `git switch -c ${name}` : "";
      const bad = [];
      if (!tail) bad.push("Add a ticket or a description.");
      if (/\.\.|@\{|\.lock$|^\/|\/$|\.$/.test(name)) bad.push("That name isn't allowed by git.");
      DV.status(bad.join(" ") || `${name.length} characters`, bad.length ? "bad" : "good");
    };
    $("#app").addEventListener("input", run); $("#app").addEventListener("change", run);
    $("#copy").onclick = () => DV.copy($("#out").value, $("#copy"));
    $("#copycmd").onclick = () => DV.copy($("#cmd").textContent, $("#copycmd"));
    run();
  }
})();
