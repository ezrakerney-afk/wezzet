/* UTM campaign link builder. */
(() => {
  const { $, $$ } = DV;
  const F = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "utm_id"];
  const PRESETS = { newsletter: ["newsletter", "email"], x: ["x", "social"], instagram: ["instagram", "social"], facebook: ["facebook", "social"], linkedin: ["linkedin", "social"], tiktok: ["tiktok", "social"], google: ["google", "cpc"], qr: ["qr", "print"] };
  function run() {
    const raw = $("#url").value.trim();
    const out = $("#out");
    if (!raw) { out.value = ""; DV.status("Enter the page address."); return; }
    let u;
    try { u = new URL(/^[a-z]+:\/\//i.test(raw) ? raw : "https://" + raw); } catch (e) { out.value = ""; DV.status("That doesn't look like a web address.", "bad"); return; }
    const low = $("#lower").checked;
    for (const f of F) {
      let v = $("#" + f).value.trim();
      if (low) v = v.toLowerCase();
      if ($("#spaces").value !== "keep") v = v.replace(/\s+/g, $("#spaces").value);
      if (v) u.searchParams.set(f, v); else u.searchParams.delete(f);
    }
    out.value = u.toString();
    const miss = ["utm_source", "utm_medium", "utm_campaign"].filter((f) => !$("#" + f).value.trim());
    DV.status(miss.length ? `Add ${miss.map((x) => x.replace("utm_", "")).join(", ")}: analytics tools expect source, medium and campaign.` : "Ready to share.", miss.length ? "" : "good");
  }
  $$("[data-preset]").forEach((b) => b.addEventListener("click", () => { const [s, m] = PRESETS[b.dataset.preset]; $("#utm_source").value = s; $("#utm_medium").value = m; run(); }));
  $("#app").addEventListener("input", run); $("#app").addEventListener("change", run);
  $("#copy").onclick = () => DV.copy($("#out").value, $("#copy"));
  run();
})();
