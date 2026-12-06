"""Write the first-visit walkthrough steps from scripts/tour-steps.json into every page that has one.
Agent kit pages get theirs from scripts/build-agent-kit.mjs (which reads the same JSON); this updates the
other pages in place (developer tools, /remote, /host). Run: python3 scripts/apply-tours.py"""
import json, re, glob
TOUR_V = 3
data = json.load(open('scripts/tour-steps.json'))
n = 0
for f in sorted(glob.glob('*.html')):
    s = open(f).read()
    if 'id="wz-tour"' not in s: continue
    slug = '/' + f[:-5]
    if slug in data:
        block = json.dumps({"slug": slug[1:], "name": data[slug].get("name", ""), "steps": data[slug]["steps"]}, ensure_ascii=False).replace('<', '\\u003c')
        s = re.sub(r'(<script type="application/json" id="wz-tour">).*?(</script>)', lambda m: m.group(1) + block + m.group(2), s, count=1, flags=re.S)
    s = re.sub(r'/assets/tour\.js\?v=\d+', '/assets/tour.js?v=%d' % TOUR_V, s)
    open(f, 'w').write(s); n += 1
print('tours updated on', n, 'pages')
