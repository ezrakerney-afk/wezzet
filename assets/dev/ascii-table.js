/* ASCII table 0-127 (plus Latin-1 128-255 on request). */
(() => {
  const CTRL = ["NUL Null", "SOH Start of heading", "STX Start of text", "ETX End of text", "EOT End of transmission", "ENQ Enquiry", "ACK Acknowledge", "BEL Bell", "BS Backspace", "HT Horizontal tab", "LF Line feed (new line)", "VT Vertical tab", "FF Form feed", "CR Carriage return", "SO Shift out", "SI Shift in", "DLE Data link escape", "DC1 Device control 1 (XON)", "DC2 Device control 2", "DC3 Device control 3 (XOFF)", "DC4 Device control 4", "NAK Negative acknowledge", "SYN Synchronous idle", "ETB End of transmission block", "CAN Cancel", "EM End of medium", "SUB Substitute", "ESC Escape", "FS File separator", "GS Group separator", "RS Record separator", "US Unit separator"];
  const ESC = { 0: "\\0", 7: "\\a", 8: "\\b", 9: "\\t", 10: "\\n", 11: "\\v", 12: "\\f", 13: "\\r", 27: "\\e" };
  const ENT = { 34: "&quot;", 38: "&amp;", 39: "&#39;", 60: "&lt;", 62: "&gt;", 160: "&nbsp;", 169: "&copy;", 174: "&reg;" };
  const build = (ext) => {
    const rows = [];
    for (let i = 0; i < (ext ? 256 : 128); i++) {
      const ch = i < 32 ? CTRL[i].split(" ")[0] : i === 32 ? "Space" : i === 127 ? "DEL" : i >= 128 && i < 160 ? "(C1 control)" : String.fromCharCode(i);
      const desc = i < 32 ? CTRL[i].split(" ").slice(1).join(" ") : i === 32 ? "Space" : i === 127 ? "Delete" : i === 160 ? "No-break space" : i < 128 ? (/[0-9]/.test(ch) ? "Digit" : /[A-Z]/.test(ch) ? "Uppercase letter" : /[a-z]/.test(ch) ? "Lowercase letter" : "Punctuation or symbol") : i < 160 ? "Control" : "Latin-1";
      rows.push([String(i), i.toString(16).toUpperCase().padStart(2, "0"), i.toString(8).padStart(3, "0"), i.toString(2).padStart(8, "0"), ch, [desc, ESC[i], ENT[i] || (i >= 32 && i !== 127 && !(i >= 128 && i < 160) ? `&#${i};` : "")].filter(Boolean).join("  \u00B7  ")]);
    }
    return rows;
  };
  const draw = () => DV.table(DV.$("#tbl"), ["Dec", "Hex", "Oct", "Binary", "Char", "Description, escape, HTML"], build(DV.$("#ext").checked), {
    filter: DV.$("#q"),
    cell: (td, v, i) => { td.textContent = v; if (i < 4) td.className = "m dv-copy"; if (i === 4) { td.className = "dv-copy"; td.style.fontWeight = "700"; td.style.fontFamily = "ui-monospace, Menlo, Consolas, monospace"; } if (i === 5) td.className = "soft"; },
  });
  DV.$("#ext").addEventListener("change", draw);
  draw();
})();
