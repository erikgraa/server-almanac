# Changelog

All notable changes to The Server Almanac. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Data

- 📘 Microsoft Learn `removed-deprecated` changed; see the update PR for proposals.
- 📘 Microsoft Learn `whats-new-2028` changed; see the update PR for proposals.
- 📘 Microsoft Learn `whats-new-2025` changed; see the update PR for proposals.
- 🧪 vNext preview build 29716 (2026-12-07) added to the build log.

## [0.9.4] - 2026-12-06

### Added

- Known Issues & Fixes, linked from Support: look up selected Microsoft known issues and diagnostic guides by symptom, KB, error code or OS build, with release-specific fixes.
- Patch Tuesday timeline preview on Support: compare monthly KBs, builds and out-of-band follow-ups for June–November 2026.
- A footer status box with the version and a pipeline freshness badge: "Up to date" when the weekly data pipeline ran within the last 7 days, "Not checked lately" otherwise.
- An "At a glance" panel on Home with the latest supported release, the next end of support and the latest preview build.
- Seventeen trivia questions and nine "Did you know?" facts, three of them computed from the data.
- Web app manifest, PNG and ICO favicons, and home-screen icons.

### Changed

- Dated standalone Windows Admin Center to April 2018 in the 2019-era catalog and added facts about Project Honolulu and Viridian.
- New logo: an open book with a bookmark in the four release colours. It replaces the book-and-grid mark in the header, favicon, app icons and social cards.
- Line icons replace emoji in the navigation, page headings, buttons and filters, and each chapter has its own colour.
- Sunset & Graveyard shows each entry on a 2016 → 2028 release track, with count tiles, per-release counts and a "Show everything" shortcut.
- Lineage shows the whole table with colour-coded changes, filters and search, explains empty releases, and becomes timeline cards on narrow screens.
- Light mode has its own release palette, so release colours stay vivid and readable.
- The navigation marks the current page with an underline and has short labels on mobile; Known Issues filters are more compact.
- The footer links blog.graa.dev directly.

### Fixed

- The previous/next links at the bottom of each page no longer overflow the content width.

## [0.9.3] - 2026-12-04

### Added

- Active Directory chapter and release API fields for schema versions and the highest domain and forest functional levels. The 2028 values remain unverified.
- Light and dark README screenshots, six new trivia questions, the full collection of landing-page facts on Trivia, and left/right arrow keys for chapter navigation.

### Changed

- Feature categories stay in alphabetical order and carry across releases when they still match. The chapter menu fits on one line, and the footer keeps utility links instead of repeating the menu.
- The vNext log summarizes tracked changes in one row per feature per snapshot; the JSON API retains the individual changes.
- Global and Features search recognize acronyms such as PQC and ADCS directly in the browser.
- Added a WoW64 watch note to vNext, explicitly distinguishing the Ignite pre-day report from confirmed release changes.
- Linked Erik's blog in the footer and noted the reported PowerShell 7.6.9 LTS version for preview build 29706.
- Added the Almanac author's firsthand report from the Ignite 2026 Windows Server pre-day on ACME for AD CS, distinct from Microsoft's public statement on automatic certificate management.
- Added post-quantum certificate signing in AD CS under Server 2025 (May 2026 update), distinct from hybrid TLS key exchange in vNext.
- Corrected the vMode release timeline: it reached GA in Windows Admin Center 2611, independently of Windows Server 2028.
- Simplified Home with an open-book favicon and a direct link to the feature catalog; removed duplicate buttons, stats and the lifecycle chart. The release cards now link to the full chart on Support.
- Added a compact “Did you know?” card above the homepage release overview. It opens with a random 2028 or general fact, then lets you browse all releases.
- Features and Sunset & Graveyard now open on the 2028 vNext preview. Other releases remain selectable.
- Marked the Server 2022 Azure Edition introductions of Hotpatch and SMB over QUIC in Lineage, distinct from their broader availability in 2025.
- Added the “Windows Server, from shipped to vNext” tagline and clarified early-access requirements for on-premises AI inference on 2028.
- Added a link from the vNext introduction to Microsoft's guide for trying Server Insider builds in a lab.
- Expand the PowerShell 5.1 and WSUS entries to see migration checklists and Microsoft guidance.

## [0.9.2] - 2026-12-04

### Changed

- Sunset & Graveyard now separates still-shipping and removed features, with release filters, visible replacements and expandable migration notes.
- Lineage keeps release and capability labels in view, identifies changes and links related Graveyard entries. Timeline shows a single filtered event count.
- The vNext page now includes a build-specific GA preparation checklist and rotating pilot suggestions.

## [0.9.1] - 2026-12-03

### Changed

- 📐 Tighter, less airy layout: the home hero sits right under the menu (the release-years badge is gone), with less padding on sections, cards, tiles and the footer.

## [0.9.0] - 2026-12-03

### Changed

- 🧭 Page navigation is now its own tab bar under the header, with an icon for every page, a Home tab and a highlighted current page.
- 🧩 Features opens on the latest supported release (2025). Use **All releases** or `features.html#all` to see everything.

## [0.8.0] - 2026-12-03

### Added

- 🌗 Light mode. It follows the system setting by default, and the nav toggle or `t` switches and remembers it. Code blocks and the slideshow stay dark.
- 🖼️ Link previews: every page has its own 1200×630 Open Graph and Twitter card image (`src/og/`, rendered with `npm run og`), plus canonical URLs.

### Changed

- 🤝 The footer says the Almanac is an independent community project, not affiliated with or endorsed by Microsoft.

### Fixed

- The Support page no longer scrolls sideways on mid-width screens.

## [0.7.0] - 2026-12-03

### Added

- 🛟 **Support** page: latest supported release, a countdown to the next end of support, a card per release (2008 to 2028) with mainstream, extended and ESU dates, a lifecycle Gantt chart, a build checker and a PowerShell snippet.
- 🗓️ **Timeline** page: releases, support milestones, vNext preview builds, feature waves and Graveyard entries in date order, with filters and a Today marker.
- ✅ Features page shows the latest supported release (currently Windows Server 2025) and each release's support status.
- 🔌 `/api/v1/support.json` and `/api/v1/timeline.json`; passed support milestones appear in the RSS and JSON feeds.
- 🔄 The weekly pipeline refreshes support dates from Microsoft Lifecycle and latest updates from release information, commits them to `main` directly, logs every change in `history/lifecycle-log.json` and redeploys. Windows Server 2028 dates appear automatically once Microsoft publishes them.
- ⏰ Pages rebuilds daily so support states in the API stay current.
- ⌨️ `g m` for Timeline and `g s` for Support. Search includes support status.

### Fixed

- Windows Server 2022 mainstream support end date is 13 Oct 2026.

## [0.6.0] - 2026-12-03

First public release.

### Added

- 🚀 Published as an open-source repo, deployed to GitHub Pages at almanac.graa.dev.
- 🔍 Search across pages, features, releases, the Graveyard, vNext builds, lineage and facts. Open it with <kbd>/</kbd> or <kbd>Ctrl</kbd>/<kbd>⌘</kbd>+<kbd>K</kbd>.
- ⌨️ Keyboard shortcuts: `g` plus a letter to jump between pages, `s` for the slideshow, `?` for help.
- 🏷️ Version in the footer and in `version.json` and the API metadata.
- 🐳 Docker image at `ghcr.io/erikgraa/server-almanac`, tagged with the version, `stable` and `latest`, for amd64 and arm64.
- 🔄 Weekly data-update workflow. It watches Windows Server Insiders and Microsoft Learn, drafts entries with GitHub Models and opens a PR.
- 🤖 "AI-drafted" badge on vNext builds that haven't been reviewed yet.
- ⚙️ CI, Pages, Docker and release workflows.

### Earlier (pre-repo prototypes, 0.1–0.5)

- 🧩 Features for Windows Server 2019, 2022, 2025 and 2028 (vNext · preview), with their significance, what changed and PowerShell to enable or disable them.
- 🖼️ One headline slide per release, a slideshow, trivia, a quiz and "Did you know?" facts on the home page.
- 🪦 Sunset and Graveyard timeline built from Microsoft's removed and deprecated features list, with 🌅 for deprecated and 🪦 for removed.
- 🌳 Feature lineage across releases.
- 📄 Split into separate pages: Home, Features, vNext log, Graveyard, Lineage, Trivia and API.
- 🔌 Static JSON API, RSS and JSON Feed.
- 🧪 vNext build log with snapshots for each build and tracked changes between preview builds.

[Unreleased]: https://github.com/erikgraa/server-almanac/compare/v0.9.4...HEAD
[0.9.4]: https://github.com/erikgraa/server-almanac/compare/v0.9.3...v0.9.4
[0.9.3]: https://github.com/erikgraa/server-almanac/compare/v0.9.2...v0.9.3
[0.9.2]: https://github.com/erikgraa/server-almanac/compare/v0.9.1...v0.9.2
[0.9.1]: https://github.com/erikgraa/server-almanac/compare/v0.9.0...v0.9.1
[0.9.0]: https://github.com/erikgraa/server-almanac/compare/v0.8.0...v0.9.0
[0.8.0]: https://github.com/erikgraa/server-almanac/compare/v0.7.0...v0.8.0
[0.7.0]: https://github.com/erikgraa/server-almanac/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/erikgraa/server-almanac/releases/tag/v0.6.0
