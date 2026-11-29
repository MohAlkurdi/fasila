"""Turn web/dist/index.html into a claude.ai Artifact page: a body fragment with CSS and JS inlined.

The artifact serves fonts/ and outlines.json beside the page (already published there), so paths become relative.
usage: python3 make_artifact.py WEB_DIST OUT_HTML
"""
import re, sys, pathlib

dist, out = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
html = (dist / "index.html").read_text().replace("/fasila/", "/")  # drop the GitHub Pages base (astro.config)
head = html.split("<head>", 1)[1].split("</head>", 1)[0]
body = html.split("<body>", 1)[1].split("</body>", 1)[0]

css = ""
for href in re.findall(r'<link rel="stylesheet" href="(/_astro/[^"]+\.css)"[^>]*>', head):
    css += (dist / href.lstrip("/")).read_text()
css = css.replace("/fasila/fonts/", "/fonts/").replace('url("/fonts/', 'url("fonts/').replace("url(/fonts/", "url(fonts/")

def inline_script(m):
    js = (dist / m.group(1).lstrip("/")).read_text()
    assert not re.search(r'^\s*import\s|from\s*"\./', js, re.M), "bundle imports another chunk; inline it too"
    assert "</script" not in js
    return f'<script type="module">{js}</script>'
body = re.sub(r'<script type="module" src="(/_astro/[^"]+\.js)"></script>', inline_script, body)
head_scripts = re.findall(r'<script type="module" src="(/_astro/[^"]+\.js)"></script>', head)
for src in head_scripts:
    body += inline_script(re.match(r"(.*)", src))

# the flat /sheets/ page is not part of the artifact
link = '; <a href="sheets/">see them all flat</a>'
assert link in body; body = body.replace(link, "")
title = re.search(r"<title>.*?</title>", head).group(0)
# fonts: the fetch + FontFace path is the one proven to load inside the artifact sandbox
loader = """<script>
for (const [k, n, mx] of [["sans","Fasila Sans",900],["round","Fasila Round",900],["text","Fasila Text",900],["serif","Fasila Serif",900],["mono","Fasila Mono",700]])
  for (const it of [false, true])
    fetch(`fonts/fasila-${k}${it ? "-italic" : ""}.woff2`).then((r) => r.ok ? r.arrayBuffer() : Promise.reject(r.status))
      .then((b) => { const f = new FontFace(n, b, { weight: `100 ${mx}`, style: it ? "italic" : "normal" }); return f.load().then(() => document.fonts.add(f)); })
      .catch((e) => console.warn("font", k, it, e));
</script>"""
page = f'{title}\n<meta name="claude:viewport-fit-sides" content="cover">\n<style>{css}</style>\n{loader}\n{body}\n'
assert "/_astro/" not in page and 'href="/' not in page.replace('href="/"', "")
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(page)
print(out, len(page) // 1024, "KB")
