/* cURL command -> code in other languages. Uses req-code.js. */
(() => {
  DV.io((src, lang) => {
    const r = DV.parseCurl(src);
    return { text: DV.reqCode(r, lang) + "\n", status: `${r.method} ${r.url}${r.headers.length ? ` \u00B7 ${r.headers.length} header${r.headers.length === 1 ? "" : "s"}` : ""}${r.body != null ? " \u00B7 body " + r.body.length + " chars" : ""}${r.form ? " \u00B7 form " + r.form.length + " fields" : ""}`, kind: "good" };
  }, {
    file: (m) => ({ fetch: "request.js", axios: "request.js", python: "request.py", go: "main.go", php: "request.php", httpie: "request.sh", powershell: "request.ps1" }[m] || "request.txt"),
    sample: `curl 'https://api.example.com/v1/orders?limit=10' \\
  -X POST \\
  -H 'Authorization: Bearer sk_test_123' \\
  -H 'Content-Type: application/json' \\
  --data-raw '{"item":"book","qty":2,"gift":false}'`,
  });
})();
