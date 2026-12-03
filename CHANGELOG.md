# Changelog

All notable changes to The Server Almanac. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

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

[Unreleased]: https://github.com/erikgraa/server-almanac/compare/v0.6.0...HEAD
[0.6.0]: https://github.com/erikgraa/server-almanac/releases/tag/v0.6.0
