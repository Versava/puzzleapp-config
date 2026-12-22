# Prepared navigation-only legal update — 24 October 2026

New immutable source folders prepare Beta.26 and Public.12 from the issued
Beta.24/Public.10 notices. Privacy instructions now follow Account → Help & about:
Privacy for the optional Public choice, and Contact support → Request my data
for account-data requests. Terms differ only in their edition/date header.
Public personalisation remains optional and off by default; the unrelated
unissued Beta.25/Public.11 policy proposals are not activated.

Support uses the same current request/deletion navigation and no longer
advertises a direct Export my data control. Local discovery pointers now select
Beta.26/Public.12, with issued reader labels enabled. Matching native pins,
assets and per-document identities are prepared. Existing issued source bytes
remain frozen; publication and canonical HTTPS verification are still pending.

# Approved legal publication — 23 October 2026

This publication contains approved Beta.24 and Public.10. Current public product and
legal copy omit testing-programme references; direct tester documents remain
available. Public navigation has no testing-document entry links, while Versions
retains Beta and Release status separately. The entire Terms use supported
sign-in methods, applicable stores or payment providers and offer-defined
benefits, without checkout-screen promises or implementation tutorials.
Existing paid and deletion commitments and required disclosures remain.
Existing issued editions remain unchanged. Both current editions are frozen
for exact website and native-app source verification.

## JSON legal information

The static build derives versioned JSON bundles directly from the validated,
retained Markdown editions. `/legal/v1/public.json` and `/legal/v1/beta.json`
discover the current agreement for their respective channel. The corresponding
`/legal/v1/editions/<edition>.json` contains identical bytes and remains bound to
that exact edition. Testing links stay outside public navigation. Historical
Alpha editions remain available through their exact edition URLs.

Each schema-1 response includes its channel, edition, and both Terms and Privacy
documents with their titles, `markdown` format, complete source text, SHA-256
checksums, and canonical HTTPS source and reading URLs. The contract is published
at `/legal-info.schema.json`. JSON text preserves every Markdown byte after UTF-8
encoding, including trailing newlines; hashes describe that Markdown rather than
the JSON envelope. Generation is deterministic and rejects a document exceeding
256 KiB or a JSON bundle exceeding 1 MiB before replacing existing build output.

Current aliases use five-minute revalidation. Exact edition responses use a
one-year immutable cache, with public CORS and JSON MIME headers. Existing
`/legal/current.json`, edition manifests, and retained Markdown sources keep
their existing formats and bytes. Apps must validate the selected channel,
edition, document URLs and hashes; a discovery alias changing does not itself
replace an accepted agreement. Publication is verified against the canonical
HTTPS responses separately from the source commit.

## Draft and issued reader labels

`legal/reader-drafts.json` is a build-only display control. Its schema-1
`publicDraftEditions` list is empty for this approved publication, so Public.10
readers show their version label and permanent edition link.
Only the current public edition can be listed; unknown, testing, historical or
duplicate entries fail the build before existing output is replaced. This file
is not copied into the website and does not change any Markdown, manifest,
edition identifier, checksum or JSON legal response.

For an issued edition, keep `publicDraftEditions` empty. Selecting a later
public draft requires updating
the current edition pointer and this explicit list together; a new current
edition is never assumed to be a draft.

# Retained Beta.23 website alignment — 19 October 2026

Beta build **1.0.0 (46)** bundles the existing **2026-10-14-beta.23** Terms
and Privacy Notice. This preparation publishes their exact frozen source bytes
and checksum manifest, and advances only the website's Beta current-edition
pointer so `/beta/terms/` and `/beta/privacy/` match that build.

At this checkpoint Public remained **2026-10-10-public.8**. Public.9, earlier legal editions, client
support/release policies, generator schedules and Android settings remain
unchanged. This is Beta notice alignment; it does not publish a native build
or announce a public App Store release. Native TestFlight availability and the
later required-update policy remain separate release steps.

# Prepared release support policy — 10 October 2026

The modern Git-backed API documents are `/client-support.json` and
`/internal/client-support.json` (schema 2, revision 32). The same checked JSON
feeds the native app and Current versions page. Both currently describe the
obtainable invitation-only Beta **0.1.0 (38)**. Public **1.0.0** is a candidate,
so the page must continue to show Release as not released.

`updatePolicy: "required"` makes a newer Beta mandatory immediately. Future
obtainable Public policies use `"optional"`: compatible versions keep working,
with a stronger reminder after 14 days. A configured minimum version or an
inclusive `blockedRanges` security/compatibility range blocks immediately,
including with previously validated offline policy. Generator compatibility is
separate: retained date recipes are resolved before edition checks, and the
backend independently validates the recipe, date, puzzle inputs and hashes.

Legacy `/client-release.json` documents remain schema 1, revision 31, latest
and minimum Beta38; legacy binaries already treat the latest version as required.
Do not advertise an unavailable build or place an optional Public update in the
legacy document. The new public/internal endpoints have separate validated caches.
The versions page separates Beta and Release and exposes no public TestFlight
join action. Earlier checkpoints below describe their historical state.

Beta22/Public8 notices describe requested reply addresses and staff-prepared,
manually sent email drafts containing private download links. Draft creation
sends no mail, attaches no account copy, and does not fulfil the request. Prepared
NAS copies and their links expire after 30 days; local email/draft copies are
outside the automatic NAS cleanup. Source preparation and publication do not
claim a native build upload or live feature deployment.

# Build 36 TestFlight policy preparation — 8 October 2026

Client policy **revision 29, latest/minimum iOS 0.1.0 (36)** is prepared with
identical bundled, root and internal policy bytes. Publication is gated on
build 36 becoming **Testing** in both Daily Pause Team and Daily Pause Beta.
The existing TestFlight join URL and Android setting are unchanged.

The website's **[Current versions](https://puzzle.versava.net/versions/)** page
uses the same validated policy JSON that the app reads. It shows latest and
minimum supported versions/builds and the approved Apple update link. Matching
root/internal Beta policies appear as one TestFlight Beta policy, without
claiming a public App Store release. The page is linked from Home, Beta and Support.

The native candidate repairs star-funded Past access while preserving pending
assistance costs, and retains Apple disconnect guidance after account erasure.
It keeps **Beta.20/Public.6**, local-v8, manifest 10, all 96 NAS packs/11,520
levels and offer revision 16. This policy preparation does not publish an update
requirement or launch the public App Store app.

# Retained build 35 TestFlight policy — 8 October 2026

Native **0.1.0 (35)** is **Testing** in Daily Pause Team (one internal tester)
and Daily Pause Beta (five external testers). It bundles the shorter
**Beta.20/Public.6** legal documents, with separate unchecked acceptance actions
available immediately and optional document viewing. The 507-character testing
notes are saved, and automatic tester notifications are enabled. Physical
installation and notification inbox delivery have not been verified.

Client policy **revision 28, latest/minimum build 35** is published after both
groups became Testing. The signed bundle and policy sources use identical bytes.
The 96 NAS packs/11,520 levels, offer 16, local-v8 and manifest 10 are unchanged.
All 337 scoped mobile checks and focused analysis pass. Public App Store release
remains on hold while backend lifecycle and purchase-recovery gaps are addressed.

# Concise Terms and Privacy — 6 October 2026

Current website editions are **Beta.20** and **Public.6**. The Terms now cover
account and purchase rights and service conditions without reward-earning
instructions, streak formulas, pack inventories or assistance price tables.
Privacy explains actual data use, recipients, retention and rights. Existing
purchase/refund rights, paid currency non-expiry, banked paid allowances, the
cancellable 14-day account-deletion period and EU representative remain.

Canonical documents, native assets and source pins match the retained new
website editions. Earlier published editions stay unchanged. The Flutter source
allows the separate unchecked Terms/Privacy actions immediately, with optional
document viewing and no scroll-to-end requirement. These changes are bundled in **0.1.0 (35)**, now Testing in both existing
TestFlight groups. Build 34 was removed from both groups after build 35 became
Testing. Client policy **28/latest and minimum 35** accompanies this beta;
generator assignments, ads and purchase configuration are unchanged. This legal website update does not launch the app,
accept documents for a user or alter a wallet.

# Build 34 TestFlight policy — 6 October 2026

Native **0.1.0 (34)** is **Testing** in the existing Daily Pause Team and Daily
Pause Beta groups. It adds the same-account Apple sign-in prompt and protects
saved account identity and pending work across temporary secure-storage failures.
Offline Autofill saves its original move and confirmed-wallet reservation before
applying it, settles once after reconnection, and reuses an already-owned move
without another charge. Wallet and reward uploads run before assistance replay.

The signed archive/export passes strict checks for **167 frozen inputs and 14
assets**, with no source drift. It bundles **Beta.19/Public.5**, local-v8,
manifest 10, the same 96 NAS packs/11,520 levels and offer 16. Real ads, purchases
and Plus are configured as in build 33. Targeted source tests and analysis pass;
physical build 34 installation and tester email delivery are not claimed.

Both hosted client policies now use **revision 27, latest/minimum build 34** with
the existing TestFlight link, published after both groups became Testing. The
native policy bytes match both hosted sources. Public App Store release remains
on hold. Retained generator assignments and frozen legal editions are unchanged.

# Retained Beta.19 legal website publication — 6 October 2026

The new Beta `2026-10-06-beta.19` describes provisional offline Autofill from a
cached confirmed account wallet, exact original board and payment reservations,
shared pending Hint/Autofill funds, online confirmation and protected delivery
records. Local delivery does not create a server receipt or confirmed debit;
editing, Undo and Reset retain the original allowance and operation marker.
Prices remain assistance policy 1.

The canonical and native candidate documents match the new immutable website
edition. All 74 local static checks, the history gate and static build pass.
At that legal publication, native build 34 was being prepared and tested;
build 33 retained its frozen Beta.18, and both hosted client policies remained
revision 26/latest and minimum 33 until the next beta became available. Public.5, older legal editions and generator
assignments remain unchanged. Website publication does not update an installed
app or accept an agreement for its user. No public App Store release is included.

# Retained build 33 TestFlight policy — 6 October 2026

Native **0.1.0 (33)** is Testing in **Daily Pause Team** (one internal tester)
and **Daily Pause Beta** (five external testers). Its 900-character testing notes
are saved, and automatic tester notifications are enabled. Apple controls
invitation delivery and physical installation. Build 32 was removed from both
groups after build 33 became Testing; its binary remains available in history.

Both client policies are **revision 26, latest/minimum build 33**, published after
that verified distribution. The policy bytes match the signed native bundle.
Build 33 adds game-specific Hint and Autofill availability and diamond prices,
with first-free assistance where eligible and recorded prior operations retaining
their original terms. It bundles **Beta.18/Public.5**, **local-v8**, the existing
96 NAS packs and offer revision 16. All 166 frozen native inputs and 14 assets
passed signing and drift verification; all 73 static checks passed. No public
App Store release is included.

# Retained Beta.18 legal website publication — 6 October 2026

Beta `2026-10-06-beta.18` records the accepted game-specific assistance policy:
placement/path games have first-free Autofill with later diamond prices; Sudoku
keeps first-free, then one-diamond Hints and separate three-diamond Autofill.
Recorded prior operations retain their original terms. All Autofill remains
online; Sudoku currency Hints can use confirmed cached funds offline.

Canonical and native candidate documents match the new immutable website source
edition and Beta pointer. All 73 static checks pass. Public.5, historical editions,
both client policies and generator assignments remain unchanged by this legal
update. Publishing legal text does not update an installed binary or accept an
agreement. At that publication, native build 33 was being prepared and build 32
remained the available beta.
No public App Store release is included.

# Retained build 32 TestFlight policy — 5 October 2026

The native beta includes offline currency Hints, preserved authentication after
unrelated signature rejections, three-diamond Autofill and regional Store Bundle
value. It bundles Beta.17/Public.5, local-v8, 96 NAS packs and offer revision 16.
Native 0.1.0 (32) is Testing in Daily Pause Team (one internal tester) and
Daily Pause Beta (five external testers). Testing notes are saved; build 31
was removed from group membership without expiring its binary. Policy 25
sets latest/minimum build 32 after that verified distribution. The native
archive, all 14 assets and 162 frozen inputs passed strict signing and drift
checks; 705 Flutter tests and 73 static checks passed. No public App Store
release is included.

# Retained Beta.17 legal website publication — 5 October 2026

Beta `2026-10-05-beta.17` adds provisional offline currency Hint delivery from
a previously confirmed account wallet, local reservations, ordered replay and
the handling of refused requests. Its exact canonical/native next-candidate
documents match the new immutable website source edition and Beta pointer.
Public.5 and both build-31 client policies remain unchanged. Static validation
passes 73 checks. Distributed TestFlight build 31 retains Beta.15; publishing
website text does not change the installed binary or accept an agreement.
No public App Store release is included.

# Retained Beta.16 legal website update — 5 October 2026

Beta `2026-10-05-beta.16` describes regional Store Bundle value and
three-diamond Autofill. Its exact canonical/native next-candidate documents
match the new immutable website source edition and Beta pointer. Distributed
TestFlight build 31 retains its frozen Beta.15 agreement; website publication
does not change that binary, accept an agreement or activate Autofill.
Public.5 and both build-31 client policies remain unchanged. Local validation
passed 73 static checks and 30 native legal-gate checks for each channel.
No public App Store release is included.

# Retained build 31 — 5 October 2026

Native **0.1.0 (31)** keeps the local-v8 daily generator and the existing
96-pack collection. Its active Plus button shows the localized subscription
price below “Manage subscription”. Picture Logic Precision now uses the left
pad to move only; press or hold Fill/Mark on the right to apply, and release the
right button to stop. Edge movement continues, and one held stroke uses one Undo.

Native **0.1.0 (31)** is Testing in both existing groups: **Daily Pause Team**
(internal, one tester) and **Daily Pause Beta** (external, five testers). External
Beta review is approved. Both client policies are **revision 24, latest/minimum
build 31**. This is a TestFlight beta publication; no public App Store release.
Autofill and revised diamond pack prices remain proposals.

## Retained build 30 policy publication record

Native **0.1.0 (30)** was Testing in both existing groups: **Daily Pause Team**
(internal, one tester) and **Daily Pause Beta** (external, five testers).
Picture Logic uses **Easy 5–7, Medium 8–10 and Hard 11–15**. The internal
schedule is revision 10 / local-v8; exact revision 9 / local-v7 remains at
`/internal/manifest-v7.json`. Both client policies are revision 23 / latest and minimum 30.

The twelve Picture Logic packs have been remade under their current public IDs
with 120 levels each. Pack prices and existing ownership remain unchanged.
This beta improves large-board Precision drag controls and edge continuation,
hides banner and rewarded-ad choices until an ad has loaded, and introduces the
cancellable 14-day account-deletion grace period. This is a TestFlight beta; no
public App Store release.

The current website legal editions are **Beta 15** (`2026-10-05-beta.15`) and
**Public 5** (`2026-10-05-public.5`). They describe the direct deletion flow at
Account → Contact support → Delete account, the 14-calendar-day grace period,
the exact scheduled date, continued account use, Stop deletion, and separate
Apple subscription management.

## Retained build 29 policy publication record

Native **0.1.0 (29)** was Testing in both existing groups: **Daily Pause Team**
(internal, one tester) and **Daily Pause Beta** (external, five testers). Both
client policies were **revision 22, latest/minimum build 29**. Build 29 has now
been removed from both tester groups without expiring or deleting its binary.

## Retained build 28 policy publication record

Native **0.1.0 (28)** is Testing in both existing groups: **Daily Pause Team**
(internal, one tester) and **Daily Pause Beta** (external, five testers).
Both client policies are **revision 21, latest/minimum build 28**.

This beta resets older saved daily selections to the current `local-v7` recipe,
while preserving progress on exact current questions and all account balances.
Its active NAS collection contains 96 packs / 11,520 levels. Original Colour Links
questions are replaced by the reviewed v4 questions; original pack IDs remain only
as invisible ownership aliases. Picture Logic uses Easy 5×5, Medium 10×10 and Hard
15×15 throughout daily play and the active packs. No public App Store release.

## Retained build 27 policy publication record

Native **0.1.0 (27)** is Testing in both existing groups: **Daily Pause Team**
(internal, one tester) and **Daily Pause Beta** (external, five testers).
Both client policies are **revision 20, latest/minimum build 27**.

This beta adds twelve reviewed Colour Links replacement collections, 120 levels
each. Easy allows multiple legal answers; Medium and Hard have one or two
exhaustively verified answers. Original immutable pack content and progress
identities remain available. Owners of an original collection inherit its
replacement without a new currency debit. Prices remain one fixed price per
collection. There are 96 current collections plus retained original editions.

The daily schedule remains **revision 9 / `local-v7` / `daily-mix-v2`** with its
existing minimum build 26. Root and retained generator schedules, legal editions,
advertising declarations and Production provider gates remain unchanged.
Version metadata does not submit or release a public App Store version.

## Retained build 26 policy publication record

Native **0.1.0 (26)** is Testing in both existing groups: **Daily Pause Team**
(internal, one tester) and **Daily Pause Beta** (external, five testers). Testing
notes were saved and confirmed after navigation. Apple controls invitation
delivery and physical installation. This remains invited TestFlight testing;
public App Store release stays **HOLD**.

Both client policies are **revision 19, latest/minimum build 26**. The internal
generator schedule is **revision 9 / `local-v7`**, using `daily-mix-v2`. The exact
previous revision-8 v6 schedule is retained at `/internal/manifest-v6.json`;
the retained v5 and root revision-6 v4 schedules are unchanged. Started questions
retain their original generator, and a received generator is adopted on the next
local day. Build 26 adds precise controls for large Picture Logic boards and
limits newly generated v7 Colour Links boards to one or two validated solutions.
The existing 96 immutable packs remain unchanged.

Beta 14/Public 4 legal editions, offers, advertising declarations and historical
sources are unchanged. Version metadata does not enable paid Production features
or change backend controls. GitHub validation, Pages deployment and exact hosted
readback evidence are recorded in the private monorepo's build-26 publication
receipt.

## Retained build 25 policy publication record

Native **0.1.0 (25)** is Testing in both existing groups: **Daily Pause Team**
(internal, one tester, only build 25) and **Daily Pause Beta** (external, five
testers, only build 25). The 1,144-character testing notes are saved and were
confirmed after navigation. Prior build 24 group membership was removed after
build 25 became Testing; its binary and frozen artifacts are retained.
Apple controls invitation delivery and physical installation.

Both hosted client policies are now **revision 18, latest/minimum build 25**,
with version `0.1.0`, the unchanged authorised TestFlight join URL and null Android
policy. Publication commit `95a7217dcec4ed99be5b868fd0c7b146f5df4fd3` passed
validation run `37200801717` and Pages deployment
`4f1a6784-a0dd-4552-8f9c-16f566dc831d`. Four actual HTTP GETs on the custom and
Pages hosts matched the frozen native policy bytes exactly. The policy change
updated only the two policy files and their two focused tests.

Signed build 25 pins **Beta 14** (`2026-10-04-beta.14`) and **Public 4**
(`2026-10-04-public.4`) and requires the existing separate Terms acceptance and
Privacy acknowledgement for these editions. It includes newcomer gift claim
and Request my data/preparation-status UI. Prepared data and notification
acceptance remain separate from the supplemental human-reviewed response.
No agreement was accepted for a user by publication.

The 96 packs, offer economics, generator schedules, app-ads.txt and all historical
legal editions are unchanged. Build 24's frozen Beta 13/Public 3 artifacts remain
intact. Production controls retain their separate acceptance and public App Store
release remains **HOLD**; this is invited TestFlight distribution.

## Retained pre-build-25 legal and policy publication records

The dated records below retain their original scope and status.

At that publication, the website legal editions were **Beta 14** (`2026-10-04-beta.14`) and
**Public 4** (`2026-10-04-public.4`). They describe the authorized new-account
30-star/one-current-diamond gift, unspent-only currency refunds without automatic
debt, and private NAS data-request preparation when enabled, with separate staff
notifications and human review. Publication does not accept an agreement for a
user, enable a runtime feature or release the public app.

The next native candidate pins these editions and requires the existing separate
Terms acceptance and Privacy acknowledgement. Distributed build 24 keeps its
frozen Beta 13/Public 3 bytes. Hosted client policy remains revision 17,
latest/minimum build 24, until the next build is actually available in both
TestFlight groups. Generator schedules, 96 packs, app-ads.txt and prior legal
editions remain unchanged. Production mail/preparation and public launch remain
subject to their separate controls; public release stays on HOLD.

## Retained build 24 policy publication record

Native build **0.1.0 (24)** is Testing in both the internal **Daily Pause Team**
(one tester, only build 24) and external **Daily Pause Beta** (five testers, only
build 24) before this version policy is published. Both hosted client policies
are revision 17, latest/minimum 24, with the unchanged authorised TestFlight join
URL. This is invited Beta metadata; no public App Store release. Apple controls
actual invitation delivery and physical installations.

Build 24 ships the Today/account UI improvements, persisted generator adoption
and bounded offline client compatibility. It retains Beta Terms/Privacy edition
`2026-10-03-beta.13` and the separate website Public edition
`2026-10-03-public.3`. Existing Beta.13 acceptance remains valid. Physical-device
account revocation, interrupted deletion and post-deletion Apple restoration
acceptance remain separate; post-deletion restoration stays disabled.

Generator schedules, date assignments, `daily-mix-v2`, immutable legal sources,
pack questions and prices are unchanged by this policy publication. Build 24
retains internal revision 8 / `local-v6`; root revision 6 / `local-v4` and the
retained v5 schedule stay exact. Build 23's signed binary and delivery evidence
remain immutable. Version metadata changes no backend, checkout, advertising
or restoration flags.

## Retained build 23 policy publication record

Native build **0.1.0 (23)** is Testing in both the internal **Daily Pause Team**
and external **Daily Pause Beta** groups before this version policy is published.
Both hosted client policies are revision 16, latest/minimum 23, with the unchanged
authorised TestFlight join URL. This is invited Beta metadata; no public App Store
release. Apple controls tester membership, invitation delivery and installations.

Build 23 uses Beta Terms/Privacy edition `2026-10-03-beta.13`; the website's separate
public edition is `2026-10-03-public.3`. The native account controls cover export,
supplemental privacy requests and confirmed deletion. Post-deletion purchase
restoration remains disabled pending its separate controlled device/provider
checks. Ordinary same-account purchase recovery retains its existing controls.
Version metadata changes no backend, checkout, advertising or restoration flags.

The generator schedules, date assignments, `daily-mix-v2`, immutable legal sources,
pack questions and prices are unchanged by this policy publication. Build 23
retains the internal revision-8 `local-v6` generator schedule; the root schedule
remains revision 6 / `local-v4`. Build 22's binary and delivery evidence remain
immutable.

## Retained build 22 policy publication record

Native build **0.1.0 (22)** is Testing in both the internal Daily Pause Team
(one tester/one build) and external Daily Pause Beta groups (five testers/one
build). The former build 21 membership was removed from both groups only after 22
became available; immutable delivery history and binaries remain. Both hosted
client policies
are revision 15, latest/minimum 22, with the existing authorised TestFlight join
URL. This is invited Beta version metadata; no public App Store 1.0 release.
Build 22 uses the unchanged `/internal/manifest.json` revision 8 / `local-v6` and
`daily-mix-v2`; the root generator schedule remains revision 6 / `local-v4`.
All generator date assignments, legal editions and offers are unchanged by this
policy publication. Apple controls actual tester membership and installations.

V6 retains 5×5 Easy, 10×10 Medium and 15×15 Hard Picture Logic. Started questions
retain their original edition. `/internal/manifest-v5.json` remains a retained
revision 7 schedule. Signed purchases and rewards stay subject to their separate
Sandbox/server gates; publishing version metadata does not enable checkout or
publisher ads.

# Daily Pause public website and configuration

The public information website for Daily Pause and release metadata for its
deterministic, on-device puzzle generators.
The application monorepo includes this repository at `public-config/`. The separate
`puzzleapp-deploy` repository stays private and contains legacy infrastructure
configuration; none of it belongs in this public repository.

## Website and legal channels

Public navigation links only to current public documents and support. Beta and
version pages remain available through direct app or invitation links. The legal
index links only to current Terms and Privacy; there is no public history listing.
Previously issued sources and direct reading routes are retained. Issued public
readers display the version and update date; edition identifiers remain in source metadata.
This is a navigation choice, not access control; direct version information still
shows Beta and Release separately.

The website uses the app's paper and sage colours, shared navigation,
responsive reading panels, section links, and direct email support. It is static
HTML, CSS, and SVG: no source JavaScript, analytics, remote fonts, or additional
application server. The authenticated content studio stays separate.

| Public route | Content |
| --- | --- |
| `/` | Daily Pause introduction and current invited Beta status. |
| `/internal/manifest.json`, `/internal/client-release.json` | Separate internal TestFlight generator reset and client update policy. |
| `/terms/`, `/privacy/` | Independent public Terms and Privacy Notice, covering the website and public app when available. |
| `/beta/` | Testing programme information and its two documents. |
| `/beta/terms/`, `/beta/privacy/` | Current Beta Testing Terms and Privacy Notice. |
| `/alpha/terms/`, `/alpha/privacy/` | Historical Alpha edition, with original source and title. |
| `/support/` | Support/privacy contact and company address. |
| `/app-ads.txt` | Exact direct Google seller declaration copied from the owned AdMob account. |
| `/legal/` | Current public Terms and Privacy links. |
| `/legal/<edition>/terms/`, `/legal/<edition>/privacy/` | Permanent edition-specific reading pages. |
| `/legal/<edition>/manifest.json` | Edition identity, channel, and exact source SHA-256 pins. |

Current source editions are `2026-10-05-public.5` and `2026-10-05-beta.15`.
The public and Beta notices identify the operator, appointed EU representative
and published privacy contact. They describe account export, supplemental access
review, deletion, restricted recovery safeguards and the supported paid benefits.
Publication does not enable a provider feature, accept an agreement for a user,
or release an app. Earlier edition sources remain immutable.

The following Beta.11 record is retained history.
Beta.11 prepares designated TestFlight publisher banners and optional rewarded
videos under separate advertising controls. Requests remain non-personalised;
Google UMP supplies applicable consent/refusal and required privacy options.
Account-bound reward tickets and signed Google callbacks gate the capped daily
star bonus, selected Past-day unlock and hints two/three. Sample videos never
grant benefits. Verified Remove Ads suppresses automatic placements; current
Plus can provide eligible rewarded benefits directly. Production paid checkout
and public App Store release remain disabled. Publication of this legal edition
does not enable ads, accept an agreement, or ship a native build. Client policies
remain revision 13/latest-minimum 21 and generator schedules remain unchanged.

The following Beta.10 and Beta.9 records are retained history.
Beta.10 adds the designated included-bonus currency totals: 50/200/500 stars
and 10/40/100 diamonds. German examples remain €1.99/€4.99/€9.99; actual
localized Apple prices and displayed totals govern checkout. A bonus is included
in one verified fulfillment, with no rewriting or re-crediting of earlier
transactions. The following Beta.9 contract remains part of Beta.10.

Beta.9 prepares the next native bundle with one required quoted pack price:
stars, diamonds or a mandatory combination. Both amounts are required together
for a combined unlock; insufficient currency creates no grant or partial debit.
Designated Sandbox builds may test the one-time Remove Ads product when their
separate controls permit it. Production purchases, individual cash-pack tests
and publisher ads remain disabled. Existing build 20 uses immutable Beta.8 and
keeps Remove Ads testing disabled; publication does not enable an old client's
checkout, accept legal terms or make a new native build available. Public legal,
client policies, generator metadata and prior legal editions remain unchanged.

The following Beta.8 record is retained history.
Beta.8 prepares internal native build 20: hints after the third cost one diamond,
new diamond-to-star conversion is unavailable, and active verified Plus directly
covers the eligible capped daily bonus, selected supported Past-day unlocks and
hints two and three. Banked paid daily diamonds remain separate. Designated
Sandbox builds may test supported star/diamond consumables; production purchases,
individual cash-pack and Remove Ads checkout, and publisher ads remain disabled.
The displayed Bundle value €29.99 is a configured label, while Subscribe shows
the actual localized Apple price. Physical-device purchase acceptance remains
pending. Prior legal editions are retained unchanged. Publication of this legal
edition does not publish a required native update: root and shared internal
client policies still identify build 14, preserving external tester access.
The build-20 candidate's bundled policy revision 11 is separate; its proposed
hosted policy remains private until native availability and channel isolation
are verified. Generator metadata and public legal sources are unchanged.

The following Beta.5 record is retained history.
Beta.5 accompanies the build-17 candidate and corrects the factual pack-offer
status: 96 immutable 120-level packs, current 50/100/150-star or 1/2/3-diamond
prices, confirmed offer checks, preserved permanent grants, pack ledger records
and device-only sorting preferences. Cash checkout and publisher ads remain
disabled. It does not change client-version or generator metadata. Earlier
published editions stay byte-for-byte unchanged.

The retained Beta.4 accompanied builds 15 and 16: verified completed-date diamond chains,
the 50-star exchange, frozen First Steps packs, and account-bound currency
delivery/retry records. Currency and other checkout remain disabled. The hosted
root/internal client policies still identify build 14; publishing legal text does
not require an unavailable native update. The October 1 Beta.3 edition was
published from commit `fce420d`, covering hint allowances and the prepared
permanent Remove Ads product. Earlier Beta.1 and Beta.2 editions covered support
codes, account switching and the optional Apple-provided player name. All earlier
Beta sources remain immutable. The following September 30 record is retained history. Published
`2026-09-30-alpha.1` remains unchanged. Both new sets were published and verified from commit
`6e794bbe8141b89be4b591be0f52aec36f591b7c` on September 30, 2026: Pages
deployment `5feef4cd-97bd-4838-9b72-376e548fd0e0` and all 76 public response checks
passed on the custom domain and Pages host. Public policy drafts do not announce a
public App Store launch or complete production legal review. Testing pages use
`noindex, follow`; all documents remain publicly readable. Visiting does not
accept an app agreement, create an account, or enrol a tester. Acceptance and
information acknowledgement happen inside the app; optional ad consent remains
separate. No public App Store download button or active paid offer is added.

`legal/current.json` schema 2 selects public, Beta, and historical Alpha editions.
Each edition retains a schema-1 manifest with its channel, two exact Markdown
snapshots, and SHA-256 pins. The renderer validates the channel, filenames,
edition, and hashes before escaping headings, paragraphs, and lists into HTML.
It never publishes unrelated source files. Public URLs are not testing aliases.

The contact is `support@versava.net`; the operator is Versava Limited at Unit
1319, 13/F, One Midtown, 11 Hoi Shing Road, Tsuen Wan, Hong Kong. These facts
come from owner-confirmed canonical sources in the private app repository;
no personal telephone is included. Policy text is not independently edited here.

Once shipped or published, source bytes, manifests, and permanent editions stay
unchanged. Freeze a new edition for substantive changes. Do not replace a hash
to bypass a source mismatch. The Git history gate independently protects all
published Alpha, Beta, and public source files even during an explicitly
acknowledged generator-development transition.

From the application monorepo, `scripts/local/sync_legal.py --check --public`
checks exact Beta canonical, bundled, and public snapshots. Repeat with
`--channel public` for public sources and `--channel alpha` for retained history.
This public repository builds independently without the private checkout.

## Schedule

`manifest.json` revision 6 covers **0001-01-01 through 2026-12-31** with
`local-v4` and frozen `daily-mix-v2`, requiring native build 10. Four games are
selected from the eight-game pool, and each selected game's Easy/Medium/Hard
profile is independently seeded. Archived days generate lazily on the phone;
this public repository contains no puzzle levels or generator implementation.
The explicit October 1 Beta archive reset replaces older daily runtime editions;
existing account balances, whole-day ownership and issued question snapshots stay.

Native **0.1.0 (24)** is available to both internal and external TestFlight
testers before its latest-build policy is published. Its bundled configuration
and explicit metadata URLs select `local-v6`; keeping the root generator manifest
at `local-v4` does not change that binary's daily generator. The iOS update URL is
the authorised public TestFlight join page. There is no public App Store launch
or Android release. Static metadata never installs executable generator code.

## Client version policy

`client-release.json` independently declares the latest/minimum supported native
version and build, policy revision and approved store/TestFlight update URL.
Both root and internal policy revision 17 select latest/minimum iOS
**0.1.0 (24)** and leave Android unset. Revision 17 is a monotonic successor to
prior hosted revision 16. The bundled revision-17 policy contains the same build
requirements and update URL. Native clients check before the legal gate/app
bootstrap and again on resume. A successful validated online check requires the
latest build; same/newer builds may continue. Existing binaries cannot receive
new client behavior retroactively.

The client validates strict shape and numeric versions, bounds downloads to
16 KiB with a five-second timeout, rejects redirects/unapproved URLs and keeps a
monotonic validated cache. Offline startup uses valid cached or bundled policy.
A higher revision cannot lower a previously known latest or minimum requirement.
Build 24 separately persists the last successful online check that allowed the
exact installed version and build. A failed policy fetch may allow a known-outdated client
for less than seven days from that check; a successful online check still blocks
an outdated client. Legacy caches without a valid timestamp receive no invented
allowance. Builds through 23 retain their earlier strict offline gate. The policy
schema adds no grace fields, and its minimum value does not itself grant grace.

Offline reward authorization is separate. The current server issues
account/question-bound tickets for UTC yesterday, today and the next six dates
when trusted questions exist. Each ticket is redeemable from its puzzle date's
UTC midnight until eight days later: the puzzle date plus seven days of grace.
Previously issued unexpired tickets retain their original questions across
generator changes, and account/date reward caps prevent duplicate credits.
The phone needs a matching ticket to queue eligible pending stars; completion
alone is not spendable currency. The client compatibility allowance extends
neither ticket expiry nor the server upload deadline. Build 24 persists the
installation's current recipe, supported pending target and next local activation
date. A received target keeps the current day on its recorded recipe and adopts
on a later device-local day, including after an offline restart. Visited-date and
per-slot pins remain intact; untouched historical dates use the canonical mapping.
Future generator rollouts still require trusted backend questions for both
editions through the transition window. This publication changes neither tickets,
trusted questions nor generators, and an adoption timestamp cannot grant currency.
The JSON is public metadata with short freshness/revalidation; it contains no
credentials or account data. Publish a higher requirement only after the intended
audience can install the update. Web development is exempt from native enforcement.

## Manifest contract

| Field | Meaning |
| --- | --- |
| `schemaVersion` | Manifest format, currently `1`. |
| `revision` | Positive, monotonically increasing publication number. |
| `datePolicy` | `device-local`: a civil date, not an instant or a UTC reset. |
| `validThrough` | Final covered date, equal to the last window's `through`. |
| `windows` | Ordered, contiguous, inclusive date ranges with `edition` and platform `minBuild`. |
| `selections` | Optional ordered, nonoverlapping windows selecting a frozen daily game mix and platform `minBuild`. |
| `additions` | Optional ordered, nonoverlapping windows within base coverage, with separately versioned extra games and platform `minBuild`. |
| `updates` | Optional approved App Store / Google Play or canonical TestFlight HTTPS URLs. |

Dates use the proleptic Gregorian calendar, years 0001–9999. Manifests are limited
to 256 KiB and 128 base windows; integer fields use positive signed 32-bit values. Selections and legacy additions each have a 128-window limit; gaps are allowed between these optional windows. Unknown fields, duplicate keys, base
coverage gaps, overlaps, invalid dates, and unsupported schema versions are rejected.
`manifest.schema.json` describes the structure; `scripts/validate_manifest.py`
also checks calendar semantics and immutable publication history.

The manifest contains metadata only. Generator code ships inside normal app
updates. Published date-to-edition and date-to-minimum-build assignments are
immutable, including announced future dates. Never amend a published edition's
algorithm: ship a new edition identifier instead.
Announced selection and legacy addition windows cannot be removed, shortened or
reassigned. The selection edition freezes the candidate pool and shuffle; later
game additions use a new edition. Older clients that do not recognize selections
retain their older base schedule and need an updated app for the daily mix.

## Offline and update behavior

- The app starts from its bundled schedule and last valid cached schedule.
- Covered dates remain playable offline if the installed app supports the edition.
- An unsupported edition or insufficient installed build requires an app update.
- Exhausted calendar coverage requires a schedule refresh; it alone does not mean
  the app needs updating. If refresh fails, the app retains the last valid schedule.
- Started puzzles keep their exact question snapshots and progress.
- Rollbacks and changes to existing assignments are rejected by the client.

## Web puzzle and press pages

`/play/` is a free daily logic puzzle in the browser, a different game each day.
The puzzle of the day comes from our server: the page asks
`/api/daily-puzzle?date=YYYY-MM-DD` on the same site with the player's local date.
`page.js` and `page.css` are the page, `kit.js` has shared parts, and each game
has one script and one stylesheet in `play/games/`
([how a game fits in](play/games/README.md)). `offline.js` lets a started game
survive a reload without a connection. `play.js` and `play.css` only tell a
browser that still holds the old page to reload.

Everybody has the same puzzle on the same date. Puzzle #1 was on 22 December 2026.
Today's puzzle and progress, those of the days next to it, and the count of days in a
row stay in the browser's local storage. The page sets no cookie and sends nothing but the date. After
solving, Share opens the phone's share sheet or copies the result. The message
shows the start of the puzzle, never the answer. `share.png` is the picture that
messaging apps show for the link.

`/press/` has facts, a short description, the app icon and four images.

`_headers` gives each page its own Content-Security-Policy. `/play/` is the only
page besides `/versions/` that runs a script and fetches data, both from this
site alone. Keep these pages free of inline scripts, inline styles and
third-party files. A new file is published only after it is added to the lists
in `scripts/build.py`.

No puzzles belong in this repository; a test checks that none are published.

## Validate and publish

Python 3.12 or newer and Git are sufficient; no third-party Python packages are
required. Run from this repository:

```sh
python3 -m unittest discover -s tests -v
python3 scripts/check_release.py --baseline-ref cc8f8ab
python3 scripts/build.py
```

The history check validates the current schedule against previous published
mainline manifests from the explicit revision-2 development checkpoint
`cc8f8ab`. That checkpoint records the approved four-of-six daily settings before
strict overlap immutability was introduced. All commits since it remain checked,
including hidden rewrites followed by unrelated commits. Without `--baseline-ref`,
the gate checks the entire history. The static build publishes the explicit
configuration files, public HTML pages, stylesheet, brand SVG, the listed `play/`
and `press/` files and validated legal edition resources into `dist/`. No application source, puzzle answers,
server functions, private deployment files, or credentials are copied. Preview
the built output locally with:

```sh
python3 -m http.server 8000 --directory dist
```

The global security policy, used by every page without its own policy, permits
only same-origin CSS and images in addition to its existing `default-src 'none'`, frame and base restrictions. Manifest CORS,
ETag exposure and cache rules remain unchanged.

For the owner's explicit September 30 active-development starting-generator reset,
`development-transition.json` records the exact canonical SHA-256 hashes of all
prior mainline manifest sources, the full revision-5 `local-v3` replacement and
its hash, and the approved interval **0001-01-01–2026-12-31**. It requires native
build 9 and retains the four-of-six selection. The publication gate checks those
exact artifacts and requires later revisions to preserve the replacement. It
does not permit an unknown source, changed target or another rewrite. Ordinary
`validate_extension` remains strict; CI's prior-manifest check explicitly uses
this acknowledgement. It is source history, not an app-manifest field, and is
excluded from static hosting output. This generator reset never rewrites frozen
legal history; issued question snapshots and account values are kept by the
private account service rather than retaining retired executable generators.

For a calendar extension:

1. Increment `revision` and extend coverage by prepending or appending contiguous windows.
2. Preserve all existing date assignments and minimum builds.
   This includes the absence of optional selection/addition rules: adding one
   over previously covered dates also changes their effective recipe and is rejected.
   Introduce new game mixes only on dates outside already announced coverage.
3. If introducing an edition, release and verify compatible app builds first.
4. Run the validation commands and review the manifest diff before pushing.
5. After hosting deploys, verify the response body, revision, CORS, cache headers,
   and conditional request behavior at the public endpoint.

GitHub Actions runs the same checks. Cloudflare Pages must also run the history
check inside its build, so publication cannot race the independent GitHub check.
Use framework **None**, production branch **main**, output directory **dist**, and
this build command:

```sh
python3 -m unittest discover -s tests && python3 scripts/check_release.py --baseline-ref cc8f8ab && python3 scripts/build.py
```

The production URL is [puzzle.versava.net/manifest.json](https://puzzle.versava.net/manifest.json),
with [puzzleapp-config.pages.dev/manifest.json](https://puzzleapp-config.pages.dev/manifest.json)
as the host URL. Revision 4 was verified on 2026-09-28 at both URLs: exact bundled manifest bytes and HTTP 200. Its SHA-256 is `347e1b0ba02ae4af7be49445b97ef7cbf6a5cc882f58b6557e405f59e9423f8c`. The existing hosting configuration retains public CORS and five-minute freshness.
The Cloudflare GitHub integration is limited to **only this public repository**.
A static Pages project needs no EC2, database, or runtime API. The matching build-4 Flutter web release and Worker catalog are deployed; no store release is claimed.

The manifest is public and uses a five-minute HTTP cache lifetime, public CORS,
and ETags supplied by the host. Native clients use conditional requests. Browser
clients must work without requiring a custom server for preflight requests.

## AdMob seller declaration

`app-ads.txt` contains only the exact direct Google publisher declaration copied
from the owned AdMob console. The static build checks its regular-file identity,
bounded ASCII syntax and publisher before copying its bytes, and rejects invalid
source before replacing existing output. It is served as `text/plain` with short
revalidation. The seller row is public metadata, not a credential.

This file does not enable publisher ads or verify the app for serving. Daily
Pause still needs its public App Store Marketing URL (Developer Website), linked
store listing, Google crawl/verification/readiness review, applicable published
consent message and native reward verification. TestFlight is separate. No
puzzle generator, client-version policy, legal edition, account or economic
record changes with this declaration. [Google setup guidance](https://support.google.com/admob/answer/9363762?hl=en).

## Publication boundary

Everything committed here is public. Never add credentials, signing keys,
environment files, infrastructure account identifiers, database exports, private
puzzle solutions, or files from `puzzleapp-deploy`. Its private status is deliberate.
Force-pushing or rewriting release history defeats history-based safeguards;
retain the published mainline history.
