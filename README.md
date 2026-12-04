# 📚 The Server Almanac

> Every Windows Server release from **2019 → 2022 → 2025 → 2028 (vNext · preview)**: what's new, why it matters, what changed, and how to turn it on or off with PowerShell.

🌐 **[almanac.graa.dev](https://almanac.graa.dev)** · 🐳 [`ghcr.io/erikgraa/server-almanac`](https://github.com/erikgraa/server-almanac/pkgs/container/server-almanac) · 📝 [Changelog](CHANGELOG.md)

<a href="https://almanac.graa.dev/"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/home-dark.webp">
  <img src="docs/screenshots/home-light.webp" alt="Almanac home with a Windows Server fact and four release cards, from 2019 to the 2028 preview.">
</picture></a>

## ✨ What's inside

| Page | |
|---|---|
| 🏠 **Home** | Release headlines, “Did you know?” facts and an overview of the Almanac |
| 🧩 **Features** | Every feature by release, with its significance, the before/after and PowerShell to enable or disable it. Shows the ✅ latest supported release |
| 🧪 **vNext log** | Each 2028 preview build with highlights, the features it introduced and tracked data changes between builds |
| 🗓️ **Timeline** | Releases, support milestones, preview builds, feature waves and removals in date order |
| 🛟 **Support** | End-of-support countdowns, mainstream/extended/ESU dates, the latest update per release and a build checker |
| 🌐 **Active Directory** | Compare schema versions, domain and forest functional levels, and the features those levels enable |
| 🪦 **Graveyard** | Filter by status or release to see each item's milestones and replacement, then expand the row for migration guidance |
| 🌳 **Lineage** | Compare capabilities release by release, with introductions, updates and removals labelled |
| 🎲 **Trivia** | A Windows Server quiz and the full, filterable collection of “Did you know?” facts |
| 🔌 **API** | Static JSON, RSS and JSON Feed |

🌗 Light and dark themes follow your system setting. Use the nav toggle or <kbd>t</kbd> to switch. Every page also has its own link preview image.

<details>
<summary>See Sunset &amp; Graveyard: release milestones and migration guidance</summary>

<a href="https://almanac.graa.dev/graveyard.html"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/sunset-dark.webp">
  <img src="docs/screenshots/sunset-light.webp" alt="Sunset and Graveyard filtered to the 2028 preview, with status filters, release milestones and replacements.">
</picture></a>

</details>

## ⌨️ Keyboard shortcuts

| Key | Action |
|---|---|
| <kbd>/</kbd> or <kbd>Ctrl</kbd>/<kbd>⌘</kbd>+<kbd>K</kbd> | 🔍 Search everything |
| <kbd>↑</kbd> <kbd>↓</kbd> <kbd>Enter</kbd> <kbd>Esc</kbd> | Move through results, open one, close |
| <kbd>g</kbd> then <kbd>h</kbd> <kbd>f</kbd> <kbd>v</kbd> <kbd>m</kbd> <kbd>s</kbd> <kbd>g</kbd> <kbd>l</kbd> <kbd>t</kbd> <kbd>a</kbd> | Go to Home, Features, vNext, Timeline, Support, Graveyard, Lineage, Trivia, API |
| <kbd>s</kbd> | ▶️ Slideshow |
| <kbd>t</kbd> | 🌗 Light or dark theme |
| <kbd>?</kbd> | Show all shortcuts |

## 🔌 API and feeds

Everything is static JSON with no keys and CORS open.

```text
/api/v1/index.json          endpoint list
/api/v1/almanac.json        everything in one file
/api/v1/features.json       /api/v1/features/<id>.json
/api/v1/graveyard.json      /api/v1/vnext.json
/api/v1/releases.json       /api/v1/lineage.json
/api/v1/support.json        /api/v1/timeline.json
/feed.xml (RSS)             /feed.json (JSON Feed)
/version.json
```

## 🐳 Self-host with Docker

```sh
docker run -d -p 8080:8080 ghcr.io/erikgraa/server-almanac:stable
```

| Tag | Meaning |
|---|---|
| `stable` | Latest tagged release (no pre-releases) |
| `0.9.3`, `0.9` | A specific release |
| `latest` | Latest commit on `main`, including new data |
| `sha-abc1234` | An exact commit |

Images are multi-arch (amd64 and arm64), run nginx as non-root on port 8080, and have a health check. To build one with your own URL in the feeds:

```sh
docker build --build-arg ALMANAC_BASE=https://almanac.example.com/ -t server-almanac .
```

## 🔄 How it stays up to date

Every Monday the **Data update** workflow:

1. 📡 reads the [Windows Server Insiders](https://techcommunity.microsoft.com/category/windows-server/blog/windowsserverinsiders) feed for new "Announcing … Preview Build" posts;
2. 📘 checks the Microsoft Learn "What's new" and "Removed or deprecated features" pages for changes;
3. 🤖 drafts highlights and proposed feature and Graveyard changes with **GitHub Models**, using the built-in `GITHUB_TOKEN` (no Copilot licence or extra secret needed);
4. 🛟 refreshes support dates from [Microsoft Lifecycle](https://learn.microsoft.com/en-us/lifecycle/products/?terms=windows%20server) and latest updates from [release information](https://learn.microsoft.com/en-us/windows/release-health/windows-server-release-info). These are facts, so they're committed straight to `main`, logged in `history/lifecycle-log.json` and redeployed;
5. 🧾 opens a pull request for review. New builds are added to the log and marked 🤖 AI-drafted until you remove `"ai": true`. Proposals are listed in the PR body, not applied.

Global search and the Features filter index Almanac records in the browser, independently of the update workflow. New entries automatically pick up the shared vocabulary in `src/search.js` (for example, `PQC` and `post quantum cryptography`). A feature or Graveyard record can also specify an optional `aliases` array for a name unique to that entry.

Merging to `main` deploys to GitHub Pages and publishes `:latest`. Pages also rebuilds daily so support states in the API stay current (the site itself works them out live). Each build stores a data snapshot in `history/vnext/`, so changes between previews are never lost.

> 💡 Pull requests opened by `GITHUB_TOKEN` don't trigger CI. Close and reopen the PR, or run CI manually, if you want checks on it.

## 🛠️ Development

```sh
npm run build          # → dist/
npm run build:local    # URLs for http://localhost:8080/
npm run serve          # preview dist/
npm run update:dry     # check sources without writing
npm run og             # re-render link preview images in src/og/ (needs Chrome or Edge)
```

Content lives in `src/data/`. `scripts/build.mjs` generates the pages, API and feeds, and `scripts/update.mjs` is the watcher.

To release, bump `version` in `package.json`, move `[Unreleased]` in the changelog to the new version, then tag it with `git tag v0.10.0 && git push --tags`.

## ⚠️ Disclaimer

This is an unofficial community project and isn't affiliated with Microsoft. Windows Server 2028 information comes from preview builds and may change. Always check the linked Microsoft sources.

📄 [MIT](LICENSE)
