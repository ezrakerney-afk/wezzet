#!/usr/bin/env python3
"""Move each page's FAQ to its own page at /faq/<slug>.

For every root <slug>.html that still has a <section class="section faq">:
  - removes that section and the FAQPage JSON-LD from the page,
  - adds a small "FAQ" link at the bottom of the page (after Related tools),
  - writes faq/<slug>.html with the questions, FAQPage JSON-LD and a link back,
  - adds /faq/<slug> to sitemap.xml when /<slug> is in it.

Idempotent: pages already moved are skipped. New pages can keep writing a
normal FAQ section; run this script afterwards (the generators call it).
Usage: python3 scripts/faq-pages.py [page.html ...]   (default: all pages)
"""
import glob, html, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SKIP = {'host.html', 'remote.html', 'index.html', '404.html'}  # host/remote keep FAQ as an in-app tab
TEMPLATE = 'pdf.html'  # header and footer are copied from this page

SEC = re.compile(r'\n?[ \t]*<section class="section faq"[^>]*>(.*?)</section>[ \t]*', re.S)
REL = re.compile(r'<section class="[^"]*\brelated\b[^"]*"[^>]*>.*?</section>', re.S)
LD = re.compile(r'<script type="application/ld\+json">(.*?)</script>\n?', re.S)


def read(p):
    with open(os.path.join(ROOT, p), encoding='utf-8') as f:
        return f.read()


def write(p, s):
    full = os.path.join(ROOT, p)
    os.makedirs(os.path.dirname(full), exist_ok=True)
    with open(full, 'w', encoding='utf-8') as f:
        f.write(s)


def text(s):
    return html.unescape(re.sub(r'<[^>]+>', '', s)).strip()


def pull_faq_ld(page):
    """Remove FAQPage objects from the page's JSON-LD. Returns (page, faq_obj or None)."""
    found = None

    def fix(m):
        nonlocal found
        try:
            data = json.loads(m.group(1))
        except ValueError:
            return m.group(0)
        if isinstance(data, dict) and data.get('@type') == 'FAQPage':
            found = data
            return ''
        if isinstance(data, dict) and isinstance(data.get('@graph'), list):
            keep = []
            for o in data['@graph']:
                if isinstance(o, dict) and o.get('@type') == 'FAQPage':
                    found = o
                else:
                    keep.append(o)
            if len(keep) == len(data['@graph']):
                return m.group(0)
            if not keep:
                return ''
            data['@graph'] = keep
            return '<script type="application/ld+json">' + json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/') + '</script>\n'
        return m.group(0)

    return LD.sub(fix, page), found


def parts():
    t = read(TEMPLATE)
    head = t[:t.index('<title>')]
    keep = re.findall(r'^(?:<meta name="theme-color".*|<link rel="(?:icon|apple-touch-icon|preconnect|stylesheet)".*|<script>try\{.*|<style>\.logo.*)$', t, re.M)
    header = re.search(r'<header class="site-header">.*?</header>', t, re.S).group(0)
    footer = re.search(r'<footer class="site-footer">.*?</footer>', t, re.S).group(0)
    ui = re.search(r'<script src="/assets/ui\.js[^"]*" defer></script>', t).group(0)
    return head, '\n'.join(keep), header, footer, ui


def faq_page(slug, name, qa, ld, tpl):
    head, links, header, footer, ui = tpl
    url = 'https://wezzet.com/faq/' + slug
    title = f'{name} FAQ | Wezzet'
    desc = f'Answers to common questions about {name} on Wezzet: ' + '; '.join(text(q) for q, _ in qa)
    if len(desc) > 155:
        desc = desc[:152].rsplit(' ', 1)[0].rstrip(';:,') + '...'
    if not ld:
        ld = {'@type': 'FAQPage', 'mainEntity': [{'@type': 'Question', 'name': text(q), 'acceptedAnswer': {'@type': 'Answer', 'text': text(a)}} for q, a in qa]}
    ld = dict(ld)
    ld.pop('@context', None)
    graph = {'@context': 'https://schema.org', '@graph': [
        dict({'@type': 'FAQPage', 'url': url, 'name': f'{name} FAQ'}, **{k: v for k, v in ld.items() if k != '@type'}),
        {'@type': 'BreadcrumbList', 'itemListElement': [
            {'@type': 'ListItem', 'position': 1, 'name': name, 'item': 'https://wezzet.com/' + slug},
            {'@type': 'ListItem', 'position': 2, 'name': 'FAQ', 'item': url}]}]}
    e = html.escape
    items = '\n'.join(f'      <details><summary>{q}</summary><p>{a}</p></details>' for q, a in qa)
    return f'''{head}<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Wezzet">
<meta property="og:title" content="{e(title)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="https://wezzet.com/assets/og/site.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="https://wezzet.com/assets/og/site.png">
{links}
<script type="application/ld+json">{json.dumps(graph, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')}</script>
</head>
<body>
{header}

<main data-faq>
  <div class="wrap">
    <p style="margin:0 0 8px;font-size:.9rem"><a href="/{slug}">&larr; Back to {e(name)}</a></p>
    <h1>{e(name)} FAQ</h1>
    <section class="section faq" aria-label="Questions" style="margin-top:28px">
{items}
    </section>
    <div class="row-actions"><a class="btn" href="/{slug}">Open {e(name)}</a></div>
  </div>
</main>

{footer}
{ui}
<script src="/assets/theme.js?v=6" defer></script>
</body>
</html>
'''


def main(files):
    tpl = parts()
    sitemap = read('sitemap.xml')
    added = []
    for f in files:
        f = os.path.basename(f)
        if f in SKIP or not f.endswith('.html'):
            continue
        page = read(f)
        m = SEC.search(page)
        if not m:
            continue
        slug = f[:-5]
        qa = [(q.strip(), a.strip()) for q, a in re.findall(r'<details[^>]*>\s*<summary>(.*?)</summary>\s*<p>(.*?)</p>\s*</details>', m.group(1), re.S)]
        if not qa:
            print('no questions found, skipped', f)
            continue
        # in-page links (#x) must point back at the tool page
        qa = [(q, re.sub(r'href="#', f'href="/{slug}#', a)) for q, a in qa]
        h1 = re.search(r'<h1[^>]*>(.*?)</h1>', page, re.S)
        name = text(h1.group(1)) if h1 else text(re.search(r'<title>(.*?)</title>', page).group(1).split(' | ')[0])
        page = page[:m.start()] + page[m.end():]
        page, ld = pull_faq_ld(page)
        link = f'\n    <p class="faq-link" style="margin:28px 0 0;font-size:.9rem"><a href="/faq/{slug}">FAQ</a></p>'
        r = REL.search(page, m.start() - 1 if m.start() else 0) or REL.search(page)
        if r:
            page = page[:r.end()] + link + page[r.end():]
        else:
            page = page[:m.start()] + link + page[m.start():]
        write(f, page)
        write(f'faq/{slug}.html', faq_page(slug, name, qa, ld, tpl))
        loc = f'<loc>https://wezzet.com/{slug}</loc>'
        floc = f'<loc>https://wezzet.com/faq/{slug}</loc>'
        if loc in sitemap and floc not in sitemap:
            sitemap = sitemap.replace('</urlset>', f'  <url>{floc}</url>\n</urlset>')
        added.append(slug)
    write('sitemap.xml', sitemap)
    print(f'moved {len(added)} FAQs')


if __name__ == '__main__':
    os.chdir(ROOT)
    main(sys.argv[1:] or sorted(glob.glob('*.html')))
