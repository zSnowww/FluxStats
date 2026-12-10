import { DEFAULT_THEME, THEME_GROUPS, themes, type ThemeName } from '@/themes';
import { ICON_NAMES } from '@/cards/icons';

const GITHUB_BADGE_METRICS = ['stars', 'forks', 'release', 'license', 'issues', 'ci', 'commits'] as const;
const BADGE_PRESETS = [
  { id: 'social', label: 'Social', items: [['telegram', 'Telegram'], ['github', 'GitHub'], ['email', 'Email']] },
  { id: 'stack', label: 'Stack', items: [['react', 'React'], ['vite', 'Vite'], ['tailwind', 'Tailwind']] },
  { id: 'project', label: 'Project', items: [['license', 'License'], ['stars', 'Stars'], ['release', 'Release']] },
  { id: 'status', label: 'Status', items: [['build', 'Build'], ['coverage', 'Coverage'], ['uptime', 'Uptime']] },
] as const;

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

const config = {
  cards: GENERATOR_CARDS,
  badge: {
    path: '/api/badges/static',
    github: { path: '/api/badges/github', metrics: GITHUB_BADGE_METRICS },
    presets: { path: '/api/badges/preset', names: BADGE_PRESETS.map(({ id }) => id), items: BADGE_PRESETS.flatMap((group) => group.items.map(([id, label]) => ({ id, label, category: group.id }))) },
    alt: 'Custom badge',
    params: ['label', 'value', 'style', 'icon', 'radius', 'height', 'padding', 'font_size', 'font_weight', 'separator', 'uppercase', 'transparent', 'icon_color', 'label_color', 'value_color'],
    defaults: { label: 'BUILD', value: 'Passing', style: 'outline', icon: 'dot', radius: '6', height: '30', padding: '11', font_size: '12', font_weight: '600', separator: 'true', uppercase: 'true', transparent: 'false' },
  },
  /** Parámetros que aplican a todas las cards. */
  common: ['theme', 'hide_border', 'animate'],
  defaults: GENERATOR_DEFAULTS,
  themes: THEME_GROUPS.flatMap((g) => g.themes),
};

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

export const GeneratorPage = () => (
  <html lang="en">
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width,initial-scale=1" />
      <title>FluxStats</title>
      <meta
        name="description"
        content="SVG cards and custom badges for your profile README."
      />
      <link rel="stylesheet" href="/assets/generator.css?v=badge-studio" />
      <script
        type="application/json"
        id="config"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(config) }}
      />
      <script type="module" src="/assets/generator.js?v=badge-studio" />
    </head>
    <body>
      <header class="top">
        <div class="wrap">
          <h1 class="brand">FluxStats</h1>
          <p class="tagline">Your README. Your visual identity.</p>
        </div>
      </header>

      <main class="wrap layout">
        <form id="controls" class="panel" autocomplete="off">
          <fieldset class="field studio-tabs">
            <legend>Studio</legend>
            <div class="segmented" role="group" aria-label="Generator mode">
              <label><input type="radio" name="mode" value="cards" checked /><span>Flux Cards</span></label>
              <label><input type="radio" name="mode" value="badges" /><span>Flux Badges</span></label>
            </div>
          </fieldset>

          <div class="field" data-mode="cards">
            <label for="username">GitHub username</label>
            <div class="input-prefix">
              <span aria-hidden="true">@</span>
              <input id="username" name="username" value="octocat" spellcheck={false} required />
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
                <label><input type="radio" name="source" value="static" checked /><span>Static</span></label>
                <label><input type="radio" name="source" value="github" /><span>GitHub repo</span></label>
                <label><input type="radio" name="source" value="preset" /><span>Preset</span></label>
              </div>
            </div>
            <div class="options-grid badge-preset" data-badge-source="preset" hidden>
              <label class="wide">Preset
                <select name="preset">
                  {BADGE_PRESETS.map((preset) => <option value={preset.id}>{preset.label}</option>)}
                </select>
              </label>
              <label class="wide">Badge
                <select name="preset_item">
                  {BADGE_PRESETS.map((group) => <optgroup label={group.label}>{group.items.map(([id, label]) => <option value={id} data-preset-category={group.id}>{label}</option>)}</optgroup>)}
                </select>
              </label>
              <p class="hint wide">Choose one individual badge. The category endpoint remains available for strips.</p>
            </div>
            <div class="options-grid badge-repository" data-badge-source="github" hidden>
              <label class="wide">Metric
                <select name="metric">
                  {GITHUB_BADGE_METRICS.map((metric) => <option value={metric}>{metric}</option>)}
                </select>
              </label>
              <label>Owner<input name="owner" value="zSnowww" autocomplete="off" spellcheck={false} /></label>
              <label>Repository<input name="repo" value="FluxStats" autocomplete="off" spellcheck={false} /></label>
              <label class="wide" data-github-metric="ci" hidden>Workflow file<input name="workflow" value="ci.yml" placeholder="ci.yml" spellcheck={false} /></label>
              <label class="wide" data-github-metric="commits" hidden>Last days<input type="number" name="days" min="1" max="90" value="30" /></label>
              <p class="hint wide">The main preview uses live public repository data.</p>
            </div>
            <div class="options-grid">
              <label data-badge-label-control>Label<input name="label" value="BUILD" maxlength={30} /><span class="hint" data-github-label-hint hidden>Optional. Leave blank to use the metric name.</span></label>
              <label data-static-badge-value>Value<input name="value" value="Passing" maxlength={40} /></label>
              <label>Style
                <select name="style">
                  {['classic', 'outline', 'terminal', 'soft', 'minimal', 'editorial'].map((style) => (
                    <option value={style} selected={style === 'outline'}>{style}</option>
                  ))}
                </select>
              </label>
              <label data-badge-icon-control>Icon
                <select name="icon">
                  <option value="">None</option>
                  {ICON_NAMES.map((name) => <option value={name} selected={name === 'dot'}>{name}</option>)}
                </select>
                <span class="hint">Editorial uses its accent slash instead.</span>
              </label>
              <label class="check wide"><input type="checkbox" name="link_badge" /> Make badge clickable</label>
              <label class="wide" data-badge-link-control hidden>Destination URL<input name="link" type="url" placeholder="https://…" /></label>
              <label>Border radius<input type="number" name="radius" min="0" max="32" value="6" /></label>
              <label>Height<input type="number" name="height" min="20" max="64" value="30" /></label>
            </div>
            <details class="badge-advanced">
              <summary>Advanced appearance</summary>
              <div class="options-grid">
                <label>Padding<input type="number" name="padding" min="4" max="32" value="11" /></label>
                <label>Font size<input type="number" name="font_size" min="9" max="24" value="12" /></label>
                <label>Font weight
                  <select name="font_weight">
                    {[400, 500, 600, 700].map((weight) => <option value={String(weight)} selected={weight === 600}>{weight}</option>)}
                  </select>
                </label>
                <label class="check"><input type="checkbox" name="separator" checked /> Separator</label>
                <label class="check"><input type="checkbox" name="uppercase" checked /> Uppercase label</label>
                <label class="check"><input type="checkbox" name="transparent" /> Transparent background</label>
                <label>Icon color<input name="icon_color" placeholder="#00e599" pattern="^#?[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$" /></label>
                <label>Label color<input name="label_color" placeholder="#94a3b8" pattern="^#?[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$" /></label>
                <label>Value color<input name="value_color" placeholder="#f8fafc" pattern="^#?[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$" /></label>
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
            <p class="hint">Or pick one from the gallery below.</p>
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

        <section class="panel output" aria-label="Preview and embed code">
          <div class="preview" id="preview" aria-live="polite">
            <img id="preview-img" alt="Card preview" />
            <p class="status" id="status" />
          </div>

          <div class="snippet">
            <div class="snippet-head">
              <span>Markdown</span>
              <button type="button" class="copy" data-copy="markdown">
                Copy
              </button>
            </div>
            <pre>
              <code id="markdown" />
            </pre>
          </div>
          <div class="snippet">
            <div class="snippet-head">
              <span>HTML</span>
              <button type="button" class="copy" data-copy="html">
                Copy
              </button>
            </div>
            <pre>
              <code id="html" />
            </pre>
          </div>
        </section>
      </main>

      <section class="wrap gallery-wrap badge-style-wrap" id="badge-style-gallery" data-mode="badges" aria-labelledby="badge-style-title" hidden>
        <h2 id="badge-style-title">Badge styles</h2>
        <p class="hint">Compare each composition with your current text and theme. Repository samples use an illustrative value.</p>
        <div class="badge-style-gallery">
          {['classic', 'outline', 'terminal', 'soft', 'minimal', 'editorial'].map((style) => (
            <button type="button" class="badge-style-tile" data-badge-style={style} aria-pressed="false">
              <span class="badge-style-preview"><img loading="lazy" alt={`${style} badge preview`} /></span>
              <span class="badge-style-name">{style}</span>
            </button>
          ))}
        </div>
      </section>

      <section class="wrap gallery-wrap" id="theme-gallery" aria-labelledby="gallery-title">
        <h2 id="gallery-title">All themes</h2>
        {THEME_GROUPS.map((group) => (
          <div class="group">
            <h3>{group.label}</h3>
            <div class="gallery">
              {group.themes.map((name) => (
                <button type="button" class="tile" data-theme={name} aria-pressed="false">
                  <img loading="lazy" alt={`${name} theme`} />
                  <span class="tile-name">
                    <Swatch name={name} />
                    {name}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </section>
    </body>
  </html>
);

export const renderGeneratorPage = (): string => `<!doctype html>${(<GeneratorPage />).toString()}`;
