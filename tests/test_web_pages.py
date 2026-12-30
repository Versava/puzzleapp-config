from html.parser import HTMLParser
import json
from pathlib import Path
import os
import re
import shutil
import subprocess
import sys
import tempfile
import unittest


ROOT = Path(__file__).resolve().parents[1]
STORE = "https://apps.apple.com/app/id6817787046"
GAMES = (
    "star-battle", "mini-sudoku", "jigsaw-sudoku", "picture-logic",
    "colour-links", "train-tracks", "number-trail", "light-up",
)
GAME_PAGES = {page["slug"]: page for page in json.loads((ROOT / "play/practice/pages.json").read_text())}
BOARDS = {f"{slug}/board.json" for slug in GAME_PAGES}
MADE = {f"{slug}/index.html" for slug in GAME_PAGES}  # by scripts/build.py
PUBLISHED = {
    "play": {
        "index.html", "page.css", "page.js", "kit.js", "offline.js", "play.css", "play.js", "share.png",
        "practice.js", "practice.css", *BOARDS, *MADE, *(f"{slug}/share.png" for slug in GAME_PAGES),
        *(f"games/{game}.{kind}" for game in GAMES for kind in ("js", "css")),
    },
    "press": {
        "index.html", "press.css", "daily-pause-app-icon.png",
        "images/colour-links-puzzle.png", "images/colour-links-solved.png",
        "images/number-trail.png", "images/star-battle.png",
    },
    "get": {
        "index.html", "get.css", "get.js", "qr.svg", "app-store-badge.svg", "share.png",
        "icon.webp", "number-trail.webp", "star-battle.webp", "colour-links.webp",
    },
}


# Puzzles come from our server. The public files hold one practice board per game,
# which never was or will be a puzzle of the day, and nothing that makes them.
COMPILED = re.compile(r"dartProgram|dart2js|\bdart:|WebAssembly|sourceMappingURL", re.I)
MAKES_PUZZLES = re.compile(r"generat|\bseed|seed\b|shuffl|solver|solutions?For|Math\.random|getRandomValues|crypto\.subtle", re.I)
LISTS_PUZZLES = re.compile(r"""["'][A-Z]{16,}["']|(?:-?\d+\s*,\s*){15}-?\d+|["']kind["']\s*:""")
FULL_DATE = re.compile(r"\b20\d\d-\d\d-\d\d\b")


def puzzle_leaks(name, source):
    """Says what in a file of the puzzle page belongs on our server only."""
    found = [f"{what}: {match[0][:60]}" for what, rule in (
        ("compiled code", COMPILED), ("makes puzzles", MAKES_PUZZLES), ("lists puzzles", LISTS_PUZZLES),
    ) if (match := rule.search(source))]
    # page.js names the day of puzzle #1. More dates would be a list of days.
    if len(set(FULL_DATE.findall(source))) > (name == "page.js"):
        found.append("lists days")
    if len(source.encode()) > 60_000:
        found.append("too large for a page of this site")
    return found


def response_headers(source, path):
    """Apply a Cloudflare Pages _headers file: every matching rule counts, a
    repeated name is joined with a comma, and "! Name" removes it."""
    headers, active = {}, False
    for line in source.splitlines():
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        if not line[0].isspace():
            active = bool(re.fullmatch(".*".join(map(re.escape, line.strip().split("*"))), path))
        elif active:
            rule = line.strip()
            if rule.startswith("!"):
                headers.pop(rule[1:].strip().lower(), None)
            else:
                name, value = (part.strip() for part in rule.split(":", 1))
                name = name.lower()
                headers[name] = f"{headers[name]}, {value}" if name in headers else value
    return headers


class Page(HTMLParser):
    def __init__(self, source):
        super().__init__()
        self.links, self.resources, self.inline, self.script = [], [], [], False
        self.feed(source)

    def handle_starttag(self, tag, attributes):
        values = dict(attributes)
        if tag == "a" and "href" in values:
            self.links.append(values["href"])
        if tag == "link" and values.get("rel") != "canonical":
            self.resources.append(values["href"])
        if tag in ("script", "img"):
            self.resources.append(values.get("src", ""))
        self.script = tag == "script"
        if tag == "style" or any(name == "style" or name.startswith("on") for name in values):
            self.inline.append(tag)

    def handle_data(self, value):
        if self.script and value.strip():
            self.inline.append(value)

    def handle_endtag(self, tag):
        self.script = False


class WebPagesTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        temporary = tempfile.TemporaryDirectory()
        cls.addClassCleanup(temporary.cleanup)
        cls.root = Path(temporary.name) / "source"
        shutil.copytree(ROOT, cls.root, ignore=shutil.ignore_patterns(".git", "dist", "__pycache__"))
        for folder in PUBLISHED:
            (cls.root / folder / "private.txt").write_text("not a publication input")
        cls.output = cls.build(cls.root)
        cls.headers = (cls.output / "_headers").read_text()

    @staticmethod
    def build(root):
        subprocess.run([sys.executable, "scripts/build.py"], cwd=root, capture_output=True, check=True)
        return root / "dist"

    @staticmethod
    def files(folder):
        return {path.relative_to(folder).as_posix() for path in folder.rglob("*") if path.is_file()}

    def test_build_publishes_only_the_listed_page_files(self):
        for folder, expected in PUBLISHED.items():
            with self.subTest(folder=folder):
                self.assertEqual(self.files(self.output / folder), expected)
                for name in expected - (MADE if folder == "play" else set()):
                    self.assertEqual((self.output / folder / name).read_bytes(), (ROOT / folder / name).read_bytes())

    def test_no_puzzles_and_nothing_that_makes_them_is_published(self):
        for path in self.output.rglob("*"):
            if not path.is_file():
                continue
            name = path.relative_to(self.output).as_posix()
            with self.subTest(file=name):
                self.assertNotIn(path.suffix, {".dart", ".wasm", ".map", ".ts", ".jsonl", ".gz", ".zip"})
                if path.suffix not in {".png", ".webp"}:
                    self.assertIsNone(COMPILED.search(path.read_text()))
                if path.suffix == ".js" and name != "versions.js":
                    self.assertTrue(name.startswith("play/") or name == "get/get.js", name)
        for name in {name for name in PUBLISHED["play"] if not name.endswith("share.png")} - BOARDS:
            with self.subTest(file=f"play/{name}"):
                self.assertIn(Path(name).suffix, {".html", ".css", ".js"})
                self.assertEqual(puzzle_leaks(name, (self.output / "play" / name).read_text()), [])

    def test_the_repository_holds_no_puzzle_lists_or_compiled_code(self):
        files = [path.relative_to(ROOT) for folder in ("play", "scripts", "tests") for path in (ROOT / folder).rglob("*")
                 if path.is_file() and "__pycache__" not in path.parts]
        self.assertEqual([str(path) for path in files if path.suffix in {".dart", ".wasm", ".map", ".jsonl"}], [])
        self.assertEqual({str(path) for path in files if path.parts[0] == "play" and path.suffix not in {".html", ".css", ".js", ".png"}},
                         {"play/games/README.md", "play/practice/pages.json", *(f"play/{name}" for name in BOARDS)})

    def test_every_game_has_one_practice_board_without_a_date(self):
        kinds = set()
        for slug, page in GAME_PAGES.items():
            with self.subTest(game=slug):
                source = (self.output / f"play/{slug}/board.json").read_text()
                board = json.loads(source)
                self.assertIsInstance(board, dict)
                self.assertEqual(board["kind"], page["kind"])
                self.assertLess(len(source), 1_000)
                self.assertNotRegex(source, FULL_DATE)
                self.assertFalse({"date", "v", "days", "boards"} & set(board))
                kinds.add(board["kind"])
        self.assertEqual({page["file"] for page in GAME_PAGES.values()}, set(GAMES))
        self.assertEqual(len(kinds), len(GAMES))

    def test_every_game_page_is_short_and_has_its_own_words_and_picture(self):
        titles, descriptions = set(), set()
        for slug, page in GAME_PAGES.items():
            with self.subTest(game=slug):
                source = (self.output / f"play/{slug}/index.html").read_text()
                self.assertNotRegex(source, r"\$\w|<!--|@versava")
                self.assertIn(f'<link rel="canonical" href="https://puzzle.versava.net/play/{slug}/">', source)
                self.assertIn(f"<h1>{page['name']}</h1>", source)
                self.assertLessEqual(len(f"{page['title']} | Daily Pause"), 65)
                self.assertLessEqual(len(page["description"]), 160)
                self.assertLessEqual(sum(len(line.split()) for line in page["rules"] + page["tips"]), 65)
                titles.add(page["title"])
                descriptions.add(page["description"])
                links = Page(source).links
                self.assertEqual([links.count(STORE), links.count("/play/")], [1, 1])
                self.assertEqual({link for link in links if link.startswith("/play/")} - {"/play/"},
                                 {f"/play/{other}/" for other in GAME_PAGES if other != slug})
                picture = (self.output / f"play/{slug}/share.png").read_bytes()
                self.assertEqual((int.from_bytes(picture[16:20], "big"), int.from_bytes(picture[20:24], "big")), (1200, 630))
                self.assertLess(len(picture), 40_000)
        self.assertEqual([len(titles), len(descriptions)], [len(GAMES)] * 2)
        links = Page((self.output / "play/index.html").read_text()).links
        self.assertEqual([links.count(f"/play/{slug}/") for slug in GAME_PAGES], [1] * len(GAMES))

    def test_search_engines_get_every_public_page_and_nothing_else(self):
        sitemap = (self.output / "sitemap.xml").read_text()
        paths = re.findall(r"<loc>https://puzzle\.versava\.net(/[^<]*)</loc>", sitemap)
        self.assertEqual(sorted(paths), sorted(["/", "/play/", *(f"/play/{slug}/" for slug in GAME_PAGES),
                                                "/press/", "/support/", "/privacy/", "/terms/"]))
        for path in paths:
            with self.subTest(path=path):
                source = (self.output / path[1:] / "index.html").read_text()
                self.assertNotIn("noindex", source)
                self.assertRegex(source, rf'rel="canonical" href="https://puzzle\.versava\.net{path}"')
        self.assertIn("Sitemap: https://puzzle.versava.net/sitemap.xml", (self.output / "robots.txt").read_text())

    def test_the_puzzle_check_notices_what_must_stay_private(self):
        for name, source in {
            "compiled code": "(function dartProgram(){})()",
            "binary code": "WebAssembly.instantiateStreaming(fetch('/play/x'))",
            "a generator": "export function generateBoard(size) {}",
            "a seed": "const seed = 'example';",
            "a solver": "import {solver} from './x.js';",
            "random boards": "cells[Math.floor(Math.random() * 9)] = 1;",
            "a region map": "const board = 'AAAABBBBCCCCDDDD';",
            "a number list": f"const givens = {[1, 2, 3, 4] * 4};",
            "a puzzle": '{"v":1,"kind":"example"}',
            "a calendar": "const days = {'2031-01-01': 1, '2031-01-02': 2};",
        }.items():
            with self.subTest(leak=name):
                self.assertNotEqual(puzzle_leaks("page.js", source), [])
        self.assertEqual(puzzle_leaks("page.js", "const FIRST_DAY = '2031-01-01'; // puzzle #1"), [])

    def test_each_page_has_its_own_strict_content_security_policy(self):
        closed = {"default-src": "'none'", "style-src": "'self'", "img-src": "'self'",
                  "form-action": "'none'", "frame-ancestors": "'none'", "base-uri": "'none'"}
        for path, extra in {
            "/play/": {"script-src": "'self'", "connect-src": "'self'"},
            "/play/star-battle/": {"script-src": "'self'", "connect-src": "'self'"},
            "/press/": {},
            "/get/": {"script-src": "'self'"},
        }.items():
            with self.subTest(path=path):
                headers = response_headers(self.headers, path)
                policy = [part.strip().split(" ", 1) for part in headers["content-security-policy"].split(";")]
                self.assertEqual(len(policy), len(closed | extra))
                self.assertEqual(dict(policy), closed | extra)
                self.assertEqual(headers["x-content-type-options"], "nosniff")
        self.assertNotIn("script-src", response_headers(self.headers, "/")["content-security-policy"])

    def test_browsers_check_for_a_changed_page_on_every_visit(self):
        for path in ("/play/", "/play/page.js", "/play/page.css", "/play/kit.js", "/play/offline.js", "/play/play.js", "/play/games/light-up.js", "/play/games/light-up.css", "/get/", "/get/get.js"):
            with self.subTest(path=path):
                self.assertEqual(response_headers(self.headers, path)["cache-control"], "public, max-age=0, must-revalidate")
        for path in ("/press/daily-pause-app-icon.png", "/press/images/star-battle.png"):
            with self.subTest(path=path):
                self.assertEqual(response_headers(self.headers, path)["cache-control"], "public, max-age=86400")
        self.assertNotIn("cache-control", response_headers(self.headers, "/press/"))

    def test_pages_use_only_published_local_files_and_nothing_inline(self):
        for route in ("index.html", "play/index.html", "press/index.html", "get/index.html", *(f"play/{name}" for name in MADE)):
            page = Page((self.output / route).read_text())
            with self.subTest(route=route):
                self.assertEqual(page.inline, [])
                for resource in page.resources:
                    self.assertRegex(resource, r"^/[^/]")
                    self.assertTrue((self.output / resource[1:]).is_file(), resource)

    def test_homepage_leads_with_the_app_store_then_play_and_links_press(self):
        links = Page((self.output / "index.html").read_text()).links
        self.assertEqual([links.count(target) for target in (STORE, "/play/", "/press/")], [1, 1, 1])
        self.assertLess(links.index(STORE), links.index("/play/"))

    def test_play_page_has_one_app_store_button(self):
        source = (self.output / "play/index.html").read_text()
        self.assertEqual(Page(source).links.count(STORE), 1)
        self.assertIn("Get the iPhone app", source)

    def test_download_page_offers_the_app_store_and_the_browser_puzzle(self):
        page = Page((self.output / "get/index.html").read_text())
        self.assertEqual([page.links.count(target) for target in (STORE, "/play/")], [1, 1])
        self.assertEqual(page.resources.count("/get/app-store-badge.svg"), 1)

    def test_download_page_link_preview_is_a_published_picture(self):
        source = (self.output / "get/index.html").read_text()
        self.assertIn('<meta property="og:image" content="https://puzzle.versava.net/get/share.png">', source)
        picture = (self.output / "get/share.png").read_bytes()
        self.assertEqual((int.from_bytes(picture[16:20], "big"), int.from_bytes(picture[20:24], "big")), (1200, 630))

    def test_download_page_sends_only_iphone_and_ipad_to_the_app_store(self):
        script = """
          const [source, userAgent, platform, touch] = process.argv.slice(1);
          let gone = '';
          new Function('navigator', 'location', 'document', source)(
            {userAgent, platform, maxTouchPoints: Number(touch)},
            {replace: (url) => { gone = url; }},
            {querySelector: () => ({href: 'STORE'})});
          process.stdout.write(gone);"""
        node = os.environ.get("NODE_BIN") or shutil.which("node")
        self.assertTrue(node, "Node.js is required for browser-runtime tests; set NODE_BIN if needed")
        source = (self.output / "get/get.js").read_text()
        for name, agent, platform, touch, expected in (
            ("iPhone", "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X)", "iPhone", 5, "STORE"),
            ("iPhone in an app", "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) Mobile/15E148 musical_ly BytedanceWebview", "iPhone", 5, "STORE"),
            ("iPad as a Mac", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", "MacIntel", 5, "STORE"),
            ("iPad", "Mozilla/5.0 (iPad; CPU OS 18_5 like Mac OS X)", "iPad", 5, "STORE"),
            ("Mac", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", "MacIntel", 0, ""),
            ("Android", "Mozilla/5.0 (Linux; Android 15; Pixel 9)", "Linux armv81", 5, ""),
            ("Windows with a touch screen", "Mozilla/5.0 (Windows NT 10.0; Win64; x64)", "Win32", 10, ""),
        ):
            with self.subTest(device=name):
                result = subprocess.run([node, "-e", script, "--", source, agent, platform, str(touch)], capture_output=True, text=True, check=True)
                self.assertEqual(result.stdout, expected)

    def test_the_site_offers_one_free_puzzle_a_day_with_a_different_game(self):
        play, home = ((self.output / route).read_text() for route in ("play/index.html", "index.html"))
        self.assertIn("A Different Game Every Day", re.search(r"<title>(.*?)</title>", play)[1])
        self.assertRegex(re.search(r'name="description" content="(.*?)"', play)[1], r"^Play a free logic puzzle .*different game every day")
        self.assertIn("A different game every day", home)

    def test_every_game_has_a_short_rule_line_and_the_page_knows_its_files(self):
        page = (self.output / "play/page.js").read_text()
        self.assertEqual(set(re.findall(r"\w+: '([a-z-]+)'", re.search(r"const GAMES = \{(.*?)\}", page, re.S)[1])), set(GAMES))
        for game in GAMES:
            source = (self.output / f"play/games/{game}.js").read_text()
            with self.subTest(game=game):
                rule = re.search(r"^ +rule: '(.*)',$", source, re.M)[1]
                self.assertLessEqual(len(rule.replace("\\u00a0", " ").split()), 10, rule)
                tip = re.search(r"^ +tip: '(.*)',$", source, re.M)
                if tip:
                    self.assertLessEqual(len(tip[1].split()), 10, tip[1])

    def test_play_board_shows_words_until_the_puzzle_is_ready(self):
        source = (self.output / "play/index.html").read_text()
        self.assertRegex(source, r'<div id="board"[^>]*><p class="loading">Loading…')

    def test_shared_link_shows_a_published_picture(self):
        source = (self.output / "play/index.html").read_text()
        self.assertIn('<meta property="og:image" content="https://puzzle.versava.net/play/share.png">', source)
        picture = (self.output / "play/share.png").read_bytes()
        self.assertEqual(picture[:8], b"\x89PNG\r\n\x1a\n")
        self.assertEqual((int.from_bytes(picture[16:20], "big"), int.from_bytes(picture[20:24], "big")), (1200, 630))
        self.assertLess(len(picture), 40_000)

    def test_play_page_stays_short_on_words(self):
        source = (self.output / "play/index.html").read_text()
        body = re.sub(r"<(details|noscript)\b.*?</\1>|<p id=\"keys-help\".*?</p>|<footer.*?</footer>", " ", source.split("<body>")[1], flags=re.S)
        self.assertLessEqual(len(re.sub(r"<[^>]+>", " ", body).split()), 70)

    def test_pages_use_the_support_address_and_have_no_work_notes(self):
        # The puzzle page only links the support page.
        play = (self.output / "play/index.html").read_text()
        self.assertIn("/support/", Page(play).links)
        self.assertNotRegex(play, r"@versava|<!--")
        for route in ("index.html", "press/index.html"):
            source = (self.output / route).read_text()
            with self.subTest(route=route):
                mail = [link for link in Page(source).links if link.startswith("mailto:")]
                self.assertEqual(set(mail), {"mailto:support@versava.net"})
                self.assertEqual(set(re.findall(r"[\w.+-]+@versava\.net", source)), {"support@versava.net"})
                self.assertEqual(set(re.findall(r"<!--.*?-->", source, re.S)), {"<!--email_off-->", "<!--/email_off-->"})


if __name__ == "__main__":
    unittest.main()
