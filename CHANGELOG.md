# Changelog

This project follows [Semantic Versioning](https://semver.org).

## Unreleased

### Fixed

- Microcards now measure the uppercase label they display, so labels that grow in uppercase, such as those with `ß`, no longer overlap the chart.
- Studio now announces theme and preset search result counts to screen readers.

## 0.2.1 - 2026-12-23

### Fixed

- Spotify playlist cards now select the most recently added songs across all pages.
- Microcard errors now identify the missing input for each chart type. Progress charts require `percent` and bars and sparklines require `points`.

## 0.2.0 - 2026-12-23

### Added

- Build badges in Studio with presets, custom links and live GitHub metrics. Copy Markdown or HTML from the preview.
- Show npm downloads, commit activity and static bar, sparkline and progress charts in READMEs.
- Enable Spotify top tracks and allowlisted playlists on self-hosted instances. Spotify stays off by default.

### Fixed

- Keep short calendars readable, show tiny language shares correctly and preserve emoji when shortening SVG text.
- Hide internal repositories in Currently Building and show unknown star totals when GitHub returns incomplete data.
- Fix compact numbers near a million or billion, refresh cached entries without evicting unrelated keys and validate badge and chart inputs.
- Keep focus inside the theme dialog and copy the latest form values in Studio.

### Maintenance

- Update Hono to 4.13.26 and address code scanning findings.
- Document local previews without credentials. Run CI on both release and integration branches.

## 0.1.1 - 2026-11-25

- Security: update zod to 4.6.7 (GHSA-mrhx-c7xc-m3w5).
- Invalid boolean parameters now show "Must be true or false". Some other validation messages use
  zod 4's wording.
- Update hono to 4.13.20.

## 0.1.0 - 2026-11-25

First public release.

- GitHub cards: stats, languages, contribution calendar, activity, streak, top repositories,
  currently building and profile.
- Decoration: typing terminal, badges and dividers.
- Themes with color overrides, checked for WCAG AA text contrast.
- Card generator page with live preview and Markdown/HTML snippets.
- Self-hosting on Vercel or any server with Bun.
