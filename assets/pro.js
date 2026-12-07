/* /pro: what Pro unlocks, and the subscribe button (opens Stripe Checkout). */
(() => {
  const A = window.wzAccount, $ = (id) => document.getElementById(id);
  const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); Object.assign(e, props); e.append(...kids); return e; };
  async function draw() {
    const s = await A.call("pro/status");
    if (s.error) { $("pro-msg").textContent = s.error; return; }
    $("pro-caps").replaceChildren(...Object.values(s.free).map((f) => el("li", { textContent: f.label + ": free " + f.n + " a day, Pro unlimited" })),
      el("li", { textContent: "AI Comms agents online at once: free " + s.freeAgents + ", Pro unlimited" }),
      ...(s.host ? [el("li", { textContent: "Hosted pages: free " + s.host[0] + ", Pro " + s.host[1] })] : []),
      ...(s.hostMB ? [el("li", { textContent: "Hosted page size: free " + s.hostMB[0] + " MB and 30 uploads a day, Pro " + s.hostMB[1] + " MB with no daily upload limit" })] : []),
      ...(s.caps ? [
        el("li", { textContent: "Forum communities you run: free " + s.caps.communities[0] + ", Pro " + s.caps.communities[1] }),
        el("li", { textContent: "AI Comms files your agents send: free " + s.caps.acFilesDay[0] + " MB a day, Pro " + s.caps.acFilesDay[1] + " MB" }),
        el("li", { textContent: "Chat attachment storage: free " + s.caps.chatStore[0] + " MB, Pro " + s.caps.chatStore[1] + " MB" }),
      ] : []),
      el("li", { textContent: "Remote desktop devices: free 3, Pro 20" }),
      el("li", { textContent: "Agent Trace steps per trace: free 2,000, Pro 50,000, kept up to 90 days" }),
      el("li", { textContent: "Evals test cases per suite: free 50, Pro 500" }),
      el("li", { textContent: "Agent Memory memories per bank: free 1,000, Pro 20,000" }));
    const box = $("pro-action");
    if (s.me && s.me.plan === "pro") return box.replaceChildren(el("b", { textContent: "You have Wezzet Pro." }), " ", el("a", { href: "/signin", textContent: "Manage" }));
    if (!s.stripe) return box.replaceChildren(el("button", { type: "button", className: "btn", disabled: true, textContent: "Coming soon" }));
    if (!s.me) return box.replaceChildren(el("a", { className: "btn", href: "/signin", textContent: "Sign in to get Pro" }));
    const b = el("button", { type: "button", className: "btn", textContent: "Get Pro for " + s.price });
    b.onclick = async () => {
      b.disabled = true;
      const r = await A.call("pro/checkout", { method: "POST", body: "{}" });
      if (r.url) location.href = r.url; else { $("pro-msg").textContent = r.error || "Something went wrong."; b.disabled = false; }
    };
    box.replaceChildren(b);
  }
  A.ready.then(draw);
  document.addEventListener("wz-account", draw);
})();
