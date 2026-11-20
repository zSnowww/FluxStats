# FluxStats

Dynamic SVG cards for your GitHub README. Built with [Hono](https://hono.dev) on Bun.

```md
![stats](https://your-host/api/github/stats?username=octocat&theme=graphite)
```

## Cards

All cards accept the common parameters below, plus their own.

| Card          | Endpoint                    | Own parameters                                                                                                  |
| ------------- | --------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Stats         | `/api/github/stats`         | `show_icons` (`true`)                                                                                           |
| Languages     | `/api/github/languages`     | `langs_count` (1-10, `6`), `hide` (`html,css`), `layout` (`bars` \| `compact`), `palette` (`theme` \| `github`) |
| Contributions | `/api/github/contributions` | `type`: `calendar` (heatmap) or `activity` (weekly curve + current/longest streak)                              |

Languages are measured by code size across the user's public, non-fork repos; anything past
`langs_count` is grouped into "Other". `palette=theme` (default) shades the theme accent;
`palette=github` uses GitHub's Linguist colors.

### Themes

| Group         | Themes                                                                                                                               |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| FluxStats     | `graphite` (default), `midnight`, `forest`, `ember`                                                                                  |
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

## Development

```sh
cp .env.example .env   # add a GITHUB_TOKEN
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
