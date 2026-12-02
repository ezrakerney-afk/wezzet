"""Tell Bing and the other IndexNow engines which wezzet.com pages changed, so they recrawl in hours instead of weeks.
On a push: the HTML pages changed in that push. By hand (workflow_dispatch): every page in sitemap.xml plus every noindex page,
so engines also learn which pages to drop. Google does not use IndexNow; it reads sitemap.xml."""
import json, os, re, subprocess, urllib.request
from pathlib import Path

HOST, KEY = "wezzet.com", "10f41170008e4afd1800cc956e1afb6e"
root = Path(__file__).resolve().parents[1]

def url_for(path):
    p = Path(path)
    if p.suffix != ".html" or p.name == "404.html" or p.parts[0] in {"aicomms", "extension", "docs", "tests", "vendor", "mcp"}:
        return None
    stem = p.with_suffix("").as_posix()
    return "https://wezzet.com/" + ("" if stem == "index" else stem)

sitemap = re.findall(r"<loc>([^<]+)</loc>", (root / "sitemap.xml").read_text(encoding="utf8"))
before = os.environ.get("BEFORE", "")
if os.environ.get("EVENT") == "push" and before and set(before) != {"0"}:
    changed = subprocess.run(["git", "diff", "--name-only", before, "HEAD"], cwd=root, capture_output=True, text=True).stdout.split()
    urls = [u for u in map(url_for, changed) if u]
    if "sitemap.xml" in changed:
        urls += sitemap
else:
    noindex = [url_for(p.relative_to(root)) for p in root.glob("*.html") if 'content="noindex' in p.read_text(encoding="utf8", errors="replace")[:6000]]
    urls = sitemap + [u for u in noindex if u]
urls = sorted(set(urls))[:10000]
if not urls:
    print("No page changes to report."); raise SystemExit
body = json.dumps({"host": HOST, "key": KEY, "keyLocation": f"https://{HOST}/{KEY}.txt", "urlList": urls}).encode()
req = urllib.request.Request("https://api.indexnow.org/indexnow", data=body, headers={"content-type": "application/json; charset=utf-8"})
with urllib.request.urlopen(req, timeout=30) as r:
    print(f"IndexNow answered {r.status} for {len(urls)} URLs")
