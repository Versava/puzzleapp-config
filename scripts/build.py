"""Build an allowlisted, static-only publication directory."""

import json
from pathlib import Path
import shutil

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
PRESS_FILES = (
    "press/index.html", "press/press.css", "press/daily-pause-app-icon.png",
    "press/images/colour-links-puzzle.png", "press/images/colour-links-solved.png",
    "press/images/star-battle.png", "press/images/number-trail.png",
)
GET_FILES = (
    "get/index.html", "get/get.css", "get/get.js", "get/qr.svg", "get/app-store-badge.svg", "get/share.png",
    "get/icon.webp", "get/number-trail.webp", "get/star-battle.webp", "get/colour-links.webp",
)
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
for name in PLAY_FILES + PRESS_FILES + GET_FILES:
    (OUTPUT / name).parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(ROOT / name, OUTPUT / name)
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
