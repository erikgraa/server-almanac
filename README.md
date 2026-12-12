# The Server Almanac

*Windows Server, from shipped to vNext.*

A field reference for Windows Server admins: compare releases, check what a build supports, and plan around changes before upgrading. The feature catalog covers **2019, 2022, 2025 and the 2028 preview**; lifecycle history goes further back.

**[Open the Almanac](https://almanac.graa.dev/)** · [Changelog](CHANGELOG.md) · [Container image](https://github.com/erikgraa/server-almanac/pkgs/container/server-almanac)

<a href="https://almanac.graa.dev/"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/home-dark.webp">
  <img src="docs/screenshots/home-light.webp" alt="Almanac home showing the hero, an at-a-glance panel with support and preview status, and a Windows Server fact.">
</picture></a>

## Find what you need

| If you need to… | Start here |
|---|---|
| Decide what to test before an upgrade | [Features](https://almanac.graa.dev/features.html) explains what changed and includes PowerShell checks. [Lineage](https://almanac.graa.dev/lineage.html) compares the same capability across releases. |
| Replace a role or a legacy tool | [Sunset & Graveyard](https://almanac.graa.dev/graveyard.html) separates deprecated, optional and removed components, with replacements and migration checklists where available. |
| Identify a build or check a support deadline | [Support](https://almanac.graa.dev/support.html) covers builds, latest updates and lifecycle dates. [Active Directory](https://almanac.graa.dev/active-directory.html) compares schema versions and domain and forest functional levels. |
| Catch up on preview changes | The [vNext log](https://almanac.graa.dev/vnext.html) tracks Insider builds and changes between snapshots; the [Timeline](https://almanac.graa.dev/timeline.html) puts previews, releases and support milestones in date order. |
| Investigate a symptom after patching | [Known Issues & Fixes](https://almanac.graa.dev/kb.html) finds known issues by symptom, error, KB or build. Filter by release and source to distinguish an affected build from the update that fixed it. |
| Explore or teach | [Trivia](https://almanac.graa.dev/trivia.html) has the quiz and “Did you know?” collection. Press `s` for the slideshow, `/` to search, or `?` for shortcuts. |

<details>
<summary>See the Sunset &amp; Graveyard view</summary>

<a href="https://almanac.graa.dev/graveyard.html"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/sunset-dark.webp">
  <img src="docs/screenshots/sunset-light.webp" alt="Sunset &amp; Graveyard showing release filters, removal milestones and replacements.">
</picture></a>

</details>

<details>
<summary>See preview listings in Known Issues &amp; Fixes</summary>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/kb-dark.webp">
  <img src="docs/screenshots/kb-light.webp" alt="Known Issues &amp; Fixes filtered to Preview listing, showing Windows Server 2028 issues from Insider notes.">
</picture>

</details>

## Sources, search and updates

The [weekly watcher](.github/workflows/update.yml) checks Microsoft Learn, Windows Server Insider announcements, lifecycle dates and servicing information. Structured lifecycle changes update automatically. Editorial changes and AI-drafted highlights go through a review PR; vNext snapshots preserve what changed between builds.

Known Issues & Fixes is not an exhaustive list. It draws on a curated set of first-party Microsoft sources: Release Health, Support KBs, Learn guides and Windows Server Insider notes. Search runs locally by identifier or reviewed symptom phrase. **Search enriched** means an editor added search wording, not that AI determined the cause or fix. The watcher retains source observations when Microsoft revises or removes a listing.

The KB watcher reads known-issues sections in both legacy articles and tabbed product layouts. An explicit statement that Microsoft knows of no issues is a valid observation; a missing or empty section still fails the update rather than being treated as evidence that no issues exist.

Use the [Update catalog](https://almanac.graa.dev/kb.html?view=updates) to browse by KB, build, release, month or update type. Each entry links to Microsoft and distinguishes issues reported in an update from those it introduced or fixed. For example, [`kb.html#KB5044284`](https://almanac.graa.dev/kb.html#KB5044284) opens a specific update. Server 2028 Insider builds link to their announcements rather than an invented KB. The daily Pages build picks up new release-table entries without dropping older ones; issue descriptions and fixes remain subject to editorial review.

The [historical servicing ledger](src/data/kb-servicing.json) covers the Server 2019, 2022 and 2025 release tables through November 13, 2026. For Server 2022, 120 of 133 rows have a reviewed known-issues section or an explicit statement that none were known; one baseline notice points to a reviewed cumulative update. Twelve Server 2022 and seven Server 2025 Hotpatch articles have no identifiable known-issues section. The Server 2019 and 2025 launch rows have no KB link. Those gaps do not mean there were no issues.

For scripts and subscriptions, use the [JSON API index](https://almanac.graa.dev/api/v1/index.json), [RSS](https://almanac.graa.dev/feed.xml) or [JSON Feed](https://almanac.graa.dev/feed.json). No API key is required.

### Search from PowerShell

From a checkout, import the [PowerShell module](powershell/ServerAlmanac.psm1) and point it at the local site started below. No MCP server is needed:

```powershell
Import-Module .\powershell\ServerAlmanac.psm1
Find-AlmanacIssue 'OSLicense 0x80041008' -Release 2025 -BaseUri http://localhost:8080/ |
    Select-Object Title, FixKB, FixBuild, FixType, Source
```

Search by symptom, KB, error code or build. Results are PowerShell objects, one per matching release; no output means no match in this index. Omit `-BaseUri` to query the live Almanac.

## Run it

**Docker:** `docker run --rm -p 8080:8080 ghcr.io/erikgraa/server-almanac:stable` serves the latest tagged release at `http://localhost:8080`. Use `:latest` for `main`.

**From source** (Node.js 20+):

```sh
npm run build:local
npm run serve
```

Edit content in [`src/data`](src/data). The [builder](scripts/build.mjs) generates the site, API and feeds in `dist/`; GitHub Pages serves the static output. Use `npm run update:dry` to inspect proposed data updates.

Independent community project, not affiliated with Microsoft. Preview behavior can change; follow the linked sources before making production decisions. [MIT license](LICENSE).
