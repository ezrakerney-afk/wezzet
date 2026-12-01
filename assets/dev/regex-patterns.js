/* A library of common regular expressions, each with an example and a link to try it. */
(() => {
  const P = [
    ["Email address (practical)", "^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$", "ada@example.com", "Good enough for forms. Real validation means sending an email."],
    ["URL (http or https)", "^https?:\\/\\/[\\w.-]+(?:\\.[a-z]{2,})(?::\\d+)?(?:[/?#][^\\s]*)?$", "https://wezzet.com/regex?re=a", "Domains and localhost-style hosts with a TLD."],
    ["Domain name", "^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\\.)+[a-z]{2,63}$", "sub.example.co.uk", "Labels up to 63 characters, no leading or trailing hyphen. Use the i flag."],
    ["IPv4 address", "^(?:(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)\\.){3}(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)$", "192.168.1.254", "Each part 0 to 255."],
    ["IPv6 address (simple)", "^(?:[0-9a-f]{1,4}:){7}[0-9a-f]{1,4}$|^(?:[0-9a-f]{1,4}:)*::(?:[0-9a-f]{1,4}:)*[0-9a-f]{0,4}$", "2001:db8::8a2e:370:7334", "Full and :: compressed forms. Use the i flag."],
    ["Date YYYY-MM-DD", "^\\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\\d|3[01])$", "2026-12-01", "ISO date shape. Doesn't know February has 28 or 29 days."],
    ["Date DD/MM/YYYY", "^(?:0[1-9]|[12]\\d|3[01])\\/(?:0[1-9]|1[0-2])\\/\\d{4}$", "31/12/2025", "Swap the first two groups for US MM/DD/YYYY."],
    ["Time 24-hour HH:MM(:SS)", "^(?:[01]\\d|2[0-3]):[0-5]\\d(?::[0-5]\\d)?$", "23:59:07", ""],
    ["Time 12-hour", "^(?:0?[1-9]|1[0-2]):[0-5]\\d\\s?(?:AM|PM)$", "7:45 PM", "Use the i flag to accept am/pm."],
    ["ISO 8601 date-time", "^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}(?::\\d{2}(?:\\.\\d+)?)?(?:Z|[+-]\\d{2}:?\\d{2})$", "2026-12-01T22:05:41Z", "With Z or an offset."],
    ["UUID", "^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$", "123e4567-e89b-42d3-a456-426614174000", "Versions 1 to 8. Use the i flag."],
    ["Hex color", "^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$", "#bd1f29", "3, 4, 6 or 8 digits. Use the i flag."],
    ["Strong password", "^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^\\w\\s]).{12,}$", "Tr0ub4dor&3xyz", "12+ characters with lower, upper, digit and symbol. Length matters most."],
    ["Username", "^[a-zA-Z0-9](?:[a-zA-Z0-9_.-]{1,28}[a-zA-Z0-9])$", "ada_lovelace", "3 to 30 characters; letters, digits, _ . - but not at the ends."],
    ["Slug", "^[a-z0-9]+(?:-[a-z0-9]+)*$", "my-blog-post-2", "Lowercase words joined by single hyphens."],
    ["Phone number (E.164)", "^\\+[1-9]\\d{6,14}$", "+447911123456", "International format with country code, no spaces."],
    ["US ZIP code", "^\\d{5}(?:-\\d{4})?$", "90210-1234", ""],
    ["UK postcode", "^[A-Z]{1,2}\\d[A-Z\\d]? ?\\d[A-Z]{2}$", "SW1A 1AA", "Use the i flag for lowercase."],
    ["Credit card number (shape)", "^(?:\\d[ -]?){13,19}$", "4242 4242 4242 4242", "Shape only. Check the Luhn digit too."],
    ["Semantic version", "^(0|[1-9]\\d*)\\.(0|[1-9]\\d*)\\.(0|[1-9]\\d*)(?:-([\\w.-]+))?(?:\\+([\\w.-]+))?$", "2.14.0-beta.1+build.7", "Captures major, minor, patch, pre-release and build."],
    ["Integer", "^-?\\d+$", "-42", ""],
    ["Decimal number", "^-?\\d+(?:\\.\\d+)?$", "3.1416", "Add (?:e[+-]?\\d+)? for scientific notation."],
    ["Number with thousands separators", "^\\d{1,3}(?:,\\d{3})*(?:\\.\\d+)?$", "1,234,567.89", ""],
    ["Whole word", "\\bword\\b", "a word here", "Replace word with yours."],
    ["Repeated word", "\\b(\\w+)\\s+\\1\\b", "this is is a typo", "Finds doubled words. Use the gi flags."],
    ["Leading or trailing spaces", "^\\s+|\\s+$", "  padded  ", "Use g and m flags; replace with nothing to trim."],
    ["Multiple spaces", " {2,}", "too   many  spaces", "Replace with a single space."],
    ["Blank lines", "^\\s*$\\n?", "line\n\n\nline", "Use g and m flags."],
    ["HTML tag", "<\\/?([a-z][a-z0-9-]*)\\b[^>]*>", "<a href=\"/\">link</a>", "For quick searches only; use a real parser to process HTML."],
    ["HTML comment", "<!--[\\s\\S]*?-->", "<!-- note -->", ""],
    ["Hashtag", "(?:^|\\s)#([\\p{L}\\d_]+)", "Loving #regex today", "Use the gu flags."],
    ["@mention", "(?:^|\\s)@([A-Za-z0-9_]{1,30})", "thanks @WezzetX", ""],
    ["Markdown link", "\\[([^\\]]+)\\]\\(([^)\\s]+)\\)", "[Wezzet](https://wezzet.com)", "Captures the text and the URL."],
    ["File extension", "\\.([a-z0-9]+)$", "report.final.pdf", "Use the i flag."],
    ["Windows path", "^[a-zA-Z]:\\\\(?:[^\\\\/:*?\"<>|\\r\\n]+\\\\)*[^\\\\/:*?\"<>|\\r\\n]*$", "C:\\Users\\ada\\notes.txt", ""],
    ["MAC address", "^(?:[0-9A-Fa-f]{2}[:-]){5}[0-9A-Fa-f]{2}$", "00:1A:2B:3C:4D:5E", ""],
    ["JWT", "^[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]*$", "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.sig", "Three Base64URL parts."],
    ["Emoji", "\\p{Extended_Pictographic}", "Ship it \uD83D\uDE80", "Use the gu flags."],
    ["Non-ASCII character", "[^\\x00-\\x7F]", "caf\u00E9", "Find accents, smart quotes and other surprises."],
    ["Invisible characters", "[\\u200B-\\u200D\\u2060\\uFEFF\\u00A0]", "zero\u200bwidth", "Zero-width spaces, BOM and no-break spaces."],
  ];
  const rows = P.map((p) => [p[0], p[1], p[2], p[3]]);
  DV.table(DV.$("#tbl"), ["Pattern for", "Regex", "Example match", ""], rows, {
    filter: DV.$("#q"),
    cell: (td, v, i, r) => {
      if (i === 0) { td.append(DV.el("b", { text: v })); if (r[3]) td.append(DV.el("div", { class: "soft", style: "font-size:.84rem;margin-top:2px", text: r[3] })); }
      else if (i === 1) td.append(DV.el("code", { class: "dv-copy", title: "Click to copy", style: "word-break:break-all", text: v }));
      else if (i === 2) { td.className = "m"; td.textContent = v.replace(/\n/g, "\u23CE"); }
      else { const fl = /i flag/.test(r[3]) ? "i" : /gu flags/.test(r[3]) ? "gu" : /gi flags/.test(r[3]) ? "gi" : /g and m/.test(r[3]) ? "gm" : "g"; td.append(DV.el("a", { href: `/regex?re=${encodeURIComponent(r[1])}&fl=${fl}&t=${encodeURIComponent(r[2])}`, text: "Try it", style: "white-space:nowrap" })); }
    },
  });
})();
