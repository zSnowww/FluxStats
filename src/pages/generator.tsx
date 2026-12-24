import { DEFAULT_THEME, THEME_GROUPS, themes, type ThemeName } from '@/themes';
import { ICON_NAMES } from '@/cards/icons';
import { BADGE_PRESET_CATEGORIES, BADGE_PRESET_LINKS } from '@/domain/BadgePresetCatalog';

const GITHUB_BADGE_METRICS = [
  'stars',
  'forks',
  'release',
  'license',
  'issues',
  'ci',
  'commits',
] as const;
const TOTAL_PRESETS = BADGE_PRESET_CATEGORIES.reduce((sum, group) => sum + group.items.length, 0);

/**
 * Definición de cada card para el generador. El cliente recibe esto como JSON,
 * así la página y las rutas no se desincronizan.
 */
export const GENERATOR_CARDS = [
  {
    id: 'stats',
    label: 'Stats',
    alt: 'GitHub stats',
    path: '/api/github/stats',
    fixed: {},
    options: ['show_icons'],
  },
  {
    id: 'languages',
    label: 'Languages',
    alt: 'Top languages',
    path: '/api/github/languages',
    fixed: {},
    options: ['layout', 'palette', 'langs_count', 'hide'],
  },
  {
    id: 'calendar',
    label: 'Calendar',
    alt: 'Contribution calendar',
    path: '/api/github/contributions',
    fixed: { type: 'calendar' },
    options: [],
  },
  {
    id: 'activity',
    label: 'Activity',
    alt: 'Contribution activity and streak',
    path: '/api/github/contributions',
    fixed: { type: 'activity' },
    options: ['hide_stats'],
  },
  {
    id: 'streak',
    label: 'Streak',
    alt: 'Contribution streak',
    path: '/api/github/streak',
    fixed: {},
    options: [],
  },
  {
    id: 'repos',
    label: 'Top repos',
    alt: 'Top repositories',
    path: '/api/github/repos',
    fixed: {},
    options: ['palette', 'repos_count', 'exclude', 'hide_archived'],
  },
  {
    id: 'building',
    label: 'Currently building',
    alt: 'Currently building',
    path: '/api/github/building',
    fixed: {},
    options: ['repos_count'],
  },
  {
    id: 'profile',
    label: 'Profile',
    alt: 'GitHub profile summary',
    path: '/api/github/profile',
    fixed: {},
    options: ['show_icons', 'palette', 'langs_count', 'hide'],
  },
] as const;

/** Valores por defecto de los parámetros: se omiten de la URL generada. */
export const GENERATOR_DEFAULTS = {
  theme: DEFAULT_THEME,
  show_icons: 'true',
  hide_border: 'false',
  animate: 'true',
  layout: 'bars',
  palette: 'theme',
  langs_count: '6',
  hide: '',
  repos_count: '5',
  exclude: '',
  hide_archived: 'false',
  hide_stats: 'false',
};

const themeSwatches = Object.fromEntries(
  THEME_GROUPS.flatMap((group) => group.themes).map((name) => {
    const t = themes[name];
    return [name, [t.background, t.accent, t.text]] as const;
  }),
) as Record<ThemeName, [string, string, string]>;

const config = {
  cards: GENERATOR_CARDS,
  badge: {
    path: '/api/badges/static',
    github: { path: '/api/badges/github', metrics: GITHUB_BADGE_METRICS },
    presets: {
      path: '/api/badges/preset',
      names: BADGE_PRESET_CATEGORIES.map(({ id }) => id),
      items: BADGE_PRESET_CATEGORIES.flatMap((group) =>
        group.items.map(({ id, label, value }) => ({ id, label, value, category: group.id })),
      ),
      links: BADGE_PRESET_LINKS,
    },
    alt: 'Custom badge',
    params: [
      'label',
      'value',
      'style',
      'icon',
      'radius',
      'height',
      'padding',
      'font_size',
      'font_weight',
      'separator',
      'uppercase',
      'transparent',
      'icon_color',
      'label_color',
      'value_color',
    ],
    defaults: {
      label: 'BUILD',
      value: 'Passing',
      style: 'outline',
      icon: 'dot',
      radius: '6',
      height: '30',
      padding: '11',
      font_size: '12',
      font_weight: '600',
      separator: 'true',
      uppercase: 'true',
      transparent: 'false',
    },
  },
  /** Parámetros que aplican a todas las cards. */
  common: ['theme', 'hide_border', 'animate'],
  defaults: GENERATOR_DEFAULTS,
  themes: THEME_GROUPS.flatMap((g) => g.themes),
  themeSwatches,
};

const STUDIO_EXAMPLES = [
  {
    title: 'Currently building',
    description: 'Repositories ranked by recent commits',
    params: { card: 'building', username: 'zSnowww', theme: 'ryoku', repos_count: '3' },
  },
  {
    title: 'Contribution activity',
    description: 'Weekly activity and your streak',
    params: { card: 'activity', username: 'octocat', theme: 'tokyo-night' },
  },
  {
    title: 'Release badge',
    description: 'Latest release from a GitHub repository',
    params: {
      mode: 'badges',
      source: 'github',
      metric: 'release',
      owner: 'zSnowww',
      repo: 'FluxStats',
      style: 'editorial',
      theme: 'xml-studio',
    },
  },
] as const;

const exampleHref = (params: Readonly<Record<string, string>>) =>
  `/?${new URLSearchParams(Object.entries(params))}#controls`;

const BADGE_STYLES = ['classic', 'outline', 'terminal', 'soft', 'minimal', 'editorial'] as const;

const Swatch = ({ name }: { name: ThemeName }) => {
  const t = themes[name];
  return (
    <span class="swatch" aria-hidden="true">
      <span style={`background:${t.background}`} />
      <span style={`background:${t.accent}`} />
      <span style={`background:${t.title}`} />
    </span>
  );
};

export const GeneratorPage = () => {
  const themeItems = THEME_GROUPS.flatMap((group) =>
    group.themes.map((name) => ({ name, group: group.label })),
  );
  const totalThemes = themeItems.length;

  return (
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width,initial-scale=1" />
        <title>FluxStats</title>
        <meta name="description" content="SVG cards and custom badges for your profile README." />
        <link rel="icon" type="image/svg+xml" href="/assets/logo.svg" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
        />
        <link rel="stylesheet" href="/assets/generator.css?v=studio-examples" />
        <script
          type="application/json"
          id="config"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(config) }}
        />
        <script type="module" src="/assets/generator.js?v=badge-snippets" />
      </head>
      <body>
        <a class="skip-link" href="#main-stage">
          Skip to preview
        </a>

        <header class="topbar">
          <span class="brand-wrap">
            <img class="brand-logo" src="/assets/logo.svg" alt="" width="24" height="24" />
            <h1 class="brand">FluxStats</h1>
          </span>
          <span class="topbar-sub">README SVG Studio</span>
          <div class="topbar-actions">
            <span class="topbar-meta" id="active-summary">
              {`Stats · ${DEFAULT_THEME}`}
            </span>
            <button
              type="button"
              id="theme-drawer-open"
              class="theme-trigger"
              aria-expanded="false"
              aria-controls="theme-drawer"
            >
              <span id="theme-trigger-swatch" class="swatch" aria-hidden="true">
                {themeSwatches[DEFAULT_THEME].map((color) => (
                  <span style={`background:${color}`} />
                ))}
              </span>
              <span class="theme-trigger-label">Theme</span>
              <span id="theme-trigger-name" class="theme-trigger-name">
                {DEFAULT_THEME}
              </span>
              <span class="theme-trigger-count">{totalThemes}</span>
            </button>
          </div>
        </header>

        <section class="studio-examples" aria-labelledby="studio-examples-title">
          <div class="studio-examples-heading">
            <h2 id="studio-examples-title">Try an example</h2>
          </div>
          <div class="studio-example-links">
            {STUDIO_EXAMPLES.map(({ title, description, params }) => (
              <a class="studio-example" href={exampleHref(params)}>
                <span class="studio-example-title">{title}</span>
                <span class="studio-example-description">{description}</span>
                <span class="studio-example-arrow" aria-hidden="true">
                  ↗
                </span>
              </a>
            ))}
          </div>
        </section>

        <div class="app-shell">
          <aside class="rail" aria-label="Generator controls">
            <form id="controls" autocomplete="off">
              <fieldset class="field studio-tabs">
                <legend>Studio</legend>
                <div class="segmented" role="group" aria-label="Generator mode">
                  <label>
                    <input type="radio" name="mode" value="cards" checked />
                    <span>Flux Cards</span>
                  </label>
                  <label>
                    <input type="radio" name="mode" value="badges" />
                    <span>Flux Badges</span>
                  </label>
                </div>
              </fieldset>

              <div class="field" data-mode="cards">
                <label for="username">GitHub username</label>
                <div class="input-prefix">
                  <span aria-hidden="true">@</span>
                  <input
                    id="username"
                    name="username"
                    value="octocat"
                    spellcheck={false}
                    required
                  />
                </div>
              </div>

              <fieldset class="field" data-mode="cards">
                <legend>Card</legend>
                <div class="segmented">
                  {GENERATOR_CARDS.map((card, i) => (
                    <label>
                      <input type="radio" name="card" value={card.id} checked={i === 0} />
                      <span>{card.label}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <fieldset class="field badge-controls" data-mode="badges" hidden>
                <legend>Badge content</legend>
                <div class="badge-source">
                  <span class="field-label">Data source</span>
                  <div class="segmented" role="group" aria-label="Badge data source">
                    <label>
                      <input type="radio" name="source" value="static" checked />
                      <span>Static</span>
                    </label>
                    <label>
                      <input type="radio" name="source" value="github" />
                      <span>GitHub repo</span>
                    </label>
                    <label>
                      <input type="radio" name="source" value="preset" />
                      <span>Preset</span>
                    </label>
                  </div>
                </div>
                <div class="options-grid badge-preset" data-badge-source="preset" hidden>
                  <label class="wide">
                    Preset
                    <select name="preset">
                      {BADGE_PRESET_CATEGORIES.map((preset) => (
                        <option value={preset.id}>{preset.label}</option>
                      ))}
                    </select>
                  </label>
                  <label class="wide">
                    Badge
                    <select name="preset_item">
                      {BADGE_PRESET_CATEGORIES.map((group) => (
                        <optgroup label={group.label}>
                          {group.items.map((item) => (
                            <option value={item.id} data-preset-category={group.id}>
                              {item.label}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </label>
                  <p class="hint wide">
                    {`${BADGE_PRESET_CATEGORIES.length} categories, ${TOTAL_PRESETS} presets. Label and SVG are preset; customize Value below.`}
                  </p>
                </div>
                <div class="options-grid badge-repository" data-badge-source="github" hidden>
                  <label class="wide">
                    Metric
                    <select name="metric">
                      {GITHUB_BADGE_METRICS.map((metric) => (
                        <option value={metric}>{metric}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Owner
                    <input name="owner" value="zSnowww" autocomplete="off" spellcheck={false} />
                  </label>
                  <label>
                    Repository
                    <input name="repo" value="FluxStats" autocomplete="off" spellcheck={false} />
                  </label>
                  <label class="wide" data-github-metric="ci" hidden>
                    Workflow file
                    <input name="workflow" value="ci.yml" placeholder="ci.yml" spellcheck={false} />
                  </label>
                  <label class="wide" data-github-metric="commits" hidden>
                    Last days
                    <input type="number" name="days" min="1" max="90" value="30" />
                  </label>
                  <p class="hint wide">The main preview uses live public repository data.</p>
                </div>
                <div class="options-grid">
                  <label data-badge-label-control>
                    Label
                    <input name="label" value="BUILD" maxlength={30} />
                    <span class="hint" data-github-label-hint hidden>
                      Optional. Leave blank to use the metric name.
                    </span>
                  </label>
                  <label data-static-badge-value>
                    Value
                    <input name="value" value="Passing" maxlength={40} />
                  </label>
                  <label>
                    Style
                    <select name="style">
                      {BADGE_STYLES.map((style) => (
                        <option value={style} selected={style === 'outline'}>
                          {style}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label data-badge-icon-control>
                    Icon
                    <select name="icon">
                      <option value="">None</option>
                      {ICON_NAMES.map((name) => (
                        <option value={name} selected={name === 'dot'}>
                          {name}
                        </option>
                      ))}
                    </select>
                    <span class="hint">Editorial uses its accent slash instead.</span>
                  </label>
                  <label class="check wide">
                    <input type="checkbox" name="link_badge" /> Make badge clickable
                  </label>
                  <label class="wide" data-badge-link-control hidden>
                    Destination URL
                    <input name="link" type="url" placeholder="https://..." />
                  </label>
                  <label>
                    Border radius
                    <input type="number" name="radius" min="0" max="32" value="6" />
                  </label>
                  <label>
                    Height
                    <input type="number" name="height" min="20" max="64" value="30" />
                  </label>
                </div>
                <details class="badge-advanced">
                  <summary>Advanced appearance</summary>
                  <div class="options-grid">
                    <label>
                      Padding
                      <input type="number" name="padding" min="4" max="32" value="11" />
                    </label>
                    <label>
                      Font size
                      <input type="number" name="font_size" min="9" max="24" value="12" />
                    </label>
                    <label>
                      Font weight
                      <select name="font_weight">
                        {[400, 500, 600, 700].map((weight) => (
                          <option value={String(weight)} selected={weight === 600}>
                            {weight}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label class="check">
                      <input type="checkbox" name="separator" checked /> Separator
                    </label>
                    <label class="check">
                      <input type="checkbox" name="uppercase" checked /> Uppercase label
                    </label>
                    <label class="check">
                      <input type="checkbox" name="transparent" /> Transparent background
                    </label>
                    <label>
                      Icon color
                      <input
                        name="icon_color"
                        placeholder="#00e599"
                        pattern="^#?[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$"
                      />
                    </label>
                    <label>
                      Label color
                      <input
                        name="label_color"
                        placeholder="#94a3b8"
                        pattern="^#?[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$"
                      />
                    </label>
                    <label>
                      Value color
                      <input
                        name="value_color"
                        placeholder="#f8fafc"
                        pattern="^#?[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$"
                      />
                    </label>
                  </div>
                </details>
              </fieldset>

              <div class="field">
                <label for="theme">Theme</label>
                <select id="theme" name="theme">
                  {THEME_GROUPS.map((group) => (
                    <optgroup label={group.label}>
                      {group.themes.map((name) => (
                        <option value={name} selected={name === DEFAULT_THEME}>
                          {name}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                <p class="hint">Or pick one from the theme library.</p>
                <button
                  type="button"
                  class="btn-secondary rail-theme-btn"
                  data-open-theme-drawer
                  aria-expanded="false"
                  aria-controls="theme-drawer"
                >
                  {`Browse ${totalThemes} themes`}
                </button>
              </div>

              {/* Cada opción aparece una vez; el cliente muestra las que usa la card elegida. */}
              <fieldset class="field" id="options" data-mode="cards">
                <legend>Options</legend>
                <div class="options-grid">
                  <label data-option="layout">
                    Layout
                    <select name="layout">
                      <option value="bars">Bars</option>
                      <option value="compact">Compact</option>
                    </select>
                  </label>
                  <label data-option="palette">
                    Language colors
                    <select name="palette">
                      <option value="theme">Accent</option>
                      <option value="github">GitHub</option>
                    </select>
                  </label>
                  <label data-option="langs_count">
                    Languages
                    <input type="number" name="langs_count" value="6" min="1" max="10" />
                  </label>
                  <label data-option="repos_count">
                    Repositories
                    <input type="number" name="repos_count" value="5" min="1" max="10" />
                  </label>
                  <label data-option="hide" class="wide">
                    Hide languages
                    <input name="hide" placeholder="html, css" />
                  </label>
                  <label data-option="exclude" class="wide">
                    Exclude repositories
                    <input name="exclude" placeholder="dotfiles, old-site" />
                  </label>
                  <label data-option="show_icons" class="check wide">
                    <input type="checkbox" name="show_icons" checked /> Show icons
                  </label>
                  <label data-option="hide_stats" class="check wide">
                    <input type="checkbox" name="hide_stats" /> Chart only (hide streak stats)
                  </label>
                  <label data-option="hide_archived" class="check wide">
                    <input type="checkbox" name="hide_archived" /> Hide archived repositories
                  </label>
                </div>
              </fieldset>

              <fieldset class="field" data-mode="cards">
                <legend>Appearance</legend>
                <label class="check">
                  <input type="checkbox" name="hide_border" /> Hide border
                </label>
                <label class="check">
                  <input type="checkbox" name="animate" checked /> Animations
                </label>
              </fieldset>
            </form>
          </aside>

          <main id="main-stage" class="workspace">
            <section class="stage-section" aria-label="Preview and embed code">
              <div class="stage-bar">
                <span class="stage-label">Live preview</span>
                <code class="stage-endpoint" id="stage-endpoint">
                  /api/github/stats?username=octocat
                </code>
              </div>

              <div class="preview" id="preview" aria-live="polite">
                <img id="preview-img" alt="Card preview" fetchpriority="high" />
                <p class="status" id="status" role="status" />
              </div>

              <div class="embed-actions">
                <button
                  type="button"
                  class="copy copy-primary"
                  data-copy="markdown"
                  id="copy-markdown"
                  disabled
                >
                  Copy Markdown
                </button>
                <button type="button" class="copy" data-copy="html" id="copy-html" disabled>
                  Copy HTML
                </button>
              </div>

              <div class="embed-grid">
                <div class="snippet">
                  <div class="snippet-head">
                    <span>Markdown</span>
                  </div>
                  <pre>
                    <code id="markdown" />
                  </pre>
                </div>
                <div class="snippet">
                  <div class="snippet-head">
                    <span>HTML</span>
                  </div>
                  <pre>
                    <code id="html" />
                  </pre>
                </div>
              </div>
            </section>

            <section
              class="gallery-section"
              id="card-gallery"
              data-mode="cards"
              aria-labelledby="card-gallery-title"
            >
              <div class="gallery-head">
                <h2 id="card-gallery-title">Card templates</h2>
                <span class="gallery-count">{`${GENERATOR_CARDS.length} cards`}</span>
              </div>

              <div class="gallery-frame">
                <div id="card-grid" class="card-grid">
                  {GENERATOR_CARDS.map((card, i) => (
                    <button
                      type="button"
                      class="card-tile"
                      data-card-pick={card.id}
                      aria-pressed={i === 0 ? 'true' : 'false'}
                    >
                      <span class="tile-stage">
                        <img loading="lazy" width="240" height="135" alt={card.alt} />
                      </span>
                      <span class="tile-meta">
                        <span class="tile-name">{card.label}</span>
                        <span class="tile-group">{card.id}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </section>

            <section
              class="gallery-section"
              id="badge-style-gallery"
              data-mode="badges"
              aria-labelledby="badge-style-title"
              hidden
            >
              <h2 id="badge-style-title">Badge styles</h2>
              <p class="hint">
                Compare each composition with your current text and theme. Repository samples use an
                illustrative value.
              </p>
              <div class="badge-style-gallery">
                {BADGE_STYLES.map((style) => (
                  <button
                    type="button"
                    class="badge-style-tile"
                    data-badge-style={style}
                    aria-pressed="false"
                  >
                    <span class="badge-style-preview">
                      <img loading="lazy" alt={`${style} badge preview`} />
                    </span>
                    <span class="badge-style-name">{style}</span>
                  </button>
                ))}
              </div>
            </section>

            <section
              class="gallery-section"
              id="preset-gallery"
              data-mode="badges"
              aria-labelledby="preset-gallery-title"
              hidden
            >
              <div class="gallery-head">
                <div class="gallery-title-group">
                  <h2 id="preset-gallery-title">Badges &amp; Presets</h2>
                  <span class="gallery-count" id="preset-count" role="status">
                    {`${TOTAL_PRESETS} presets`}
                  </span>
                </div>
                <button type="button" id="copy-preset-strip" class="btn-secondary" hidden>
                  Copy category strip
                </button>
              </div>

              <div class="gallery-toolbar">
                <div class="theme-filters" role="group" aria-label="Filter presets by category">
                  <button
                    type="button"
                    class="filter-btn"
                    data-preset-filter="all"
                    aria-pressed="true"
                  >
                    All <span class="filter-count">{TOTAL_PRESETS}</span>
                  </button>
                  {BADGE_PRESET_CATEGORIES.map((cat) => (
                    <button
                      type="button"
                      class="filter-btn"
                      data-preset-filter={cat.id}
                      aria-pressed="false"
                    >
                      {cat.label} <span class="filter-count">{cat.items.length}</span>
                    </button>
                  ))}
                </div>

                <label class="theme-search-wrap">
                  <input
                    id="preset-search"
                    type="search"
                    placeholder="Filter presets..."
                    aria-label="Filter presets by name or category"
                  />
                </label>
              </div>

              <div class="gallery-frame">
                <div id="preset-grid" class="preset-grid">
                  {BADGE_PRESET_CATEGORIES.flatMap((cat) =>
                    cat.items.map((item) => (
                      <article
                        class="preset-card"
                        data-preset-card={item.id}
                        data-preset-category={cat.id}
                        data-preset-search={`${item.label} ${item.id} ${item.value} ${cat.label} ${cat.id}`.toLowerCase()}
                        data-active="false"
                      >
                        <button
                          type="button"
                          class="preset-select"
                          data-select-preset-cat={cat.id}
                          data-select-preset-item={item.id}
                          aria-pressed="false"
                        >
                          <span class="preset-stage">
                            <img loading="lazy" alt={`${item.label} ${item.value} badge`} />
                          </span>
                        </button>
                        <div class="preset-foot">
                          <div class="preset-info">
                            <span class="tile-name">{item.label}</span>
                            <span class="tile-group">{cat.label}</span>
                          </div>
                          <button
                            type="button"
                            class="preset-copy"
                            data-copy-preset-cat={cat.id}
                            data-copy-preset-item={item.id}
                            title={`Copy ${item.label} Markdown`}
                          >
                            Copy MD
                          </button>
                        </div>
                      </article>
                    )),
                  )}
                </div>

                <div id="preset-search-empty" class="empty-state" hidden>
                  <p>No presets match that filter.</p>
                  <button type="button" id="preset-reset-filter" class="btn-secondary">
                    Show all presets
                  </button>
                </div>
              </div>
            </section>
          </main>
        </div>

        <div id="theme-drawer-backdrop" class="drawer-backdrop" hidden />
        <aside
          id="theme-drawer"
          class="theme-drawer"
          role="dialog"
          aria-modal="true"
          aria-labelledby="gallery-title"
          tabindex={-1}
          hidden
        >
          <div class="drawer-header">
            <div class="drawer-title-row">
              <h2 id="gallery-title">Theme Library</h2>
              <span class="gallery-count" id="theme-count" role="status">
                {`${totalThemes} themes`}
              </span>
            </div>
            <button type="button" id="theme-drawer-close" class="btn-secondary drawer-close">
              Close
            </button>
          </div>

          <section class="drawer-gallery" id="theme-gallery" aria-label="Theme catalog">
            <div class="drawer-toolbar">
              <div class="theme-filters" role="group" aria-label="Filter themes by collection">
                <button
                  type="button"
                  class="filter-btn"
                  data-theme-filter="all"
                  aria-pressed="true"
                >
                  All <span class="filter-count">{totalThemes}</span>
                </button>
                {THEME_GROUPS.map((group) => (
                  <button
                    type="button"
                    class="filter-btn"
                    data-theme-filter={group.label.toLowerCase()}
                    aria-pressed="false"
                  >
                    {group.label} <span class="filter-count">{group.themes.length}</span>
                  </button>
                ))}
              </div>

              <label class="theme-search-wrap">
                <input
                  id="theme-search"
                  type="search"
                  placeholder="Filter themes..."
                  aria-label="Filter themes by name or collection"
                />
              </label>
            </div>

            <div class="drawer-body">
              <div class="gallery-frame">
                <div id="theme-grid" class="gallery">
                  {themeItems.map(({ name, group }) => (
                    <button
                      type="button"
                      class="tile"
                      data-theme={name}
                      data-theme-group={group.toLowerCase()}
                      data-theme-search={`${name} ${group}`.toLowerCase()}
                      aria-pressed="false"
                    >
                      <span class="tile-stage">
                        <img loading="lazy" width="240" height="135" alt={`${name} theme`} />
                      </span>
                      <span class="tile-meta">
                        <span class="tile-name">{name}</span>
                        <span class="tile-right">
                          <span class="tile-group">{group}</span>
                          <Swatch name={name} />
                        </span>
                      </span>
                    </button>
                  ))}
                </div>

                <div id="theme-search-empty" class="empty-state" hidden>
                  <p>No themes match that filter.</p>
                  <button type="button" id="theme-reset-filter" class="btn-secondary">
                    Show all themes
                  </button>
                </div>
              </div>
            </div>
          </section>
        </aside>
      </body>
    </html>
  );
};

export const renderGeneratorPage = (): string => `<!doctype html>${(<GeneratorPage />).toString()}`;
