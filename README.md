# FluxStats

Dynamic SVG cards, badges, and charts for your GitHub README. Pick a style in the Studio,
preview it with your data, and copy the Markdown.

[![Open FluxStats Studio](https://fluxstats.xmls.app/api/badges/static?label=FLUXSTATS&value=Open%20Studio&theme=xml-studio&style=editorial)](https://fluxstats.xmls.app/)
[![CI status](https://fluxstats.xmls.app/api/badges/github/ci?owner=zSnowww&repo=FluxStats&workflow=ci.yml&theme=xml-studio&style=outline)](https://github.com/zSnowww/FluxStats/actions/workflows/ci.yml)
[![Latest release](https://fluxstats.xmls.app/api/badges/github/release?owner=zSnowww&repo=FluxStats&theme=xml-studio&style=outline)](https://github.com/zSnowww/FluxStats/releases)
[![License](https://fluxstats.xmls.app/api/badges/github/license?owner=zSnowww&repo=FluxStats&theme=xml-studio&style=outline)](LICENSE)

**Currently Building** shows which public repositories you've worked on most over the last
30 days. Click the card to customize this example in the [Studio](https://fluxstats.xmls.app/).

[![Currently Building for zSnowww](https://fluxstats.xmls.app/api/github/building?username=zSnowww&repos_count=3&theme=ryoku&animate=false)](https://fluxstats.xmls.app/?card=building&username=zSnowww&repos_count=3&theme=ryoku&animate=false)

Paste this into your GitHub profile README and replace `zSnowww` with your username.

```md
![Currently Building](https://fluxstats.xmls.app/api/github/building?username=zSnowww&repos_count=3&theme=ryoku)
```

## Cards

[![Contribution activity](https://fluxstats.xmls.app/api/github/contributions?username=zSnowww&type=activity&theme=tokyo-night&animate=false)](https://fluxstats.xmls.app/?card=activity&username=zSnowww&theme=tokyo-night)

All cards accept the common parameters below, plus their own.

| Card               | Endpoint                    | Own parameters                                                                                                  |
| ------------------ | --------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Stats              | `/api/github/stats`         | `show_icons` (`true`)                                                                                           |
| Languages          | `/api/github/languages`     | `langs_count` (1-10, `6`), `hide` (`html,css`), `layout` (`bars` \| `compact`), `palette` (`theme` \| `github`) |
| Contributions      | `/api/github/contributions` | `type`: `calendar` (heatmap) or `activity` (weekly curve + current/longest streak)                              |
| Streak             | `/api/github/streak`        | — (all-time total, current and longest streak, last 30 days)                                                    |
| Top repos          | `/api/github/repos`         | `repos_count` (1-10, `5`), `exclude` (`repo-a,repo-b`), `hide_archived` (`false`), `palette`                    |
| Currently building | `/api/github/building`      | `repos_count` (1-10, `5`); public repos ranked by commits in the last 30 days                                   |
| Profile            | `/api/github/profile`       | `show_icons`, `langs_count`, `hide`, `palette` (stats + languages + streak in one card)                         |

Top repos never lists the profile README repo (`user/user`). The streak card covers the
user's whole history: it asks GitHub for every contribution year in a single aliased query.

The activity curve uses calendar-week totals for completed weeks and a trailing seven-day total
for the week in progress. This keeps the chart from dropping just because a new week started.
The curve passes through the measured values without overshooting peaks or troughs.

Two parameters only affect `type=activity`: `width` (360-900, `450`) sets the card's width in
pixels, and `hide_stats=true` removes the streak row and leaves just the chart:

```md
![Activity](https://fluxstats.xmls.app/api/github/contributions?username=zSnowww&type=activity&width=720&hide_stats=true)
```

Calendar, activity, streak and profile contributions also read the public profile calendar,
including anonymous private activity when the user enables GitHub's **Private contributions**.
Public calendar requests use no token and are cached for one hour per profile/range per running
instance (the deployment CDN also caches cards). If GitHub's HTML changes or cannot be fetched,
the cards fall back to API counts; API counts are never reduced. Profile commits remain an API
metric and are not inferred from anonymous calendar totals.

**Stats** counts what the token can see. Pull requests and issues in private repositories are
only included if the token can read them; _Contributions (past year)_ adds GitHub's anonymous
private count, which mixes commits, pull requests, issues and reviews.

**Currently building** lists up to 100 public repositories returned by GitHub's contribution
API, ranked by the user's commit contributions over the last 30 UTC calendar days (including today).
The card displays the top `repos_count`. **Private & other work** is the period's total minus
those displayed commits: it includes anonymous private activity, omitted repositories, issues,
pull requests, reviews and other contribution types. It is not a count of private commits.
Private and internal repository names are never displayed, even if the token can access them.

```md
![Currently building](https://fluxstats.xmls.app/api/github/building?username=zSnowww&theme=ryoku&accent_color=e2342a)
```

Languages are measured by code size across the user's public, non-fork repos; anything past
`langs_count` is grouped into "Other". `palette=theme` (default) shades the theme accent;
`palette=github` uses GitHub's Linguist colors.

### Decoration

Static pieces for the rest of a README. They don't call GitHub, so they're cached for a day.
All take `theme` and the color overrides.

| Piece    | Endpoint              | Parameters                                                                                                                                                          |
| -------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Terminal | `/api/decor/terminal` | `lines` (`;`-separated, up to 8), `prompt` (`~ $`), `title`, `width` (320-1000). Types and erases each line in a loop (SMIL, which GitHub animates inside `<img>`). |
| Badge    | `/api/decor/badge`    | Existing badge URL, preserved for old READMEs. Accepts the new options below when supplied. Wrap it in a link: SVG inside `<img>` can't be clicked.                 |
| Divider  | `/api/decor/divider`  | `label` (a word or a kanji), `width` (200-1200). Transparent background.                                                                                            |

Text in decoration uses a monospace font: SVG can't measure text, so widths are computed per
character (CJK and emoji count as double width).

### Flux Badges

`/api/badges/static` creates a custom badge without GitHub data. For example:

```md
![Build](https://fluxstats.xmls.app/api/badges/static?label=BUILD&value=Passing&theme=xml-studio&style=outline&icon=dot&radius=6&height=30)
```

| Parameter                                  | Values / limit                                                         | Default                 |
| ------------------------------------------ | ---------------------------------------------------------------------- | ----------------------- |
| `label`, `value`                           | Text up to 30 / 40 characters; `label` required                        | —                       |
| `style`                                    | `classic`, `outline`, `terminal`, `soft`, `minimal`, `editorial`       | `classic`               |
| `icon`                                     | Built-in icon name, including `dot`, `check`, `code`, `star`, `github` | none                    |
| `radius`, `height`, `padding`              | 0–32 (at most half the height), 20–64, 4–32                            | `6`, `30`, `11`         |
| `font_size`, `font_weight`                 | 9–24; 400, 500, 600, 700                                               | `12`, `600`             |
| `separator`, `uppercase`, `transparent`    | `true` or `false`                                                      | `true`, `true`, `false` |
| `icon_color`, `label_color`, `value_color` | Hex color, with or without `#`                                         | theme colors            |

The six styles change layout and geometry, not only colors. SVG text uses a monospace fallback
so the server can calculate its width. On opaque badges, text colors with less than 4.5:1
contrast are replaced by a readable theme color. A transparent badge cannot know the README
background, so explicit text colors are preserved. The original `/api/decor/badge` appearance
remains unchanged unless a new badge option is passed; an explicit `style=classic` selects the
new two-part composition.

Editorial keeps its mint accent slash and ignores `icon`. Badge Studio disables the icon
selector while Editorial is selected. The icon catalogue consists of local line icons only;
unrecognized icon names and arbitrary SVG are rejected.

In Badge Studio, select **GitHub repo** as the badge data source to configure a public
repository badge. Choose a metric, enter the owner and repository, and copy the generated
Markdown. CI also needs a workflow filename; commits can use a 1–90 day window. The main
preview loads live data. Style and theme galleries use illustrative values so browsing
variants does not make repeated GitHub API requests.

Badge Studio also includes ready-made strips under **Preset**. The same presets are
available directly as `/api/badges/preset/social`, `/api/badges/preset/stack`,
`/api/badges/preset/project`, and `/api/badges/preset/status`. Use `items=...` to keep
specific badges from a preset, for example `?items=Telegram,GitHub`.

### GitHub repository badges

These dynamic examples use public GitHub data. Replace `owner` and `repo` with your own repository:

```md
![Stars](https://fluxstats.xmls.app/api/badges/github/stars?owner=zSnowww&repo=FluxStats&theme=xml-studio-light&style=editorial)
![Release](https://fluxstats.xmls.app/api/badges/github/release?owner=zSnowww&repo=FluxStats&theme=xml-studio)
```

Available metric paths are `stars`, `forks`, `release`, `license`, and `issues`.
`issues` counts open issues without pull requests via GitHub Search. Public repositories
work without a token; setting `GITHUB_TOKEN` on the server raises the GitHub API limit.
Counters refresh every 10 minutes, release and license every hour, and error images after
one minute. A repository with no published release displays `none` with a one-minute CDN TTL.

CI and activity badges use the same endpoint family:

```md
![CI](https://fluxstats.xmls.app/api/badges/github/ci?owner=zSnowww&repo=FluxStats&workflow=ci.yml&theme=xml-studio)
![Commits](https://fluxstats.xmls.app/api/badges/github/commits?owner=zSnowww&repo=FluxStats&days=30&theme=xml-studio-light)
```

`ci` reads the latest run of the specified workflow on the repository's default branch;
it shows `passing`, `failing`, `pending`, or `unknown`, with a two-minute refresh for known
states. `commits` counts commits in 1–90 UTC calendar days, including today. It refreshes
every 15 minutes; if more than 1000 commits match, it displays `1000+` instead of an exact total.

An npm downloads badge uses `package` and `period=last-week|last-month`, including scoped
packages such as `@hono/node-server` (URL-encode the package name):

```md
![npm downloads](https://fluxstats.xmls.app/api/badges/npm/downloads?package=%40hono%2Fnode-server&period=last-week&theme=xml-studio-light)
```

Successful npm counts refresh hourly; an unavailable package or service shows an error SVG
with a one-minute cache lifetime.

### Flux Microcards

Compact SVG charts are available at `/api/microcards/static`. Static examples use only the
numbers in the URL; they do not claim to measure a live service:

```md
![Coverage](https://fluxstats.xmls.app/api/microcards/static?label=COVERAGE&value=87.5%25&kind=progress&percent=87.5&theme=xml-studio-light)
![Activity](https://fluxstats.xmls.app/api/microcards/static?label=ACTIVITY&value=%2B24&kind=bar&points=10,40,0,80,60,100&theme=xml-studio)
```

`kind` is `bar`, `sparkline`, or `progress`. Bars and sparklines require 2–30 comma-separated
`points` in the range 0–100. Progress requires `percent` in the same range. Static Microcards
are cached for a day.

`label` is required and accepts up to 24 characters. `value` is optional text of up to 20
characters, and `kind` defaults to `bar`. Anything outside these limits returns an error card.

For live GitHub commit activity, use `/api/microcards/github/commits?owner=zSnowww&repo=FluxStats&days=30`.

[![FluxStats commit activity](https://fluxstats.xmls.app/api/microcards/github/commits?owner=zSnowww&repo=FluxStats&days=30&theme=xml-studio)](https://github.com/zSnowww/FluxStats/commits/develop/)

It reuses the commit series behind the badge, fills zero-commit UTC days, and refreshes every
15 minutes. An empty repository displays `no data`; above the 1000-commit counting limit,
the card shows `1000+` alongside the chart from the first 1000 commits.

### Themes

| Group         | Themes                                                                                                                               |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| FluxStats     | `graphite` (default), `midnight`, `forest`, `ember`                                                                                  |
| Studios       | `xml-studio` (dark), `xml-studio-light` (white background, dark text); both use the mint accent                                      |
| Ryoku schemes | `nord`, `tokyo-night`, `catppuccin-mocha`, `rose-pine`, `gruvbox`, `dracula`, `everforest`, `kanagawa`, `one-dark`, `solarized-dark` |
| Omarchy       | `ryoku`, `aether`, `aether-sakura`                                                                                                   |
| GitHub        | `github-dark`, `github-light`, `paper`                                                                                               |

Every theme is checked for WCAG AA text contrast in `tests/unit/themes.test.ts`.

### Common parameters

| Param                                                                   | Default    | Notes                                                       |
| ----------------------------------------------------------------------- | ---------- | ----------------------------------------------------------- |
| `username`                                                              | —          | required                                                    |
| `theme`                                                                 | `graphite` | see [Themes](#themes)                                       |
| `hide_border`                                                           | `false`    |                                                             |
| `animate`                                                               | `true`     | subtle entry animations (off with `prefers-reduced-motion`) |
| `bg_color`, `title_color`, `text_color`, `accent_color`, `border_color` | —          | hex, with or without `#`                                    |

## Self-hosting

Try the [hosted demo](https://fluxstats.xmls.app/) for GitHub cards and badges. Run your own instance to use your own GitHub API quota or Spotify account.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FzSnowww%2FFluxStats&env=GITHUB_TOKEN&envDescription=GitHub%20token%20with%20read-only%20access%20to%20public%20data)

1. [Create a GitHub token](https://github.com/settings/tokens). A classic token with no scopes is
   enough, or a fine-grained token with **Public repositories (read-only)**. Don't use a
   fine-grained token limited to _Only select repositories_: GitHub hides every other repository
   from it, even public ones, and the stats card can't add up stars (it shows `–`). Don't grant
   access to private repositories: the cards don't need it.
2. Deploy with the button and set `GITHUB_TOKEN`. To update later, sync your copy and redeploy.
3. Use your deployment URL in place of `https://fluxstats.xmls.app` in the public examples and `https://your-host` in the Spotify example.

Automatic Vercel deployments are enabled for `main` and `develop`. If your fork uses
another production branch, add its name to `git.deploymentEnabled` in `vercel.json`.

To run it on your own server instead, set `GITHUB_TOKEN` (and optionally `PORT`) in `.env`, then
`bun install && bun run start`. The cache is in memory, so put a CDN or caching proxy in front
if you expect traffic.

### Spotify cards

The hosted production site displays the maintainer's top tracks and selected playlists.
Spotify is off in previews and disabled by default on new installations. Each instance
uses one Spotify account. To display your own listening history, deploy your own instance.

Enabling Spotify makes the resulting SVGs public. On Vercel, scope the settings below to
Production and redeploy after changing them. Keep the credentials out of preview builds.

1. Create an app in the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard)
   and add `http://127.0.0.1:8888/callback` as a redirect URI.
2. Set `SPOTIFY_CLIENT_ID` and `SPOTIFY_CLIENT_SECRET` in your local `.env`, then run
   `bun run spotify:auth`. Open the URL it prints to authorize your Spotify account.
   The script saves `SPOTIFY_REFRESH_TOKEN` and `SPOTIFY_AUTHORIZED_AT` in `.env`.
3. Set `SPOTIFY_ENABLED=true` and the Spotify credentials on your own server. To enable
   playlist cards, set `SPOTIFY_PLAYLIST_IDS` to a comma-separated list of playlist IDs or
   URLs you want to make visible in public SVGs. An empty list keeps all playlists disabled.
   Run the authorization script again if Spotify revokes or expires the refresh token.

| Card       | Endpoint                  | Options                                                  |
| ---------- | ------------------------- | -------------------------------------------------------- |
| Top tracks | `/api/spotify/top-tracks` | `range=short\|medium\|long`, `count=1–10`                |
| Playlist   | `/api/spotify/playlist`   | `id=PLAYLIST_ID`, `order=recent\|playlist`, `count=1–10` |

Choose `style=editorial` or `style=mixtape` for 300 px cover art, or `style=compact`
for 64 px thumbnails. If Spotify has no image at the requested size, FluxStats uses
the closest available size at or above it, or the largest available size below it.
The default style is `classic`. Theme and color overrides also work on Spotify cards.
`mixtape` uses the `paper` theme unless you set `theme`.

`range` covers roughly the last 4 weeks (`short`, the default), 6 months (`medium`) or year
(`long`). `count` defaults to `5`, and `order` defaults to `recent`, which lists the most
recently added songs first. Use `order=playlist` to keep the playlist's own order.

```md
[![My top tracks](https://your-host/api/spotify/top-tracks?style=editorial&range=short)](https://open.spotify.com/track/TRACK_ID)
```

Replace the link target with the relevant Spotify track or playlist. Keep your credentials
in server environment variables and share only the card URL.

## Development

```sh
install -m 600 .env.example .env   # add a GITHUB_TOKEN
bun install
bun run dev            # http://localhost:3100 opens the card generator
bun run preview        # renders every card × theme into preview/index.html with sample data
bun test
bun run typecheck
```

## Layout

```
src/
  app.ts            Hono app and route mounting
  pages/            generator page (Hono JSX, server-rendered)
  routes/           HTTP: parse query → fetch → render
  github/           GraphQL helper + one fetcher per card (stats, languages, contributions)
  cards/            SVG renderers; frame.ts is the shared shell
  themes/           theme tokens + overrides
  domain/           models, schemas, Result, AppError
  lib/              escaping, chart helpers (axes, month ticks), TTL cache
```

`public/assets/` holds the generator's client script and styles (plain JS/CSS, no build step).

Adding a theme = one object in `src/themes/index.ts` (plus its group in `THEME_GROUPS`). Adding a card = a renderer in
`src/cards/` built on `renderFrame`, plus a route.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). To report a vulnerability, see [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE)
