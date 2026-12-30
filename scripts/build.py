"""Build an allowlisted, static-only publication directory."""

import html
import json
from pathlib import Path
import shutil
from string import Template

from validate_manifest import load
from legal_site import build_legal_site, load_editions, render_legal_info, render_pages
from validate_client_release import load as load_client_release
from validate_client_support import load as load_client_support
from validate_app_ads import load as load_app_ads
from validate_release_policy import load_index

ROOT = Path(__file__).resolve().parent.parent
PLAY_GAMES = (
    "star-battle", "mini-sudoku", "jigsaw-sudoku", "picture-logic",
    "colour-links", "train-tracks", "number-trail", "light-up",
)
PLAY_FILES = (
    "play/index.html", "play/page.css", "play/page.js", "play/kit.js", "play/offline.js", "play/share.png",
    "play/play.css", "play/play.js",  # one short notice for browsers with the old page
    *(f"play/games/{game}.{kind}" for game in PLAY_GAMES for kind in ("js", "css")),
)
# A page of its own for every game, such as /play/star-battle/: one template, its
# words, one practice board that stays the same and one picture for shared links.
GAME_PAGES = json.loads((ROOT / "play/practice/pages.json").read_text())
PRACTICE_FILES = (
    "play/practice.js", "play/practice.css",
    *(f"play/{page['slug']}/{name}" for page in GAME_PAGES for name in ("board.json", "share.png")),
)
# The pages that search engines should know.
SITE = "https://puzzle.versava.net"
SEARCH_PAGES = (
    "/", "/play/", *(f"/play/{page['slug']}/" for page in GAME_PAGES),
    "/press/", "/support/", "/privacy/", "/terms/",
)
PRESS_FILES = (
    "press/index.html", "press/press.css", "press/daily-pause-app-icon.png",
    "press/images/colour-links-puzzle.png", "press/images/colour-links-solved.png",
    "press/images/star-battle.png", "press/images/number-trail.png",
)
GET_FILES = (
    "get/index.html", "get/get.css", "get/get.js", "get/qr.svg", "get/app-store-badge.svg", "get/share.png",
    "get/icon.webp", "get/number-trail.webp", "get/star-battle.webp", "get/colour-links.webp",
)


def render_game_page(page):
    template = Template((ROOT / "play/practice/page.html").read_text())
    words = {name: html.escape(text) for name, text in page.items() if isinstance(text, str)}
    items = {name: "".join(f"<li>{html.escape(line)}</li>" for line in page[name]) for name in ("rules", "tips")}
    others = "".join(f'<li><a href="/play/{other["slug"]}/">{html.escape(other["name"])}</a></li>'
                     for other in GAME_PAGES if other is not page)
    also = f'<p class="also">{words["also"]}</p>' if "also" in page else ""
    return template.substitute(words | items | {"others": others, "also": also})


load(ROOT / "manifest.json")
load_client_release(ROOT / "client-release.json")
load(ROOT / "internal/manifest.json")
load(ROOT / "internal/manifest-v4.json")
load(ROOT / "internal/manifest-v5.json")
load(ROOT / "internal/manifest-v6.json")
load(ROOT / "internal/manifest-v7.json")
load_client_release(ROOT / "internal/client-release.json")
load_client_support(ROOT / "client-support.json")
load_client_support(ROOT / "internal/client-support.json")
app_ads = load_app_ads(ROOT / "app-ads.txt")
release_index = load_index(ROOT) if (ROOT / "releases/index.json").is_file() else None
# Validate the legal sources/navigation before replacing the old build output.
edition, editions = load_editions(ROOT)
render_pages(ROOT, edition, editions)
legal_info = render_legal_info(edition, editions)
OUTPUT = ROOT / "dist"
if OUTPUT.exists():
    shutil.rmtree(OUTPUT)
OUTPUT.mkdir()
for name in ("manifest.json", "manifest.schema.json", "legal-info.schema.json", "client-release.json", "client-support.json", "index.html", "404.html", "_headers", "styles.css", "brand.svg"):
    shutil.copyfile(ROOT / name, OUTPUT / name)
for name in PLAY_FILES + PRACTICE_FILES + PRESS_FILES + GET_FILES:
    (OUTPUT / name).parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(ROOT / name, OUTPUT / name)
for page in GAME_PAGES:
    (OUTPUT / "play" / page["slug"] / "index.html").write_text(render_game_page(page))
(OUTPUT / "sitemap.xml").write_text(
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    + "".join(f"  <url><loc>{SITE}{path}</loc></url>\n" for path in SEARCH_PAGES) + "</urlset>\n")
(OUTPUT / "robots.txt").write_text(f"User-agent: *\nAllow: /\n\nSitemap: {SITE}/sitemap.xml\n")
if app_ads is not None:
    (OUTPUT / "app-ads.txt").write_bytes(app_ads)
(OUTPUT / "internal").mkdir()
for name in ("manifest.json", "manifest-v4.json", "manifest-v5.json", "manifest-v6.json", "manifest-v7.json", "client-release.json", "client-support.json"):
    shutil.copyfile(ROOT / "internal" / name, OUTPUT / "internal" / name)
if release_index is not None:
    (OUTPUT / "releases").mkdir()
    for name in ("index.json", "alpha.json", "beta.json", "public.json"):
        shutil.copyfile(ROOT / "releases" / name, OUTPUT / "releases" / name)
    shutil.copyfile(ROOT / "versions.js", OUTPUT / "versions.js")
build_legal_site(ROOT, OUTPUT, legal_info=legal_info)
print(json.dumps({"publishedFiles": sorted(str(path.relative_to(OUTPUT)) for path in OUTPUT.rglob("*") if path.is_file())}))
