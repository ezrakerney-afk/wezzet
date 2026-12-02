"""Rebuild the homepage inventory from search, public tool pages and calculators."""
import json, re, runpy
from html import escape
from urllib.parse import urlencode
from pathlib import Path
root = Path(__file__).resolve().parents[1]
is_basic_converter = runpy.run_path(str(root / 'scripts/catalog-visibility.py'))['is_basic_converter']
source = (root / 'assets/home.js').read_text(encoding='utf8')
rows = json.loads('[' + source.split('const TOOLS = [', 1)[1].split('].map', 1)[0].rstrip().rstrip(',') + ']')
(root / 'assets/tool-search-keywords.json').write_text(json.dumps({url: kw for _, url, kw in rows}, ensure_ascii=False, separators=(',', ':')) + '\n')
entries = {url: {'url': url, 'name': name} for name, url, _ in rows}
excluded = {'index', '404', 'about', 'contact', 'privacy', 'signin', 'view', 'sponsor', 'guides'}
for page in sorted(root.glob('*.html')):
    if page.stem in excluded: continue
    url = '/' + page.stem
    title = re.search(r'<title>(.*?)</title>', page.read_text(encoding='utf8'), re.S).group(1).split('|')[0].strip()
    entries.setdefault(url, {'url': url, 'name': title})
# A studio is not one extra tool: count each of its selectable tools individually, with a link straight to it.
calculators = re.findall(r"^ \['([^']+)'", (root / 'assets/calculators.js').read_text(encoding='utf8'), re.M)
features = [{'url': '/calculators', 'name': name, 'link': '/calculators?' + urlencode({'calc': name})} for name in calculators]
DATA_MARK = chr(10) + "    data: {"
ROW = re.compile(r"^ \['([^']+)','([a-z0-9-]+)'", re.M)
text_js = (root / 'assets/text-tools.js').read_text(encoding='utf8')
studios = [('/image-effects', 'fx', (root / 'assets/image-effects.js').read_text(encoding='utf8')),
           ('/text-tools', 't', text_js.split(DATA_MARK, 1)[0]),
           ('/data-tools', 't', text_js.split(DATA_MARK, 1)[1]),
           ('/css-generators', 'g', (root / 'assets/css-tools.js').read_text(encoding='utf8')),
           ('/pdf-tools', 't', (root / 'assets/pdf-tools.js').read_text(encoding='utf8')),
           ('/audio-tools', 't', (root / 'assets/audio-tools.js').read_text(encoding='utf8')),
           ('/business-documents', 'd', (root / 'assets/doc-maker.js').read_text(encoding='utf8')),
           ('/date-time-tools', 't', (root / 'assets/time-tools.js').read_text(encoding='utf8')),
           ('/image-utilities', 't', (root / 'assets/image-utils.js').read_text(encoding='utf8')),
           ('/file-tools', 't', (root / 'assets/file-tools.js').read_text(encoding='utf8')),
           ('/pdf-editor', 't', (root / 'assets/pdf-studio.js').read_text(encoding='utf8')),
           ('/qr-scanner', 't', (root / 'assets/qr-scanner.js').read_text(encoding='utf8')),
           ('/device-tests', 't', (root / 'assets/device-tests.js').read_text(encoding='utf8')),
           ('/chart-maker', 't', (root / 'assets/chart-maker.js').read_text(encoding='utf8')),
           ('/word-to-pdf', 't', (root / 'assets/word-tools.js').read_text(encoding='utf8'))]
for url, param, js in studios:
    features += [{'url': url, 'name': name, 'link': f'{url}?{param}={slug}'} for name, slug in ROW.findall(js)]
collections = {f['url'] for f in features}
count = len(entries) - len(collections & set(entries)) + len(features)
catalog = {'count': count, 'pages': list(entries.values()), 'features': features,
           'calculatorFeatures': [f for f in features if f['url'] == '/calculators'],
           'countingNote': f'Every public tool and feature destination. The {len(features)} tools inside the calculator, image effects, text, data and CSS studios are counted individually, and their studio pages are not counted again. Repeated links, account and information pages are excluded.'}
(root / 'assets/tool-catalog.json').write_text(json.dumps(catalog, ensure_ascii=False, indent=2) + '\n')
index = root / 'index.html'
html = re.sub(r'(<strong id="feature-count">).*?(</strong>)', lambda m: m[1] + str(count) + m[2], index.read_text(encoding='utf8'))
links = [(entry['name'], entry['url']) for entry in entries.values() if entry['url'] not in collections]
links.extend((f['name'], f['link']) for f in features)
links = [(name, url) for name, url in links if not is_basic_converter(url)]
html = re.sub(r'(<b id="strip-count">).*?(</b>)', lambda m: m[1] + str(count) + m[2], html)
html = re.sub(r'(<strong id="catalog-count">).*?(</strong>)', lambda m: m[1] + str(len(links)) + m[2], html)
hidden = count - len(links)
html = re.sub(r'(<span id="catalog-extra">).*?(</span>)', lambda m: m[1] + (f' and {hidden} unit converters' if hidden > 0 else '') + m[2], html)
items = '\n'.join(
    f'          <li><a href="{escape(url, quote=True)}">{escape(name)}</a></li>'
    for name, url in sorted(links, key=lambda link: (link[0].casefold(), link[1]))
)
html = re.sub(
    r'(<!-- tool-catalog:start -->).*?(<!-- tool-catalog:end -->)',
    lambda match: match[1] + '\n' + items + '\n          ' + match[2],
    html,
    flags=re.S,
)
index.write_text(html, encoding='utf8', newline='')
print(f'{count} tools and features across {len(entries)} destinations')
