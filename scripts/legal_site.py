"""Render public and testing documents from checksummed, retained Markdown editions."""

import hashlib
import html
import json
from pathlib import Path
import re
from urllib.parse import urlsplit

from validate_client_support import load as load_client_support


EDITION = re.compile(r"[a-z0-9][a-z0-9.-]{0,63}")
CHANNELS = ("alpha", "beta", "public")
FILES = {channel: {kind: f"{kind}-{channel}.md" for kind in ("terms", "privacy")} for channel in CHANNELS}
HOST = "https://puzzle.versava.net"
MAX_LEGAL_SOURCE_BYTES = 256 * 1024
MAX_LEGAL_INFO_BYTES = 1024 * 1024


def _object(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"Duplicate JSON key: {key}")
        result[key] = value
    return result


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"), object_pairs_hook=_object)


def load_editions(root):
    legal = root / "legal"
    current = read_json(legal / "current.json")
    if set(current) != {"schemaVersion", *(f"{channel}Edition" for channel in CHANNELS)} or type(current["schemaVersion"]) is not int or current["schemaVersion"] != 2:
        raise ValueError("Invalid current legal edition metadata")
    for channel in CHANNELS:
        value = current[f"{channel}Edition"]
        if not isinstance(value, str) or not EDITION.fullmatch(value):
            raise ValueError(f"Invalid {channel} edition identifier")
    editions = {}
    for folder in sorted(legal.iterdir()):
        if not folder.is_dir():
            continue
        if folder.is_symlink() or not EDITION.fullmatch(folder.name):
            raise ValueError("Invalid legal edition directory")
        manifest = read_json(folder / "manifest.json")
        if set(manifest) != {"schemaVersion", "edition", "channel", "documents"} or type(manifest["schemaVersion"]) is not int or manifest["schemaVersion"] != 1 or manifest["edition"] != folder.name or manifest["channel"] not in CHANNELS:
            raise ValueError(f"Invalid legal manifest: {folder.name}")
        channel = manifest["channel"]
        if f"-{channel}." not in folder.name:
            raise ValueError("Legal edition does not match its channel")
        if not isinstance(manifest["documents"], dict) or set(manifest["documents"]) != set(FILES[channel]):
            raise ValueError("Both Terms and Privacy documents are required")
        texts = {}
        for kind, filename in FILES[channel].items():
            entry = manifest["documents"][kind]
            if not isinstance(entry, dict) or set(entry) != {"file", "sha256"} or entry["file"] != filename or not isinstance(entry["sha256"], str) or not re.fullmatch(r"[a-f0-9]{64}", entry["sha256"]):
                raise ValueError(f"Invalid legal source entry: {kind}")
            source = folder / filename
            if source.is_symlink():
                raise ValueError("Legal sources must not be symlinks")
            data = source.read_bytes()
            if not data or len(data) > MAX_LEGAL_SOURCE_BYTES:
                raise ValueError(f"Invalid legal source size: {folder.name}/{filename}")
            if hashlib.sha256(data).hexdigest() != entry["sha256"]:
                raise ValueError(f"Frozen legal source changed: {folder.name}/{filename}")
            text = data.decode("utf-8")
            if not re.search(rf"^Version: {re.escape(folder.name)} · Updated: .+$", text, re.M):
                raise ValueError("Legal source edition does not match its manifest")
            texts[kind] = text
        editions[folder.name] = (manifest, texts)
    for channel in CHANNELS:
        edition = current[f"{channel}Edition"]
        if edition not in editions or editions[edition][0]["channel"] != channel:
            raise ValueError(f"Current {channel} edition is missing or uses another channel")
    return current, editions


def render_legal_info(current, editions):
    """Create deterministic JSON bundles from verified, retained source bytes.

    The current aliases support discovery. An installed app reads its exact
    edition so changing an alias cannot replace an accepted agreement.
    """
    generated = {}
    for edition, (manifest, texts) in editions.items():
        channel = manifest["channel"]
        documents = {}
        for kind, filename in FILES[channel].items():
            text = texts[kind]
            data = text.encode("utf-8")
            title = text.splitlines()[0] if text else ""
            if not title.startswith("# ") or not title[2:].strip() or len(title[2:]) > 256:
                raise ValueError(f"Legal source must start with a document title: {edition}/{filename}")
            if not data or len(data) > MAX_LEGAL_SOURCE_BYTES:
                raise ValueError(f"Invalid legal source size: {edition}/{filename}")
            checksum = hashlib.sha256(data).hexdigest()
            if checksum != manifest["documents"][kind]["sha256"]:
                raise ValueError(f"Legal JSON source checksum mismatch: {edition}/{filename}")
            documents[kind] = {
                "title": title[2:],
                "format": "markdown",
                "text": text,
                "sourceUrl": f"{HOST}/legal/{edition}/{filename}",
                "readerUrl": f"{HOST}/legal/{edition}/{kind}/",
                "sha256": checksum,
            }
        payload = {
            "schemaVersion": 1,
            "channel": channel,
            "edition": edition,
            "documents": documents,
        }
        serialized = (json.dumps(payload, ensure_ascii=False, indent=2) + "\n").encode("utf-8")
        if len(serialized) > MAX_LEGAL_INFO_BYTES:
            raise ValueError(f"Legal JSON bundle exceeds its size limit: {edition}")
        generated[f"legal/v1/editions/{edition}.json"] = serialized
    for channel in ("public", "beta"):
        edition = current[f"{channel}Edition"]
        generated[f"legal/v1/{channel}.json"] = generated[f"legal/v1/editions/{edition}.json"]
    return generated


def load_reader_drafts(root, current, editions):
    """Read build-only display controls; agreement sources and APIs stay exact."""
    path = root / "legal" / "reader-drafts.json"
    if path.is_symlink():
        raise ValueError("Legal reader draft configuration must not be a symlink")
    config = read_json(path)
    if (not isinstance(config, dict)
            or set(config) != {"schemaVersion", "publicDraftEditions"}
            or type(config["schemaVersion"]) is not int
            or config["schemaVersion"] != 1
            or not isinstance(config["publicDraftEditions"], list)):
        raise ValueError("Invalid legal reader draft configuration")
    drafts = config["publicDraftEditions"]
    if any(not isinstance(edition, str) or not EDITION.fullmatch(edition) for edition in drafts):
        raise ValueError("Invalid public reader draft edition identifier")
    if len(drafts) != len(set(drafts)):
        raise ValueError("Duplicate public reader draft edition")
    for edition in drafts:
        if edition not in editions or editions[edition][0]["channel"] != "public":
            raise ValueError("Public reader draft must identify an existing public edition")
        if edition != current["publicEdition"]:
            raise ValueError("Only the current public edition may be a reader draft")
    return frozenset(drafts)


def render_document(text):
    """Render one trusted help link; escape all other source markup as text."""
    output, sections, paragraph, list_item = [], [], [], []
    seen = set()
    in_list = False

    def inline(value):
        support_url = f"{HOST}/support/"
        help_link = f"[account help]({support_url})"

        def plain(part):
            escaped = html.escape(part)
            for address in ("support@versava.net", "privacy@versava.net"):
                escaped = escaped.replace(address, f'<!--email_off--><a href="mailto:{address}">{address}</a><!--/email_off-->')
            return escaped.replace(support_url, f'<a href="/support/">{support_url}</a>')

        return '<a href="/support/">account help</a>'.join(
            plain(part) for part in value.split(help_link)
        )

    def flush():
        if paragraph:
            value = " ".join(paragraph)
            css = ' class="version"' if value.startswith(("Version:", "Updated:")) else ""
            output.append(f"<p{css}>{inline(value)}</p>")
            paragraph.clear()

    def flush_list_item():
        if list_item:
            output.append(f"<li>{inline(' '.join(list_item))}</li>")
            list_item.clear()

    def close_list():
        nonlocal in_list
        flush_list_item()
        if in_list:
            output.append("</ul>")
            in_list = False

    for line in text.splitlines():
        if not line.strip():
            flush()
            close_list()
            continue
        heading = re.fullmatch(r"(#{1,3}) (.+)", line)
        if heading:
            flush()
            close_list()
            level, title = len(heading[1]), heading[2]
            anchor = "section-" + re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")
            while anchor in seen:
                anchor += "-next"
            seen.add(anchor)
            output.append(f'<h{level} id="{anchor}">{inline(title)}</h{level}>')
            if level == 2:
                sections.append((anchor, title))
        elif line.startswith("- "):
            flush()
            flush_list_item()
            if not in_list:
                output.append("<ul>")
                in_list = True
            list_item.append(line[2:].strip())
        elif in_list and line.startswith(("  ", "\t")):
            list_item.append(line.strip())
        else:
            close_list()
            paragraph.append(line.strip())
    flush()
    close_list()
    return "\n".join(output), sections


def _navigation(sections):
    return '<nav aria-label="Document sections">' + "".join(f'<a href="#{anchor}">{html.escape(title)}</a>' for anchor, title in sections) + "</nav>"


def render_pages(root, current, editions):
    reader_drafts = load_reader_drafts(root, current, editions)
    home = (root / "index.html").read_text(encoding="utf-8")
    header = re.search(r'<header class="site-header">.*?</header>', home, re.S)
    footer = re.search(r'<footer class="site-footer">.*?</footer>', home, re.S)
    if not header or not footer:
        raise ValueError("Homepage shared navigation is missing")
    pages = {}

    def page(title, body, path, active=None, testing=False):
        navigation = header[0]
        if active:
            navigation = navigation.replace(f'href="{active}"', f'href="{active}" aria-current="page"')
        robots = '<meta name="robots" content="noindex, follow">' if testing else ""
        dynamic_versions = '<script src="/versions.js" defer></script>' if path == "/versions/" and (root / "releases/index.json").is_file() else ""
        return f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(title)} | Daily Pause</title><meta name="description" content="{html.escape(title)} for Daily Pause by Versava Limited.">{robots}
<link rel="canonical" href="{HOST}{path}"><link rel="icon" href="/brand.svg" type="image/svg+xml"><link rel="stylesheet" href="/styles.css">{dynamic_versions}</head>
<body><a class="skip-link" href="#main">Skip to content</a>{navigation}{body}{footer[0]}</body></html>
'''

    def add(path, content):
        pages[path.lstrip("/") + "index.html"] = content

    for edition, (manifest, texts) in editions.items():
        channel = manifest["channel"]
        label = "Public" if channel == "public" else channel.title()
        testing = channel != "public"
        historical = channel == "alpha"
        context = ("Historical Alpha testing documents." if historical else
                   "For invited Beta testing." if testing else "Public app and website documents.")
        for kind, text in texts.items():
            public_draft = channel == "public" and edition in reader_drafts
            if public_draft:
                text = re.sub(r"^Version: [^\n]+ · Updated: (.+)$", r"Updated: \1", text, flags=re.M)
            article, sections = render_document(text)
            title = text.splitlines()[0].removeprefix("# ")
            permanent = f"/legal/{edition}/{kind}/"
            edition_link = "" if public_draft else f' <a href="{permanent}">Permanent link to this edition</a>.'
            nav = _navigation(sections)
            body = f'''<main id="main" class="document-page page-width">
<p class="breadcrumb"><a href="/">Daily Pause</a> / {label} documents</p>
<details class="mobile-contents"><summary>On this page</summary>{nav}</details>
<div class="document-layout"><aside class="contents"><p class="contents-label">On this page</p>{nav}</aside>
<div><p class="document-status">{context}{edition_link}</p>
<article class="document" data-policy-document="{kind}" data-policy-channel="{channel}" data-policy-edition="{edition}" aria-label="{html.escape(title)}">{article}</article>
<div class="document-end"><a href="/support/">Contact support</a><a href="/legal/{edition}/{FILES[channel][kind]}">Save the original text</a><a href="#main">Back to top</a></div>
</div></div></main>'''
            add(permanent, page(title, body, permanent, testing=testing))
            if edition == current[f"{channel}Edition"]:
                canonical = f"/{kind}/" if channel == "public" else f"/{channel}/{kind}/"
                add(canonical, page(title, body, canonical, active=canonical, testing=testing))
        edition_body = f'''<main id="main" class="support-page page-width"><p class="eyebrow">{label} document edition</p><h1>{html.escape(edition)}</h1>
<p class="support-intro">The retained Terms and Privacy Notice for this edition.</p><ul class="edition-list">
<li><a href="/legal/{edition}/terms/">{html.escape(texts["terms"].splitlines()[0].removeprefix("# "))}</a></li>
<li><a href="/legal/{edition}/privacy/">{html.escape(texts["privacy"].splitlines()[0].removeprefix("# "))}</a></li>
<li><a href="/legal/{edition}/manifest.json">Source checksums</a></li></ul><p><a href="/legal/">Current public documents</a></p></main>'''
        add(f"/legal/{edition}/", page(f"{label} document edition", edition_body, f"/legal/{edition}/", testing=testing))
    add("/legal/", page("Legal documents", '<main id="main" class="support-page page-width"><p class="eyebrow">Daily Pause</p><h1>Legal documents</h1><p class="support-intro">The current Terms and Privacy Notice.</p><ul class="edition-list"><li><a href="/terms/">Terms of Use</a></li><li><a href="/privacy/">Privacy Notice</a></li></ul></main>', "/legal/", testing=True))
    beta = '''<main id="main" class="support-page page-width"><p class="eyebrow">Invited testing</p><h1>Daily Pause Beta</h1>
<p class="support-intro">Daily Pause is currently tested on iPhone through TestFlight. Read the documents for that testing programme.</p>
<ul class="edition-list"><li><a href="/beta/terms/">Beta Testing Terms</a></li><li><a href="/beta/privacy/">Beta Privacy Notice</a></li><li><a href="/versions/">Current app versions</a></li></ul>
<p>Production paid purchases and subscriptions remain disabled. Designated TestFlight builds may display publisher banners and offer optional rewarded videos when separate advertising controls and privacy choices permit it. Publisher ad requests are non-personalised and use Google’s applicable consent and refusal flow; Ad privacy options is available where required. Verified ad-funded grants need an account-bound ticket and Google’s signed completion callback. Designated TestFlight builds may test monthly Daily Pause Plus subscriptions, supported star and diamond consumables, and the one-time Remove Ads product in Apple's Sandbox without real charges when testing controls permit it. The revised Plus product banks two diamonds per eligible paid UTC day, including missed days that can be claimed after cancellation or expiry. Active verified Plus also covers eligible reward benefits directly: the capped daily star bonus, selected supported Past-day unlocks, and hints two and three. These direct benefits require active coverage; banked paid diamonds remain separate. It does not include all-pack access or automatic-ad removal; verified legacy all-packs rights remain separate. Individual cash-pack checkout is disabled, including its purchase tests. Production Remove Ads checkout remains disabled. Labelled Google sample videos do not grant stars, past-day access or paid hints.</p>
<p>Read and accept the testing Terms and acknowledge the Privacy Notice inside the app before starting. Visiting this site does not accept them or enrol you in testing.</p>
<p><a href="/terms/">Public Terms of Use</a> · <a href="/privacy/">Public Privacy Notice</a> · <a href="/support/">Support</a></p></main>'''
    add("/beta/", page("Beta testing", beta, "/beta/", active="/beta/", testing=True))
    support = '''<main id="main" class="support-page page-width"><p class="eyebrow">Daily Pause help</p><h1>Here to help.</h1>
<p class="support-intro">Questions about a puzzle, your account, or your privacy? Contact Versava.</p>
<section class="contact-card"><h2>Email support</h2><!--email_off--><a class="contact-email" href="mailto:support@versava.net?subject=Daily%20Pause%20support">support@versava.net</a><!--/email_off-->
<p>For an app issue, include the app version, what happened and whether you were playing as a guest or using a linked account.</p></section>
<section class="support-section"><h2>Reporting a problem</h2><p>Tell us what you expected and what happened. Screenshots can help; remove unrelated personal information. Do not include passwords, access tokens or payment-card details.</p></section>
<section class="support-section"><!--email_off--><h2>Account and privacy requests</h2>
<p>Supported app versions provide <strong>Request my data</strong> through <strong>Account → Help &amp; about → Contact support</strong>. For other access, correction, erasure or portability requests, or if those controls are unavailable, contact <a href="mailto:privacy@versava.net">privacy@versava.net</a>.</p>
<p>We may reasonably verify ownership. Do not email passwords, access tokens or other usable account credentials.</p>
<p>See our <a href="/privacy/">Public Privacy Notice</a> for personal-data handling, privacy rights, request arrangements and EU representative details.</p><!--/email_off--></section>
<section class="support-section"><h2>Deleting your account</h2>
<p>Choose <strong>Account → Help &amp; about → Delete account</strong>, immediately below Contact support, to open the in-app confirmation.</p>
<p>After the service accepts the request, your account is suspended and deletion is in progress. The app signs out and clears that account’s local data. It does not display a deletion date. To cancel deletion, contact <!--email_off--><a href="mailto:support@versava.net">support@versava.net</a><!--/email_off--> immediately with your support code.</p>
<p>Final deletion ends account access and removes balances, progress, unlocks and unclaimed rewards. Signing out or uninstalling does not cancel a scheduled deletion request or itself delete server-held records.</p></section>
<section class="support-section"><h2>Subscriptions and purchase recovery</h2>
<p>Account deletion does not cancel Apple subscription billing; manage the subscription separately.</p>
<p>Where supported, <strong>Restore Purchases</strong> can recover verified <strong>Remove Ads</strong> and an active <strong>Plus</strong> subscription on a new account. Deleted balances, progress, unlocks, consumables and unclaimed allowances are not restored. New Plus diamond eligibility starts on the next UTC date.</p></section>
<section class="support-section"><h2>Operator</h2><address>Versava Limited<br>Unit 1319, 13/F, One Midtown<br>11 Hoi Shing Road, Tsuen Wan<br>Hong Kong</address></section></main>'''
    add("/support/", page("Support", support, "/support/", active="/support/"))
    policies = [("App policy", "/client-support.json", load_client_support(root / "client-support.json")),
                ("Internal app policy", "/internal/client-support.json", load_client_support(root / "internal/client-support.json"))]
    shared = policies[0][2] == policies[1][2]
    visible_policies = policies[:1] if shared else policies
    if not shared and all(urlsplit(policy["ios"]["updateUrl"]).netloc == "testflight.apple.com"
                          for _, _, policy in policies):
        # The Public source can retain a prelaunch testing placeholder. The
        # internal policy owns the currently obtainable Beta in that case.
        visible_policies = policies[1:]
    cards = {"beta": [], "release": []}
    for label, source, policy in visible_policies:
        ios = policy["ios"]
        testing = urlsplit(ios["updateUrl"]).netloc == "testflight.apple.com"
        label = "Current app policy" if shared else label
        channel = "TestFlight Beta" if testing else "App Store update policy"
        update = "" if testing else f'<p><a href="{html.escape(ios["updateUrl"], quote=True)}">Open App Store</a></p>'
        facts = "".join(f'<div><dt>{name}</dt><dd>{html.escape(ios[field])} · Build {ios[build]}</dd></div>'
                        for name, field, build in (("Latest supported", "latestVersion", "latestBuild"),
                                                   ("Minimum version", "minimumVersion", "minimumBuild")))
        sources = '<a href="/client-support.json">App policy JSON</a> · <a href="/internal/client-support.json">Internal policy JSON</a>' if shared else f'<a href="{source}">Policy JSON</a>'
        blocked = "<p>No additional blocked versions.</p>"
        ordinary = ("Beta testers must install the latest available update before continuing."
                    if ios["updatePolicy"] == "required"
                    else "Compatible updates remain optional, with a reminder after 14 days.")
        if ios["blockedRanges"]:
            entries = []
            for item in ios["blockedRanges"]:
                start = f'{html.escape(item["fromVersion"])} · Build {item["fromBuild"]}'
                end = f'{html.escape(item["throughVersion"])} · Build {item["throughBuild"]}'
                reason = "Security issue" if item["reason"] == "security" else "Compatibility issue"
                entries.append(f'<li>{start} through {end}, inclusive — {reason}. Upgrade required.</li>')
            blocked = '<h4>Blocked versions</h4><ul>' + "".join(entries) + '</ul>'
        android = "No Android version is listed." if policy["android"] is None else f'Android: latest {html.escape(policy["android"]["latestVersion"])} (build {policy["android"]["latestBuild"]}), minimum {html.escape(policy["android"]["minimumVersion"])} (build {policy["android"]["minimumBuild"]}).'
        cards["beta" if testing else "release"].append(f'''<section class="contact-card version-card"><h3>{label}</h3><span class="badge">{channel}</span>
<dl class="version-facts">{facts}</dl><p>{ordinary}</p>{blocked}{update}
<p>Policy revision {policy["revision"]} · {sources}</p><p>{android}</p></section>''')
    beta_status = "Beta access is by invitation only. Existing testers can update in TestFlight."
    if not cards["beta"]:
        beta_status = "No Beta version is listed in the current policies. Beta access is by invitation only."
    release_status = "Use the App Store link for installation and current store availability." if cards["release"] else "Not released yet. A public App Store release is not listed in the current policies."
    versions = f'''<main id="main" class="support-page page-width"><p class="eyebrow">Daily Pause updates</p><h1>Current versions</h1>
<p class="support-intro">Supported iPhone versions are listed separately for Beta and Release. An upgrade is required immediately below the minimum supported version or for a listed blocked version.</p>
<section class="support-section" aria-labelledby="beta-versions"><h2 id="beta-versions">Beta</h2><p>{beta_status}</p>{"".join(cards["beta"])}</section>
<section class="support-section" aria-labelledby="release-versions"><h2 id="release-versions">Release</h2><p>{release_status}</p>{"".join(cards["release"])}</section></main>'''
    if (root / "releases/index.json").is_file():
        from release_versions import render as render_release_versions
        versions = '<main id="main" class="support-page versions-page page-width"><h1>Current versions</h1>' + render_release_versions(root) + '</main>'
    add("/versions/", page("Current versions", versions, "/versions/", active="/versions/"))
    return pages


def build_legal_site(root, output, *, legal_info=None):
    current, editions = load_editions(root)
    generated = render_pages(root, current, editions)
    if legal_info is None:
        legal_info = render_legal_info(current, editions)
    for relative, content in generated.items():
        destination = output / relative
        destination.parent.mkdir(parents=True, exist_ok=True)
        destination.write_text(content, encoding="utf-8")
    sources = ["legal/current.json"]
    for edition, (manifest, _) in editions.items():
        sources.extend(f"legal/{edition}/{name}" for name in (*FILES[manifest["channel"]].values(), "manifest.json"))
    for relative in sources:
        destination = output / relative
        destination.parent.mkdir(parents=True, exist_ok=True)
        destination.write_bytes((root / relative).read_bytes())
    for relative, content in legal_info.items():
        destination = output / relative
        destination.parent.mkdir(parents=True, exist_ok=True)
        destination.write_bytes(content)
    return sorted([*generated, *sources, *legal_info])
