/* Mock data generator: realistic-looking fake records as JSON, CSV, SQL, TypeScript or NDJSON. Seeded, so the same seed gives the same data. */
(() => {
  const { $ } = DV;
  const FIRST = "Ada Alan Grace Linus Margaret Tim Barbara Ken Radia Guido Frances Dennis Hedy Edsger Katherine Donald Annie Bjarne Shafi Vint Sophie Mateo Aisha Kenji Priya Lucas Amara Noah Elena Omar Yuki Liam Zara Diego Mei Ivan Leila Hugo Nia Theo Sara Arjun Chloe Felix Ines Kofi Maya Jonas Luz Ravi".split(" ");
  const LAST = "Lovelace Turing Hopper Torvalds Hamilton Berners-Lee Liskov Thompson Perlman Rossum Allen Ritchie Lamarr Dijkstra Johnson Knuth Easley Stroustrup Goldwasser Cerf Martin Garcia Khan Tanaka Patel Silva Okafor Smith Petrova Haddad Sato Brown Ali Rossi Chen Novak Rahimi Weber Mensah Dubois Larsen Sharma Moreau Fischer Costa Owusu Nowak Schmidt Reyes Kumar".split(" ");
  const CITY = [["London", "United Kingdom", "GB"], ["Paris", "France", "FR"], ["Berlin", "Germany", "DE"], ["Madrid", "Spain", "ES"], ["Lisbon", "Portugal", "PT"], ["Amsterdam", "Netherlands", "NL"], ["New York", "United States", "US"], ["Austin", "United States", "US"], ["Seattle", "United States", "US"], ["Toronto", "Canada", "CA"], ["Mexico City", "Mexico", "MX"], ["S\u00E3o Paulo", "Brazil", "BR"], ["Lagos", "Nigeria", "NG"], ["Nairobi", "Kenya", "KE"], ["Cairo", "Egypt", "EG"], ["Mumbai", "India", "IN"], ["Bengaluru", "India", "IN"], ["Tokyo", "Japan", "JP"], ["Seoul", "South Korea", "KR"], ["Singapore", "Singapore", "SG"], ["Sydney", "Australia", "AU"], ["Auckland", "New Zealand", "NZ"], ["Stockholm", "Sweden", "SE"], ["Warsaw", "Poland", "PL"], ["Dublin", "Ireland", "IE"]];
  const STREET = "Oak Maple Cedar Elm Pine Mill Church High Station Park Lake River Hill King Queen Bridge Market Garden Spring Victoria".split(" ");
  const STYPE = "Street Road Avenue Lane Way Drive Close Place".split(" ");
  const CO1 = "Blue North Bright Iron Quiet Swift Silver Red Open Clear Green Atlas Nova Pixel Cloud Harbor Summit Lumen Echo Orbit".split(" ");
  const CO2 = "Labs Works Systems Studio Logistics Health Foods Analytics Robotics Media Energy Capital Software Networks Designs".split(" ");
  const SUF = "Ltd Inc GmbH LLC Co. Group".split(" ");
  const ADJ = "Classic Smart Compact Wireless Organic Premium Portable Eco Ultra Vintage Modern Mini Pro Soft Rugged".split(" ");
  const NOUN = ["Headphones", "Backpack", "Water Bottle", "Desk Lamp", "Keyboard", "Notebook", "Coffee Mug", "Running Shoes", "Sunglasses", "Phone Case", "Blender", "Yoga Mat", "Watch", "Speaker", "Chair", "Jacket", "Tent", "Camera Bag"];
  const CAT = ["Electronics", "Home", "Outdoors", "Fashion", "Sports", "Office", "Kitchen", "Books", "Toys", "Beauty"];
  const JOB = ["Software Engineer", "Product Manager", "Designer", "Data Analyst", "Support Lead", "Marketing Manager", "Accountant", "Nurse", "Teacher", "Sales Rep", "DevOps Engineer", "Writer", "Researcher", "Chef", "Architect"];
  const WORDS = "lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat".split(" ");
  const STATUS = ["pending", "paid", "shipped", "delivered", "cancelled", "refunded"];
  const DOMAINS = ["example.com", "example.org", "example.net", "mail.test", "inbox.test"];
  // mulberry32 PRNG so a seed reproduces the same data
  let rng = Math.random;
  const seed = (s) => { let h = 1779033703 ^ s.length; for (let i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); } let a = h >>> 0; rng = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const int = (a, b) => a + Math.floor(rng() * (b - a + 1));
  const pick = (a) => a[Math.floor(rng() * a.length)];
  const money = (a, b) => Math.round((a + rng() * (b - a)) * 100) / 100;
  const hex = (n) => Array.from({ length: n }, () => "0123456789abcdef"[int(0, 15)]).join("");
  const uuid = () => `${hex(8)}-${hex(4)}-4${hex(3)}-${"89ab"[int(0, 3)]}${hex(3)}-${hex(12)}`;
  const date = (daysBack = 730) => new Date(Date.UTC(2026, 10, 30) - int(0, daysBack * 86400) * 1000).toISOString().replace(/\.\d+Z$/, "Z");
  const words = (n) => Array.from({ length: n }, () => pick(WORDS)).join(" ");
  const sentence = () => { const s = words(int(6, 14)); return s[0].toUpperCase() + s.slice(1) + "."; };
  const slugify = (s) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036F]/g, "").replace(/[^a-z0-9]+/g, ".").replace(/^\.|\.$/g, "");
  // Field generators. ctx holds values already made for this record so email can match the name, etc.
  const GEN = {
    id: (c, i) => i + 1, uuid: () => uuid(), firstName: (c) => (c._f ||= pick(FIRST)), lastName: (c) => (c._l ||= pick(LAST)),
    name: (c) => `${GEN.firstName(c)} ${GEN.lastName(c)}`, email: (c) => `${slugify(GEN.firstName(c) + " " + GEN.lastName(c))}${int(0, 3) ? "" : int(1, 99)}@${pick(DOMAINS)}`,
    username: (c) => slugify(GEN.firstName(c)).slice(0, 8) + "_" + slugify(GEN.lastName(c)).slice(0, 6) + int(1, 99), phone: () => `+1-555-${String(int(100, 999))}-${String(int(1000, 9999))}`,
    age: () => int(18, 80), birthdate: () => date(365 * 60).slice(0, 10), job: () => pick(JOB), company: () => `${pick(CO1)} ${pick(CO2)} ${pick(SUF)}`,
    street: () => `${int(1, 250)} ${pick(STREET)} ${pick(STYPE)}`, city: (c) => (c._c ||= pick(CITY))[0], country: (c) => (c._c ||= pick(CITY))[1], countryCode: (c) => (c._c ||= pick(CITY))[2], zip: () => String(int(10000, 99999)),
    lat: () => +(rng() * 140 - 70).toFixed(5), lng: () => +(rng() * 360 - 180).toFixed(5), ip: () => `${int(11, 223)}.${int(0, 255)}.${int(0, 255)}.${int(1, 254)}`,
    url: (c) => `https://${slugify(pick(CO1) + pick(CO2))}.example`, color: () => "#" + hex(6),
    boolean: () => rng() < 0.5, active: () => rng() < 0.8, int: () => int(0, 1000), float: () => +(rng() * 1000).toFixed(2), price: () => money(3, 400), amount: () => money(5, 2500),
    currency: () => pick(["USD", "EUR", "GBP", "JPY", "CAD", "AUD"]), status: () => pick(STATUS), product: () => `${pick(ADJ)} ${pick(NOUN)}`, category: () => pick(CAT), sku: () => `${pick(CAT).slice(0, 3).toUpperCase()}-${int(1000, 9999)}`,
    quantity: () => int(1, 5), rating: () => +(int(25, 50) / 10).toFixed(1), stock: () => int(0, 500),
    date: () => date().slice(0, 10), datetime: () => date(), createdAt: () => date(), timestamp: () => Math.floor(Date.parse(date()) / 1000),
    title: () => { const s = words(int(3, 7)); return s[0].toUpperCase() + s.slice(1); }, sentence, paragraph: () => Array.from({ length: int(3, 5) }, sentence).join(" "), word: () => pick(WORDS), tags: () => [...new Set(Array.from({ length: int(1, 3) }, () => pick(WORDS)))],
    userId: () => int(1, 100), orderId: () => `ORD-${int(10000, 99999)}`, iban: () => `GB${int(10, 99)}WEZZ${int(10000000, 99999999)}${int(100000, 999999)}`, card: () => "4242 4242 4242 " + int(1000, 9999),
  };
  const PRESETS = {
    users: "id:id, name:name, email:email, username:username, age:age, city:city, country:country, active:active, createdAt:createdAt",
    customers: "id:uuid, firstName:firstName, lastName:lastName, email:email, phone:phone, company:company, street:street, city:city, zip:zip, country:countryCode",
    orders: "id:orderId, userId:userId, product:product, quantity:quantity, total:amount, currency:currency, status:status, createdAt:datetime",
    products: "id:id, sku:sku, name:product, category:category, price:price, stock:stock, rating:rating, active:active",
    employees: "id:id, name:name, email:email, job:job, company:company, salary:amount, startDate:date, city:city",
    posts: "id:id, userId:userId, title:title, body:paragraph, tags:tags, published:boolean, createdAt:datetime",
    transactions: "id:uuid, from:iban, to:iban, amount:amount, currency:currency, status:status, timestamp:timestamp",
    locations: "id:id, city:city, country:country, lat:lat, lng:lng, ip:ip",
  };
  const fieldsOf = (spec) => spec.split(/[,\n]/).map((x) => x.trim()).filter(Boolean).map((x) => { const [k, t] = x.split(":").map((y) => y.trim()); return [k, GEN[t || k] ? t || k : null]; });
  function make() {
    const fields = fieldsOf($("#fields").value);
    const bad = fields.filter(([, t]) => !t).map(([k]) => k);
    const n = Math.min(10000, Math.max(1, +$("#n").value || 10));
    seed($("#seed").value || String(Date.now()));
    const rows = [];
    for (let i = 0; i < n; i++) { const ctx = {}, r = {}; for (const [k, t] of fields) if (t) r[k] = GEN[t](ctx, i); rows.push(r); }
    const fmt = DV.radio("mode"), table = $("#table").value.trim() || "records";
    const cols = fields.filter(([, t]) => t).map(([k]) => k);
    let text = "";
    if (fmt === "json") text = JSON.stringify(rows, null, 2);
    else if (fmt === "ndjson") text = rows.map((r) => JSON.stringify(r)).join("\n");
    else if (fmt === "csv") { const q = (v) => { v = Array.isArray(v) ? v.join(";") : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }; text = [cols.join(","), ...rows.map((r) => cols.map((c) => q(r[c])).join(","))].join("\n"); }
    else if (fmt === "sql") { const lit = (v) => (v === null ? "NULL" : typeof v === "number" ? v : typeof v === "boolean" ? (v ? "TRUE" : "FALSE") : "'" + (Array.isArray(v) ? JSON.stringify(v) : String(v)).replace(/'/g, "''") + "'"); text = `INSERT INTO ${table} (${cols.join(", ")}) VALUES\n` + rows.map((r) => `  (${cols.map((c) => lit(r[c])).join(", ")})`).join(",\n") + ";"; }
    else if (fmt === "ts") { const ty = (v) => (Array.isArray(v) ? "string[]" : typeof v); const name = table.replace(/(^|[_\s-])(\w)/g, (m, a, b) => b.toUpperCase()).replace(/s$/, ""); text = `export interface ${name} {\n${cols.map((c) => `  ${/^[A-Za-z_$][\w$]*$/.test(c) ? c : JSON.stringify(c)}: ${ty(rows[0][c])};`).join("\n")}\n}\n\nexport const ${table.replace(/\W/g, "_")}: ${name}[] = ${JSON.stringify(rows, null, 2)};`; }
    $("#out").value = text + "\n";
    DV.status(bad.length ? `Unknown type for: ${bad.join(", ")}. Use one from the list below.` : `${n.toLocaleString()} records, ${cols.length} fields, ${DV.bytes(new Blob([text]).size)}`, bad.length ? "bad" : "good");
  }
  document.querySelectorAll("[data-preset]").forEach((b) => b.addEventListener("click", () => { $("#fields").value = PRESETS[b.dataset.preset]; $("#table").value = b.dataset.preset; make(); }));
  $("#types").textContent = Object.keys(GEN).join(", ");
  $("#app").addEventListener("input", DV.debounce(make, 200));
  $("#app").addEventListener("change", make);
  $("#again").onclick = () => { $("#seed").value = Math.random().toString(36).slice(2, 8); make(); };
  $("#copy").onclick = () => DV.copy($("#out").value, $("#copy"));
  $("#dl").onclick = () => { const f = DV.radio("mode"); DV.download($("#out").value, ($("#table").value || "data") + "." + { json: "json", ndjson: "ndjson", csv: "csv", sql: "sql", ts: "ts" }[f]); };
  $("#fields").value = PRESETS.users;
  make();
})();
