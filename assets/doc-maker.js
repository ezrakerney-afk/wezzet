/* Wezzet business documents: invoices, receipts, quotes, purchase orders, packing slips, expense reports and timesheets.
   Fill in the form, watch the preview, then print it or save it as a PDF. Your details are kept only in this browser.
   Each row is [name, slug, group, settings]. */
(() => {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const day = (n = 0) => { const d = new Date(Date.now() + n * 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const COLS = {
    priced: [["Description", "text"], ["Qty", "num"], ["Unit price", "num"]],
    hours: [["Date", "date"], ["Work done", "text"], ["Hours", "num"], ["Rate", "num"]],
    qty: [["Item", "text"], ["SKU", "text"], ["Qty", "num"]],
    expense: [["Date", "date"], ["Category", "text"], ["Description", "text"], ["Amount", "num"]],
    time: [["Date", "date"], ["Start", "time"], ["End", "time"], ["Break (min)", "num"]],
  };
  const mins = (t) => { const [h, m] = String(t || "0:0").split(":").map(Number); return (h || 0) * 60 + (m || 0); };
  const rowHours = (r) => { let d = mins(r[2]) - mins(r[1]); if (d < 0) d += 1440; return Math.max(0, d - (+r[3] || 0)) / 60; };
  const amount = (kind, r) => kind === "priced" ? (+r[1] || 0) * (+r[2] || 0) : kind === "hours" ? (+r[2] || 0) * (+r[3] || 0) : kind === "expense" ? +r[3] || 0 : kind === "time" ? rowHours(r) : +r[2] || 0;

  const DOCS = [
 ['Invoice generator','invoice-generator','Invoices',{t:'Invoice',cols:'priced',pre:'INV-',num:'Invoice no.',date:'Invoice date',date2:'Due date',d2:14,to:'Bill to',total:'Amount due',ship:true,items:[['Website design',1,1200],['Hosting (months)',12,15]],notes:'Thank you for your business. Payment is due within 14 days.'}],
 ['Hourly invoice (time and rate)','hourly-invoice','Invoices',{t:'Invoice',cols:'hours',pre:'INV-',num:'Invoice no.',date:'Invoice date',date2:'Due date',d2:30,to:'Bill to',total:'Amount due',items:[[day(-3),'Design review',2.5,80],[day(-2),'Front-end build',6,80],[day(-1),'Testing and fixes',3,80]],notes:'Hours are rounded to the nearest quarter hour.'}],
 ['Proforma invoice','proforma-invoice','Invoices',{t:'Proforma invoice',cols:'priced',pre:'PF-',num:'Proforma no.',date:'Date',date2:'Valid until',d2:30,to:'Buyer',total:'Total',ship:true,extras:['Terms of delivery','Country of origin'],items:[['Ceramic mugs (box of 12)',20,36],['Gift boxes',20,4.5]],notes:'This is a proforma invoice and not a demand for payment.'}],
 ['Bill generator','bill-generator','Invoices',{t:'Bill',cols:'priced',pre:'B-',num:'Bill no.',date:'Date',to:'Customer',total:'Total',items:[['Haircut',1,35],['Beard trim',1,15]],notes:'Thank you!'}],
 ['Credit note','credit-note','Invoices',{t:'Credit note',cols:'priced',pre:'CN-',num:'Credit note no.',date:'Date',to:'Credit to',total:'Total credit',extras:['For invoice no.','Reason'],items:[['Returned item: wireless keyboard',1,49]],notes:'This amount will be refunded to the original payment method or taken off your next invoice.'}],
 ['Quote generator','quote-generator','Sales',{t:'Quote',cols:'priced',pre:'Q-',num:'Quote no.',date:'Date',date2:'Valid until',d2:30,to:'Prepared for',total:'Total',ship:true,items:[['Kitchen cabinet installation',1,2400],['Hardware and fittings',1,320]],notes:'Prices are valid until the date above. Sign below to accept this quote.',sign:['Accepted by','Date']}],
 ['Estimate generator','estimate-generator','Sales',{t:'Estimate',cols:'priced',pre:'EST-',num:'Estimate no.',date:'Date',date2:'Valid until',d2:30,to:'Prepared for',total:'Estimated total',items:[['Labor (hours)',16,65],['Materials',1,540]],notes:'This is an estimate based on the work described. The final price may change if the job changes.'}],
 ['Purchase order','purchase-order','Sales',{t:'Purchase order',cols:'priced',pre:'PO-',num:'PO number',date:'Order date',date2:'Deliver by',d2:10,from:'Buyer',to:'Vendor',total:'Total',ship:true,extras:['Ship to'],items:[['A4 copy paper (box)',10,28],['Toner cartridge',4,65]],notes:'Please include the PO number on every invoice and delivery.',sign:['Authorized by','Date']}],
 ['Receipt generator','receipt-generator','Receipts',{t:'Receipt',cols:'priced',pre:'R-',num:'Receipt no.',date:'Date paid',to:'Received from',total:'Amount paid',paid:true,extras:['Payment method'],items:[['Yoga class pass (10 classes)',1,120]],notes:'Thank you for your payment.'}],
 ['Rent receipt','rent-receipt','Receipts',{t:'Rent receipt',cols:'priced',pre:'RR-',num:'Receipt no.',date:'Date paid',from:'Landlord',to:'Tenant',total:'Amount paid',paid:true,notax:true,extras:['Property address','Rent period','Payment method'],items:[['Monthly rent',1,1450]],notes:'Received with thanks.',sign:['Landlord signature','Date']}],
 ['Donation receipt','donation-receipt','Receipts',{t:'Donation receipt',cols:'priced',pre:'D-',num:'Receipt no.',date:'Date received',from:'Organization',to:'Donor',total:'Total donation',paid:true,notax:true,extras:['Registration or tax ID'],items:[['Cash donation',1,250]],notes:'No goods or services were provided in exchange for this donation. Please keep this receipt for your tax records.',sign:['Authorized signature','Date']}],
 ['Packing slip','packing-slip','Shipping',{t:'Packing slip',cols:'qty',pre:'PS-',num:'Order no.',date:'Ship date',from:'Shipped from',to:'Ship to',total:'Total items',extras:['Carrier and tracking'],items:[['Linen tote bag','TOTE-NAT',2],['Notebook, dotted','NB-A5-DOT',3]],notes:'Questions about your order? Reply to your order email.'}],
 ['Delivery note','delivery-note','Shipping',{t:'Delivery note',cols:'qty',pre:'DN-',num:'Delivery no.',date:'Delivery date',from:'Supplier',to:'Deliver to',total:'Total items',extras:['Order reference'],items:[['Office chairs','CH-200',6],['Desk lamps','LMP-04',6]],notes:'Please check the goods on arrival and sign below.',sign:['Received by','Date']}],
 ['Expense report','expense-report','Work',{t:'Expense report',cols:'expense',pre:'EXP-',num:'Report no.',date:'Submitted',from:'Employee',to:'Approver',total:'Total to reimburse',notax:true,extras:['Purpose','Department'],items:[[day(-6),'Travel','Train to client meeting',84],[day(-6),'Meals','Lunch with client',46.5],[day(-5),'Lodging','Hotel, 1 night',139]],notes:'Receipts attached.',sign:['Employee signature','Approved by']}],
 ['Timesheet','timesheet','Work',{t:'Timesheet',cols:'time',pre:'TS-',num:'Timesheet no.',date:'Week starting',from:'Employee',to:'Manager or client',total:'Total hours',rate:true,notax:true,items:[[day(-4),'09:00','17:30',30],[day(-3),'08:30','17:00',45],[day(-2),'09:00','16:00',30]],notes:'',sign:['Employee signature','Approved by']}],
  ];
  const CUR = ["USD", "EUR", "GBP", "CAD", "AUD", "NZD", "INR", "JPY", "CNY", "CHF", "SGD", "MXN", "BRL", "ZAR", "AED", "SEK", "NOK", "PHP", "NGN", "KES"];

  let store = {};
  try { store = JSON.parse(localStorage.getItem("wz-docs") || "{}"); } catch (e) {}
  const save = () => { try { localStorage.setItem("wz-docs", JSON.stringify(store)); } catch (e) {} };
  store.common = store.common || { from: "Your business name\n123 Main Street\nYour City, ST 00000\nyou@example.com", logo: "", cur: "USD" };
  const fresh = (cfg) => ({ to: "Customer name\n45 Market Road\nTheir City, ST 00000", num: cfg.pre + "0001", date: day(), date2: cfg.d2 ? day(cfg.d2) : "", extras: {}, tax: 0, disc: 0, ship: 0, rate: 0, notes: cfg.notes, items: cfg.items.map((r) => r.slice()) });

  const list = $("dm-list"), form = $("dm-form"), doc = $("dm-doc");
  let cur = 0, group = "";
  DOCS.forEach(([name, , g], i) => {
    if (g !== group) { group = g; const h = document.createElement("h3"); h.textContent = g; list.append(h); }
    const b = document.createElement("button"); b.type = "button"; b.className = "fx-chip"; b.textContent = name; b.dataset.i = i;
    b.addEventListener("click", () => pickDoc(i, true)); list.append(b);
  });
  const S = () => store[DOCS[cur][1]];
  const C = () => DOCS[cur][3];
  const money = (n) => { try { return new Intl.NumberFormat(undefined, { style: "currency", currency: store.common.cur }).format(n); } catch (e) { return n.toFixed(2); } };
  const field = (label, value, onInput, type = "text") => {
    const l = document.createElement("label"); l.textContent = label;
    const el = type === "area" ? document.createElement("textarea") : document.createElement("input");
    if (type !== "area") el.type = type; if (type === "number") { el.step = "any"; el.min = 0; }
    el.value = value ?? ""; el.addEventListener("input", () => { onInput(type === "number" ? Number(el.value) || 0 : el.value); render(); save(); });
    l.append(el); return l;
  };

  function buildForm() {
    const cfg = C(), s = S(), kind = cfg.cols, cols = COLS[kind];
    form.replaceChildren();
    const box = (title, ...kids) => { const f = document.createElement("fieldset"); const lg = document.createElement("legend"); lg.textContent = title; f.append(lg, ...kids); form.append(f); return f; };
    const logo = document.createElement("label"); logo.textContent = "Logo (optional)";
    const li = document.createElement("input"); li.type = "file"; li.accept = "image/*";
    li.addEventListener("change", () => { const f = li.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { const im = new Image(); im.onload = () => { const k = Math.min(1, 360 / im.width, 160 / im.height), c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); store.common.logo = c.toDataURL("image/png"); render(); save(); }; im.src = r.result; }; r.readAsDataURL(f); });
    const rm = document.createElement("button"); rm.type = "button"; rm.className = "linkish"; rm.textContent = "remove logo"; rm.onclick = () => { store.common.logo = ""; render(); save(); };
    logo.append(li, rm);
    box("Who", field(cfg.from || "From", store.common.from, (v) => (store.common.from = v), "area"), field(cfg.to, s.to, (v) => (s.to = v), "area"), logo);
    const det = [field(cfg.num, s.num, (v) => (s.num = v)), field(cfg.date, s.date, (v) => (s.date = v), "date")];
    if (cfg.date2) det.push(field(cfg.date2, s.date2, (v) => (s.date2 = v), "date"));
    (cfg.extras || []).forEach((x) => det.push(field(x, s.extras[x], (v) => (s.extras[x] = v))));
    if (kind !== "qty" && !(kind === "time" && !cfg.rate)) {
      const l = document.createElement("label"); l.textContent = "Currency"; const sel = document.createElement("select");
      CUR.forEach((c) => sel.add(new Option(c, c))); sel.value = store.common.cur; sel.addEventListener("change", () => { store.common.cur = sel.value; render(); save(); }); l.append(sel); det.push(l);
    }
    box("Details", ...det).className = "dm-two";
    // Line items
    const tbl = document.createElement("div"); tbl.className = "dm-items";
    const head = document.createElement("div"); head.className = "dm-row dm-head"; head.style.setProperty("--n", cols.length);
    cols.forEach(([c]) => { const sp = document.createElement("span"); sp.textContent = c; head.append(sp); }); head.append(document.createElement("span"));
    tbl.append(head);
    s.items.forEach((r, ri) => {
      const row = document.createElement("div"); row.className = "dm-row"; row.style.setProperty("--n", cols.length);
      cols.forEach(([c, t], ci) => {
        const el = document.createElement("input"); el.type = t === "num" ? "number" : t; if (t === "num") { el.step = "any"; el.min = 0; }
        el.value = r[ci] ?? ""; el.placeholder = c; el.title = c; el.setAttribute("aria-label", `${c}, row ${ri + 1}`);
        el.addEventListener("input", () => { r[ci] = t === "num" ? Number(el.value) || 0 : el.value; render(); save(); }); row.append(el);
      });
      const x = document.createElement("button"); x.type = "button"; x.className = "dm-x"; x.textContent = "×"; x.setAttribute("aria-label", `Remove row ${ri + 1}`);
      x.onclick = () => { s.items.splice(ri, 1); buildForm(); render(); save(); }; row.append(x); tbl.append(row);
    });
    const add = document.createElement("button"); add.type = "button"; add.className = "btn btn-quiet"; add.textContent = "Add a row";
    add.onclick = () => { s.items.push(cols.map(([, t]) => (t === "num" ? (kind === "priced" && cols.length ? 0 : 0) : t === "date" ? day() : t === "time" ? "09:00" : ""))); if (kind === "priced" || kind === "qty") s.items[s.items.length - 1][kind === "qty" ? 2 : 1] = 1; buildForm(); render(); save(); };
    box("Items", tbl, add);
    const money_ = [];
    if (kind === "priced" || kind === "hours") {
      money_.push(field("Discount (%)", s.disc, (v) => (s.disc = v), "number"));
      if (!cfg.notax) money_.push(field("Tax (%)", s.tax, (v) => (s.tax = v), "number"));
      if (cfg.ship) money_.push(field("Shipping", s.ship, (v) => (s.ship = v), "number"));
    }
    if (cfg.rate) money_.push(field("Hourly rate (optional)", s.rate, (v) => (s.rate = v), "number"));
    if (money_.length) box("Totals", ...money_).className = "dm-two";
    box("Notes", field("Notes or terms", s.notes, (v) => (s.notes = v), "area"));
  }

  function render() {
    const cfg = C(), s = S(), kind = cfg.cols, cols = COLS[kind], c = store.common;
    const lines = (t) => esc(t).replace(/\n/g, "<br>");
    const fmtDate = (d) => { if (!d) return ""; const x = new Date(d + "T00:00"); return isNaN(x) ? esc(d) : x.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }); };
    const shown = kind === "priced" ? ["Description", "Qty", "Unit price", "Amount"] : kind === "hours" ? ["Date", "Work done", "Hours", "Rate", "Amount"] : kind === "qty" ? ["Item", "SKU", "Qty"] : kind === "expense" ? ["Date", "Category", "Description", "Amount"] : ["Date", "Start", "End", "Break", "Hours"];
    const cell = (v, i, r) => {
      const t = cols[i]?.[1];
      if (t === "date") return fmtDate(v);
      if (kind === "priced" && i === 2 || kind === "hours" && i === 3 || kind === "expense" && i === 3) return money(+v || 0);
      if (kind === "time" && i === 3) return (+v || 0) + " min";
      return esc(v);
    };
    const body = s.items.map((r) => {
      const tds = cols.map((_, i) => `<td${cols[i][1] === "num" ? ' class="n"' : ""}>${cell(r[i], i, r)}</td>`);
      if (kind === "priced" || kind === "hours") tds.push(`<td class="n">${money(amount(kind, r))}</td>`);
      if (kind === "time") tds.push(`<td class="n">${rowHours(r).toFixed(2)}</td>`);
      return `<tr>${tds.join("")}</tr>`;
    }).join("");
    const sum = s.items.reduce((a, r) => a + amount(kind, r), 0);
    const tot = [];
    let total = sum;
    if (kind === "priced" || kind === "hours") {
      tot.push(["Subtotal", money(sum)]);
      const disc = sum * (s.disc || 0) / 100; if (disc) tot.push([`Discount (${s.disc}%)`, "−" + money(disc)]);
      const tax = cfg.notax ? 0 : (sum - disc) * (s.tax || 0) / 100; if (tax) tot.push([`Tax (${s.tax}%)`, money(tax)]);
      const ship = cfg.ship ? s.ship || 0 : 0; if (ship) tot.push(["Shipping", money(ship)]);
      total = sum - disc + tax + ship; tot.push([cfg.total, money(total)]);
    } else if (kind === "expense") tot.push([cfg.total, money(sum)]);
    else if (kind === "qty") tot.push([cfg.total, String(sum)]);
    else { tot.push([cfg.total, sum.toFixed(2)]); if (cfg.rate && s.rate) tot.push([`Pay at ${money(s.rate)} an hour`, money(sum * s.rate)]); }
    const meta = [[cfg.num, esc(s.num)], [cfg.date, fmtDate(s.date)]];
    if (cfg.date2 && s.date2) meta.push([cfg.date2, fmtDate(s.date2)]);
    (cfg.extras || []).forEach((x) => s.extras[x] && meta.push([x, esc(s.extras[x])]));
    doc.innerHTML = `
      <div class="doc-top"><div>${c.logo ? `<img src="${c.logo}" alt="" class="doc-logo">` : ""}<h2>${esc(cfg.t)}</h2></div>
        <dl class="doc-meta">${meta.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join("")}</dl></div>
      <div class="doc-parties"><div><h3>${esc(cfg.from || "From")}</h3><p>${lines(c.from)}</p></div><div><h3>${esc(cfg.to)}</h3><p>${lines(s.to)}</p></div></div>
      <table class="doc-table"><thead><tr>${shown.map((h, i) => `<th${i >= (kind === "qty" ? 2 : kind === "expense" ? 3 : kind === "time" ? 3 : kind === "hours" ? 2 : 1) ? ' class="n"' : ""}>${h}</th>`).join("")}</tr></thead><tbody>${body || `<tr><td colspan="${shown.length}">No items yet.</td></tr>`}</tbody></table>
      <div class="doc-totals">${cfg.paid ? '<div class="doc-stamp">Paid</div>' : ""}<dl>${tot.map(([k, v], i) => `<div${i === tot.length - 1 || (kind === "time" && i === 0) ? ' class="grand"' : ""}><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join("")}</dl></div>
      ${s.notes ? `<div class="doc-notes"><h3>Notes</h3><p>${lines(s.notes)}</p></div>` : ""}
      ${cfg.sign ? `<div class="doc-sign">${cfg.sign.map((x) => `<div><span></span>${esc(x)}</div>`).join("")}</div>` : ""}`;
  }

  function pickDoc(i, push) {
    cur = i; const [name, slug] = DOCS[i];
    store[slug] = store[slug] || fresh(C()); S().extras = S().extras || {};
    list.querySelectorAll(".fx-chip").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.i === i)));
    $("dm-name").textContent = name;
    buildForm(); render();
    if (push) history.replaceState(null, "", location.pathname + "?d=" + slug);
  }
  let oldTitle = "";
  addEventListener("beforeprint", () => { const r = document.createElement("div"); r.id = "dm-print-root"; const p = document.createElement("div"); p.className = "dm-paper"; p.innerHTML = doc.innerHTML; r.append(p); document.body.append(r); document.documentElement.classList.add("dm-printing"); oldTitle = document.title; document.title = `${C().t} ${S().num}`; });
  addEventListener("afterprint", () => { document.getElementById("dm-print-root")?.remove(); document.documentElement.classList.remove("dm-printing"); if (oldTitle) document.title = oldTitle; });
  $("dm-print").addEventListener("click", () => window.print());
  $("dm-reset").addEventListener("click", () => { if (!confirm("Start this document again with the example details? Your business details stay.")) return; store[DOCS[cur][1]] = fresh(C()); save(); pickDoc(cur, false); });
  const want = DOCS.findIndex((d) => d[1] === new URLSearchParams(location.search).get("d"));
  pickDoc(want >= 0 ? want : 0, false);
})();
