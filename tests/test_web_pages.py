from html.parser import HTMLParser
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import unittest


ROOT = Path(__file__).resolve().parents[1]
STORE = "https://apps.apple.com/app/id6817787046"
PUBLISHED = {
    "play": {"index.html", "play.css", "play.js", "puzzles.json", "share.png"},
    "press": {
        "index.html", "press.css", "daily-pause-app-icon.png",
        "images/colour-links-puzzle.png", "images/colour-links-solved.png",
        "images/number-trail.png", "images/star-battle.png",
    },
}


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
        for folder in ("play", "press"):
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

    def test_puzzle_file_passes_the_independent_validator(self):
        result = subprocess.run([sys.executable, "scripts/validate_web_puzzles.py"],
                                cwd=ROOT, capture_output=True, text=True)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn("exactly one solution: 365", result.stdout)

    def test_puzzle_validator_rejects_a_changed_board(self):
        data = json.loads((ROOT / "play/puzzles.json").read_text())
        data["puzzles"][1] = data["puzzles"][0]
        with tempfile.TemporaryDirectory() as directory:
            changed = Path(directory) / "puzzles.json"
            changed.write_text(json.dumps(data))
            result = subprocess.run([sys.executable, "scripts/validate_web_puzzles.py", str(changed)],
                                    cwd=ROOT, capture_output=True, text=True)
        self.assertEqual(result.returncode, 1)
        self.assertIn("same board as puzzle 0", result.stderr)

    def test_build_publishes_only_the_listed_play_and_press_files(self):
        for folder, expected in PUBLISHED.items():
            with self.subTest(folder=folder):
                self.assertEqual(self.files(self.output / folder), expected)
                for name in expected:
                    self.assertEqual((self.output / folder / name).read_bytes(), (ROOT / folder / name).read_bytes())

    def test_each_page_has_its_own_strict_content_security_policy(self):
        closed = {"default-src": "'none'", "style-src": "'self'", "img-src": "'self'",
                  "form-action": "'none'", "frame-ancestors": "'none'", "base-uri": "'none'"}
        for path, extra in {
            "/play/": {"script-src": "'self'", "connect-src": "'self'"},
            "/press/": {},
        }.items():
            with self.subTest(path=path):
                headers = response_headers(self.headers, path)
                policy = [part.strip().split(" ", 1) for part in headers["content-security-policy"].split(";")]
                self.assertEqual(len(policy), len(closed | extra))
                self.assertEqual(dict(policy), closed | extra)
                self.assertEqual(headers["x-content-type-options"], "nosniff")
        self.assertNotIn("script-src", response_headers(self.headers, "/")["content-security-policy"])

    def test_browsers_check_for_changed_puzzles_on_every_visit(self):
        for path in ("/play/", "/play/play.js", "/play/play.css", "/play/puzzles.json"):
            with self.subTest(path=path):
                self.assertEqual(response_headers(self.headers, path)["cache-control"], "public, max-age=0, must-revalidate")
        for path in ("/press/daily-pause-app-icon.png", "/press/images/star-battle.png"):
            with self.subTest(path=path):
                self.assertEqual(response_headers(self.headers, path)["cache-control"], "public, max-age=86400")
        self.assertNotIn("cache-control", response_headers(self.headers, "/press/"))

    def test_pages_use_only_published_local_files_and_nothing_inline(self):
        for route in ("index.html", "play/index.html", "press/index.html"):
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
        self.assertIn("Get all eight games", source)

    def test_play_board_shows_words_until_the_puzzle_is_ready(self):
        source = (self.output / "play/index.html").read_text()
        self.assertRegex(source, r'<div id="board"[^>]*><p class="loading">Loading…')

    def test_shared_link_shows_a_published_picture(self):
        source = (self.output / "play/index.html").read_text()
        self.assertIn('<meta property="og:image" content="https://puzzle.versava.net/play/share.png">', source)
        picture = (self.output / "play/share.png").read_bytes()
        self.assertEqual(picture[:8], b"\x89PNG\r\n\x1a\n")
        self.assertEqual((int.from_bytes(picture[16:20], "big"), int.from_bytes(picture[20:24], "big")), (1200, 630))

    def test_play_page_stays_short_on_words(self):
        source = (self.output / "play/index.html").read_text()
        body = re.sub(r"<(details|noscript)\b.*?</\1>|<p id=\"keys-help\".*?</p>|<footer.*?</footer>", " ", source.split("<body>")[1], flags=re.S)
        self.assertLessEqual(len(re.sub(r"<[^>]+>", " ", body).split()), 70)

    def test_pages_use_the_support_address_and_have_no_work_notes(self):
        for route in ("index.html", "play/index.html", "press/index.html"):
            source = (self.output / route).read_text()
            with self.subTest(route=route):
                mail = [link for link in Page(source).links if link.startswith("mailto:")]
                self.assertEqual(set(mail), {"mailto:support@versava.net"})
                self.assertEqual(set(re.findall(r"[\w.+-]+@versava\.net", source)), {"support@versava.net"})
                self.assertEqual(set(re.findall(r"<!--.*?-->", source, re.S)), {"<!--email_off-->", "<!--/email_off-->"})


if __name__ == "__main__":
    unittest.main()
