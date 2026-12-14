// Generador: arma la URL de la card a partir del formulario, actualiza la
// vista previa, los snippets y la galería, y guarda el estado en la URL.
const config = JSON.parse(document.getElementById('config').textContent);
const form = document.getElementById('controls');
const $ = (id) => document.getElementById(id);

const USERNAME = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/;
const REPOSITORY = /^[a-zA-Z0-9._-]{1,100}$/;
const WORKFLOW = /^[a-zA-Z0-9._-]{1,100}$/;
const METRIC_SAMPLE = {
  stars: '128',
  forks: '24',
  release: 'v1.0.0',
  license: 'MIT',
  issues: '3',
  ci: 'passing',
  commits: '42',
};
const METRIC_ICON = {
  stars: 'star',
  forks: 'fork',
  issues: 'issue',
  ci: 'check',
  commits: 'commit',
};
const PRESET_LINKS = config.badge?.presets?.links ?? {};
const PRESET_VALUES = Object.fromEntries(
  (config.badge?.presets?.items ?? []).map((item) => [item.id, item.value ?? '']),
);
const CHECKBOXES = [
  'show_icons',
  'hide_border',
  'animate',
  'hide_archived',
  'hide_stats',
  'separator',
  'uppercase',
  'transparent',
  'link_badge',
];
const TEXT_FIELDS = [
  'username',
  'theme',
  'layout',
  'palette',
  'langs_count',
  'hide',
  'repos_count',
  'exclude',
  'metric',
  'owner',
  'repo',
  'workflow',
  'days',
  'preset',
  'preset_item',
  'label',
  'value',
  'style',
  'icon',
  'radius',
  'height',
  'padding',
  'font_size',
  'font_weight',
  'icon_color',
  'label_color',
  'value_color',
  'link',
];

/** "html,  css," -> "html,css" */
const csv = (value) =>
  value
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean)
    .join(',');

const cardById = (id) => config.cards.find((c) => c.id === id) ?? config.cards[0];

function readState() {
  const s = {
    mode: form.elements.namedItem('mode').value,
    source: form.elements.namedItem('source').value,
    username: form.elements.username.value.trim().replace(/^@/, ''),
    card: form.elements.card.value,
    theme: form.elements.theme.value,
    layout: form.elements.layout.value,
    palette: form.elements.palette.value,
    langs_count: form.elements.langs_count.value,
    hide: csv(form.elements.hide.value),
    repos_count: form.elements.repos_count.value,
    exclude: csv(form.elements.exclude.value),
    metric: form.elements.metric.value,
    owner: form.elements.owner.value.trim(),
    repo: form.elements.repo.value.trim(),
    workflow: form.elements.workflow.value.trim(),
    days: form.elements.days.value.trim(),
    preset: form.elements.preset.value,
    preset_item: form.elements.preset_item.value,
    link: form.elements.link.value.trim(),
  };
  for (const name of config.badge.params) {
    if (CHECKBOXES.includes(name)) continue;
    s[name] = form.elements.namedItem(name).value.trim();
  }
  if (s.style === 'editorial') s.icon = '';
  for (const name of CHECKBOXES) s[name] = form.elements[name].checked ? 'true' : 'false';
  return s;
}

function writeState(params) {
  for (const name of TEXT_FIELDS) {
    if (
      name === 'metric' &&
      params.has(name) &&
      !config.badge.github.metrics.includes(params.get(name))
    )
      continue;
    if (params.has(name)) form.elements.namedItem(name).value = params.get(name);
  }
  for (const name of CHECKBOXES) {
    if (params.has(name)) form.elements[name].checked = params.get(name) === 'true';
  }
  if (params.has('link') && params.get('link') && !params.has('link_badge')) {
    form.elements.link_badge.checked = true;
  }
  if (params.has('card')) {
    const radio = form.querySelector(
      `input[name="card"][value="${CSS.escape(params.get('card'))}"]`,
    );
    if (radio) radio.checked = true;
  }
  if (params.get('mode') === 'badges') {
    form.querySelector('input[name="mode"][value="badges"]').checked = true;
    if (params.get('source') === 'github' || (params.has('owner') && params.has('repo'))) {
      form.querySelector('input[name="source"][value="github"]').checked = true;
      if (!params.has('label')) form.elements.label.value = '';
      if (!params.has('icon')) form.elements.icon.value = '';
    } else if (params.get('source') === 'preset' || params.has('preset')) {
      form.querySelector('input[name="source"][value="preset"]').checked = true;
      if (params.has('item')) form.elements.preset_item.value = params.get('item');
      if (!params.has('value')) {
        form.elements.value.value = PRESET_VALUES[form.elements.preset_item.value] ?? '';
      }
    }
    if (!params.has('theme')) form.elements.theme.value = 'xml-studio';
  }
}

/** Solo los parámetros que aplican a la card y difieren del valor por defecto. */
function cardParams(s, overrides = {}) {
  const state = { ...s, ...overrides };
  if (state.mode === 'badges') {
    const github = state.source === 'github';
    const preset = state.source === 'preset';
    const params = github
      ? new URLSearchParams({ owner: state.owner, repo: state.repo })
      : preset
        ? new URLSearchParams()
        : new URLSearchParams({ label: state.label });
    if (preset) {
      params.set('preset', state.preset);
      params.set('item', state.preset_item);
      if (state.value !== (PRESET_VALUES[state.preset_item] ?? '')) {
        params.set('value', state.value);
      }
    }
    if (github && state.label) params.set('label', state.label);
    if (github && state.metric === 'ci') params.set('workflow', state.workflow);
    if (github && state.metric === 'commits' && state.days !== '30') params.set('days', state.days);
    for (const key of config.badge.params) {
      if (
        key === 'label' ||
        (github && key === 'value') ||
        (preset && ['label', 'value', 'icon'].includes(key)) ||
        !state[key]
      )
        continue;
      if (['value', 'style', 'icon'].includes(key) || state[key] !== config.badge.defaults[key]) {
        params.set(key, state[key]);
      }
    }
    if (state.link_badge === 'true' && state.link) params.set('link', state.link);
    if (state.theme !== config.defaults.theme) params.set('theme', state.theme);
    return params;
  }
  const card = cardById(state.card);
  const params = new URLSearchParams({ username: state.username, ...card.fixed });
  for (const key of [...card.options, ...config.common]) {
    if (state[key] !== config.defaults[key]) params.set(key, state[key]);
  }
  return params;
}

const cardPath = (s, overrides) =>
  `${
    s.mode === 'badges'
      ? s.source === 'github'
        ? `${config.badge.github.path}/${s.metric}`
        : s.source === 'preset'
          ? `${config.badge.presets.path}/${s.preset}/${s.preset_item}`
          : config.badge.path
      : cardById(s.card).path
  }?${cardParams(s, overrides)}`;

const cardUrl = (s, overrides) => `${location.origin}${cardPath(s, overrides)}`;

const badgeGalleryState = (s) =>
  s.source === 'github'
    ? {
        ...s,
        source: 'static',
        label: s.label || s.metric,
        value: METRIC_SAMPLE[s.metric],
        icon: s.icon || METRIC_ICON[s.metric] || '',
      }
    : s;

const markdownAlt = (value) => value.replace(/[\r\n]+/g, ' ').replace(/([\\\[\]])/g, '\\$1');
const htmlAttr = (value) =>
  value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

function setStatus(text) {
  $('status').textContent = text;
  $('preview').classList.toggle('has-status', Boolean(text));
}

const themeDrawer = $('theme-drawer');
const themeDrawerBackdrop = $('theme-drawer-backdrop');
const themeDrawerClose = $('theme-drawer-close');
const themeDrawerTriggers = [
  ...new Set(document.querySelectorAll('#theme-drawer-open, [data-open-theme-drawer]')),
];
let lastDrawerTrigger = null;
let previousBodyOverflow = '';

const isThemeDrawerOpen = () => Boolean(themeDrawer && !themeDrawer.hidden);

function setDrawerTriggersExpanded(expanded) {
  for (const trigger of themeDrawerTriggers) {
    trigger.setAttribute('aria-expanded', String(expanded));
  }
}

function updateThemeTrigger(theme) {
  const triggerName = $('theme-trigger-name');
  if (triggerName) triggerName.textContent = theme;
  const triggerSwatch = $('theme-trigger-swatch');
  const colors = config.themeSwatches?.[theme];
  if (triggerSwatch && Array.isArray(colors)) {
    const dots = triggerSwatch.querySelectorAll('span');
    colors.forEach((color, index) => {
      if (dots[index]) dots[index].style.background = color;
    });
  }
}

function openThemeDrawer(trigger) {
  if (!themeDrawer) return;
  const wasOpen = isThemeDrawerOpen();
  if (!wasOpen) {
    lastDrawerTrigger =
      trigger instanceof HTMLElement
        ? trigger
        : document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
    previousBodyOverflow = document.body.style.overflow;
  }
  themeDrawer.hidden = false;
  if (themeDrawerBackdrop) themeDrawerBackdrop.hidden = false;
  setDrawerTriggersExpanded(true);
  document.body.style.overflow = 'hidden';
  updateGallery(readState());
  const focusTarget = $('theme-search') ?? themeDrawerClose ?? themeDrawer;
  focusTarget.focus();
}

function closeThemeDrawer() {
  if (!themeDrawer || !isThemeDrawerOpen()) return;
  themeDrawer.hidden = true;
  if (themeDrawerBackdrop) themeDrawerBackdrop.hidden = true;
  setDrawerTriggersExpanded(false);
  document.body.style.overflow = previousBodyOverflow;
  const restoreTarget =
    lastDrawerTrigger && lastDrawerTrigger.isConnected ? lastDrawerTrigger : $('theme-drawer-open');
  lastDrawerTrigger = null;
  if (restoreTarget && typeof restoreTarget.focus === 'function') restoreTarget.focus();
}

let galleryKey = '';
function updateGallery(s) {
  for (const tile of document.querySelectorAll('.tile')) {
    tile.setAttribute('aria-pressed', String(tile.dataset.theme === s.theme));
  }
  if (!isThemeDrawerOpen()) return;
  // Reload drawer previews only when open and when non-theme state changes.
  const baseSample =
    s.mode === 'badges'
      ? badgeGalleryState(s.source === 'static' && !s.label ? { ...s, label: 'BUILD' } : s)
      : USERNAME.test(s.username)
        ? s
        : { ...s, username: 'octocat' };
  const key = cardUrl({ ...baseSample, theme: '' });
  if (key !== galleryKey) {
    galleryKey = key;
    for (const tile of document.querySelectorAll('.tile')) {
      const img = tile.querySelector('img');
      if (img) img.src = cardUrl(baseSample, { theme: tile.dataset.theme, animate: 'false' });
    }
  }
}

function updateCardGallery(s) {
  if (s.mode !== 'cards') return;
  const safeUsername = USERNAME.test(s.username) ? s.username : 'octocat';
  for (const tile of document.querySelectorAll('[data-card-pick]')) {
    const cardId = tile.dataset.cardPick;
    tile.setAttribute('aria-pressed', String(cardId === s.card));
    const img = tile.querySelector('img');
    if (!img) continue;
    const url = cardUrl({
      ...s,
      mode: 'cards',
      username: safeUsername,
      card: cardId,
      animate: 'false',
    });
    if (img.getAttribute('src') !== url) img.src = url;
  }
}

function updateStyleGallery(s) {
  if (s.mode !== 'badges') return;
  const sample = badgeGalleryState(s);
  for (const tile of document.querySelectorAll('[data-badge-style]')) {
    const style = tile.dataset.badgeStyle;
    const url = cardUrl(sample, { style, icon: style === 'editorial' ? '' : sample.icon });
    const img = tile.querySelector('img');
    if (img.getAttribute('src') !== url) img.src = url;
    tile.setAttribute('aria-pressed', String(style === s.style));
  }
}

function updatePresetGallery(s) {
  if (s.mode !== 'badges') return;
  const previewStyle = s.style || config.badge.defaults.style || 'outline';
  for (const card of document.querySelectorAll('.preset-card')) {
    const cat = card.dataset.presetCategory;
    const item = card.dataset.presetCard;
    if (!cat || !item) continue;
    const isActive = s.source === 'preset' && s.preset === cat && s.preset_item === item;
    card.dataset.active = String(isActive);
    const selectBtn = card.querySelector('.preset-select');
    if (selectBtn) selectBtn.setAttribute('aria-pressed', String(isActive));
    const img = selectBtn?.querySelector('img') ?? card.querySelector('img');
    if (!img) continue;
    if (!img.getAttribute('loading')) img.loading = 'lazy';
    const url = `${config.badge.presets.path}/${encodeURIComponent(cat)}/${encodeURIComponent(item)}?style=${encodeURIComponent(previewStyle)}&theme=${encodeURIComponent(s.theme)}`;
    if (img.getAttribute('src') !== url) img.src = url;
  }
}

function update() {
  const presetSelect = form.elements.preset;
  const itemSelect = form.elements.preset_item;
  const previousPresetItem = itemSelect.value;
  for (const option of itemSelect.options)
    option.hidden = option.dataset.presetCategory !== presetSelect.value;
  if (
    ![...itemSelect.options].some((option) => !option.hidden && option.value === itemSelect.value)
  ) {
    const first = [...itemSelect.options].find((option) => !option.hidden);
    if (first) itemSelect.value = first.value;
  }
  if (form.elements.source.value === 'preset' && itemSelect.value !== previousPresetItem) {
    if (PRESET_LINKS[itemSelect.value]) {
      form.elements.link.value = PRESET_LINKS[itemSelect.value];
    } else if (form.elements.link.value === PRESET_LINKS[previousPresetItem]) {
      form.elements.link.value = '';
    }
    form.elements.value.value = PRESET_VALUES[itemSelect.value] ?? '';
  }
  const s = readState();
  const badgeMode = s.mode === 'badges';
  const card = badgeMode ? config.badge : cardById(s.card);
  const githubBadge = badgeMode && s.source === 'github';
  const presetBadge = badgeMode && s.source === 'preset';
  $('preview').classList.toggle('badge-preview', badgeMode);
  $('theme-gallery')?.classList.toggle('badge-theme-gallery', badgeMode);

  form.querySelector('[data-badge-source="github"]').hidden = !githubBadge;
  form.querySelector('[data-badge-source="preset"]').hidden = !presetBadge;
  form.querySelector('[data-badge-label-control]').hidden = presetBadge;
  form.querySelector('[data-static-badge-value]').hidden = githubBadge;
  form.querySelector('[data-badge-link-control]').hidden = !badgeMode || s.link_badge !== 'true';
  form.querySelector('[data-github-label-hint]').hidden = !githubBadge;
  form.elements.label.placeholder = githubBadge ? s.metric : 'BUILD';
  form.elements.value.placeholder = presetBadge ? 'Optional value' : '';
  for (const el of form.querySelectorAll('[data-github-metric]')) {
    el.hidden = !githubBadge || el.dataset.githubMetric !== s.metric;
  }

  const iconControl = form.querySelector('[data-badge-icon-control]');
  iconControl.hidden = presetBadge;
  iconControl.querySelector('select').disabled = badgeMode && s.style === 'editorial';
  iconControl.classList.toggle('is-disabled', badgeMode && s.style === 'editorial');

  for (const el of document.querySelectorAll('[data-mode]')) {
    el.hidden = el.dataset.mode !== s.mode;
  }

  for (const el of form.querySelectorAll('[data-option]')) {
    el.hidden = badgeMode || !card.options.includes(el.dataset.option);
  }
  $('options').hidden = badgeMode || card.options.length === 0;

  const page = new URLSearchParams(cardParams(s));
  page.delete('type');
  if (badgeMode) {
    page.set('mode', 'badges');
    if (githubBadge) {
      page.set('source', 'github');
      page.set('metric', s.metric);
    }
  } else if (card.id !== config.cards[0].id) page.set('card', card.id);
  history.replaceState(null, '', `${location.pathname}?${page}${location.hash}`);

  const summaryEl = $('active-summary');
  if (summaryEl) {
    summaryEl.textContent = badgeMode
      ? `Badges · ${s.style} · ${s.theme}`
      : `${card.label} · ${s.theme}`;
  }
  updateThemeTrigger(s.theme);
  updateCardGallery(s);
  updatePresetGallery(s);

  const endpointEl = $('stage-endpoint');
  const copyMarkdown = $('copy-markdown');
  const copyHtml = $('copy-html');
  const invalidRepo =
    githubBadge &&
    (!USERNAME.test(s.owner) || !REPOSITORY.test(s.repo) || s.repo === '.' || s.repo === '..');
  const invalidMetricOption =
    githubBadge &&
    ((s.metric === 'ci' && !WORKFLOW.test(s.workflow)) ||
      (s.metric === 'commits' &&
        (!Number.isInteger(Number(s.days)) || Number(s.days) < 1 || Number(s.days) > 90)));
  if (
    (!badgeMode && !USERNAME.test(s.username)) ||
    (badgeMode && !githubBadge && !presetBadge && !s.label) ||
    invalidRepo ||
    invalidMetricOption
  ) {
    setStatus(
      invalidRepo
        ? 'Enter a valid GitHub owner and repository.'
        : invalidMetricOption
          ? s.metric === 'ci'
            ? 'Enter a workflow file, such as ci.yml.'
            : 'Choose between 1 and 90 days.'
          : badgeMode
            ? 'Enter a badge label.'
            : s.username
              ? 'That is not a valid GitHub username.'
              : 'Enter a GitHub username.',
    );
    $('preview-img').removeAttribute('src');
    copyMarkdown.disabled = true;
    copyHtml.disabled = true;
    $('markdown').textContent = '';
    $('html').textContent = '';
    if (endpointEl) endpointEl.textContent = '';
    updateGallery(s);
    return;
  }

  copyMarkdown.disabled = false;
  copyHtml.disabled = false;
  const path = cardPath(s);
  if (endpointEl) endpointEl.textContent = path;
  const url = `${location.origin}${path}`;
  const img = $('preview-img');
  if (img.getAttribute('src') !== url) {
    setStatus('Loading…');
    img.src = url;
  }
  const alt = markdownAlt(
    badgeMode ? (presetBadge ? s.preset_item || s.preset : s.label || s.metric) : card.alt,
  );
  const link = badgeMode && s.link_badge === 'true' && s.link ? s.link : '';
  $('markdown').textContent = link ? `[![${alt}](${url})](${link})` : `![${alt}](${url})`;
  $('html').textContent = link
    ? `<a href="${htmlAttr(link)}"><img src="${url}" alt="${alt}" /></a>`
    : `<img src="${url}" alt="${alt}" />`;
  updateGallery(s);
  updateStyleGallery(s);
}

$('preview-img').addEventListener('load', () => setStatus(''));
$('preview-img').addEventListener('error', () =>
  setStatus('Could not load the card. Try again in a moment.'),
);

let timer;
form.addEventListener('input', (e) => {
  clearTimeout(timer);
  // Escribir en un campo de texto espera un poco; selects y checkboxes son inmediatos.
  const typing = e.target.matches('input[type="text"], input:not([type]), input[type="number"]');
  timer = setTimeout(update, typing ? 450 : 0);
});
form.addEventListener('change', (e) => {
  if (
    e.target.name === 'mode' &&
    e.target.value === 'badges' &&
    form.elements.theme.value === config.defaults.theme
  ) {
    form.elements.theme.value = 'xml-studio';
  }
  if (e.target.name === 'source') {
    if (e.target.value === 'github') {
      if (form.elements.label.value === config.badge.defaults.label) form.elements.label.value = '';
      if (form.elements.icon.value === config.badge.defaults.icon) form.elements.icon.value = '';
    } else if (e.target.value === 'static') {
      if (!form.elements.label.value) form.elements.label.value = config.badge.defaults.label;
      if (!form.elements.icon.value) form.elements.icon.value = config.badge.defaults.icon;
      if (
        !form.elements.value.value ||
        Object.values(PRESET_VALUES).includes(form.elements.value.value)
      ) {
        form.elements.value.value = config.badge.defaults.value;
      }
    } else if (e.target.value === 'preset') {
      if (PRESET_LINKS[form.elements.preset_item.value] && !form.elements.link.value) {
        form.elements.link.value = PRESET_LINKS[form.elements.preset_item.value];
      }
      form.elements.value.value = PRESET_VALUES[form.elements.preset_item.value] ?? '';
    }
  }
  if (e.target.name === 'preset_item' && form.elements.source.value === 'preset') {
    if (PRESET_LINKS[e.target.value]) {
      form.elements.link.value = PRESET_LINKS[e.target.value];
    } else if (Object.values(PRESET_LINKS).includes(form.elements.link.value)) {
      form.elements.link.value = '';
    }
    form.elements.value.value = PRESET_VALUES[e.target.value] ?? '';
  }
  if (
    e.target.name === 'link_badge' &&
    e.target.checked &&
    form.elements.source.value === 'preset' &&
    !form.elements.link.value
  ) {
    form.elements.link.value = PRESET_LINKS[form.elements.preset_item.value] ?? '';
  }
  update();
});
form.addEventListener('submit', (e) => e.preventDefault());

for (const trigger of themeDrawerTriggers) {
  trigger.addEventListener('click', () => openThemeDrawer(trigger));
}
if (themeDrawerClose) themeDrawerClose.addEventListener('click', closeThemeDrawer);
if (themeDrawerBackdrop) themeDrawerBackdrop.addEventListener('click', closeThemeDrawer);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && isThemeDrawerOpen()) {
    e.preventDefault();
    closeThemeDrawer();
    return;
  }
  if (e.key === 'Tab' && isThemeDrawerOpen() && themeDrawer) {
    const focusables = [
      ...themeDrawer.querySelectorAll(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
      ),
    ].filter((el) => !el.closest('[hidden]'));
    if (focusables.length === 0) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (
      e.shiftKey &&
      (document.activeElement === first || document.activeElement === themeDrawer)
    ) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }
});

for (const tile of document.querySelectorAll('.tile')) {
  tile.addEventListener('click', () => {
    form.elements.theme.value = tile.dataset.theme;
    update();
    if (!isThemeDrawerOpen()) {
      const preview = $('preview').getBoundingClientRect();
      if (preview.top < 0 || preview.bottom > innerHeight) {
        const reducedMotion =
          typeof matchMedia === 'function' &&
          matchMedia('(prefers-reduced-motion: reduce)').matches;
        $('preview').scrollIntoView({
          behavior: reducedMotion ? 'auto' : 'smooth',
          block: 'center',
        });
      }
    }
  });
}

for (const tile of document.querySelectorAll('[data-card-pick]')) {
  tile.addEventListener('click', () => {
    const cardId = tile.dataset.cardPick;
    if (!cardId) return;
    const radio = form.querySelector(`input[name="card"][value="${CSS.escape(cardId)}"]`);
    if (radio) radio.checked = true;
    else form.elements.card.value = cardId;
    update();
  });
}

const themeFilters = [...document.querySelectorAll('[data-theme-filter]')];
const themeSearch = $('theme-search');
const themeResetFilter = $('theme-reset-filter');
let activeThemeFilter = 'all';
let themeQuery = themeSearch ? themeSearch.value.trim().toLowerCase() : '';

function setActiveFilterButton(value) {
  for (const button of themeFilters) {
    button.setAttribute(
      'aria-pressed',
      String((button.dataset.themeFilter || '').toLowerCase() === value),
    );
  }
}

function filterThemes() {
  const tiles = document.querySelectorAll('.tile');
  const total = tiles.length;
  let visibleCount = 0;

  for (const tile of tiles) {
    const group = (tile.dataset.themeGroup || '').toLowerCase();
    const search = (tile.dataset.themeSearch || tile.dataset.theme || '').toLowerCase();
    const matchesGroup = activeThemeFilter === 'all' || group === activeThemeFilter;
    const matchesQuery = !themeQuery || search.includes(themeQuery);
    const visible = matchesGroup && matchesQuery;
    tile.hidden = !visible;
    if (visible) visibleCount += 1;
  }

  const themeCount = $('theme-count');
  if (themeCount) {
    const unit = total === 1 ? 'theme' : 'themes';
    themeCount.textContent =
      visibleCount === total ? `${total} ${unit}` : `${visibleCount} of ${total} ${unit}`;
  }

  const themeEmpty = $('theme-search-empty');
  if (themeEmpty) themeEmpty.hidden = visibleCount > 0;

  const themeGrid = $('theme-grid');
  if (themeGrid) themeGrid.hidden = visibleCount === 0;
}

for (const button of themeFilters) {
  button.addEventListener('click', () => {
    activeThemeFilter = (button.dataset.themeFilter || 'all').toLowerCase();
    setActiveFilterButton(activeThemeFilter);
    filterThemes();
  });
}

if (themeSearch) {
  const onSearchInput = () => {
    themeQuery = themeSearch.value.trim().toLowerCase();
    filterThemes();
  };
  themeSearch.addEventListener('input', onSearchInput);
  themeSearch.addEventListener('search', onSearchInput);
}

if (themeResetFilter) {
  themeResetFilter.addEventListener('click', () => {
    activeThemeFilter = 'all';
    themeQuery = '';
    if (themeSearch) themeSearch.value = '';
    setActiveFilterButton('all');
    filterThemes();
    if (themeSearch) themeSearch.focus();
  });
}

const presetFilters = [...document.querySelectorAll('[data-preset-filter]')];
const presetSearch = $('preset-search');
const presetResetFilter = $('preset-reset-filter');
const copyPresetStripBtn = $('copy-preset-strip');
let activePresetFilter = 'all';
let presetQuery = presetSearch ? presetSearch.value.trim().toLowerCase() : '';

function setActivePresetFilterButton(value) {
  for (const button of presetFilters) {
    button.setAttribute(
      'aria-pressed',
      String((button.dataset.presetFilter || '').toLowerCase() === value),
    );
  }
}

function getPresetCategoryLabel(catId) {
  const option = form.elements.preset?.querySelector(`option[value="${CSS.escape(catId)}"]`);
  if (option?.textContent?.trim()) return option.textContent.trim();
  const button = presetFilters.find((b) => (b.dataset.presetFilter || '').toLowerCase() === catId);
  return button?.dataset.presetLabel || button?.childNodes[0]?.textContent?.trim() || catId;
}

function filterPresets() {
  const cards = document.querySelectorAll('[data-preset-card]');
  const total = cards.length;
  let visibleCount = 0;

  for (const card of cards) {
    const category = (card.dataset.presetCategory || '').toLowerCase();
    const search = (
      card.dataset.presetSearch || `${card.dataset.presetCard || ''} ${category}`
    ).toLowerCase();
    const matchesCategory = activePresetFilter === 'all' || category === activePresetFilter;
    const matchesQuery = !presetQuery || search.includes(presetQuery);
    const visible = matchesCategory && matchesQuery;
    card.hidden = !visible;
    if (visible) visibleCount += 1;
  }

  const presetCount = $('preset-count');
  if (presetCount) {
    const unit = total === 1 ? 'preset' : 'presets';
    presetCount.textContent =
      visibleCount === total ? `${total} ${unit}` : `${visibleCount} of ${total} ${unit}`;
  }

  const presetEmpty = $('preset-search-empty');
  if (presetEmpty) presetEmpty.hidden = visibleCount > 0;

  const presetGrid = $('preset-grid');
  if (presetGrid) presetGrid.hidden = visibleCount === 0;

  if (copyPresetStripBtn) {
    const isAll = activePresetFilter === 'all';
    copyPresetStripBtn.hidden = isAll;
    if (!isAll) {
      const label = getPresetCategoryLabel(activePresetFilter);
      copyPresetStripBtn.dataset.stripLabel = label;
      if (copyPresetStripBtn.dataset.copying !== 'true') {
        copyPresetStripBtn.textContent = `Copy ${label} strip`;
      }
    }
  }
}

for (const button of presetFilters) {
  button.addEventListener('click', () => {
    activePresetFilter = (button.dataset.presetFilter || 'all').toLowerCase();
    setActivePresetFilterButton(activePresetFilter);
    filterPresets();
  });
}

if (presetSearch) {
  const onPresetSearchInput = () => {
    presetQuery = presetSearch.value.trim().toLowerCase();
    filterPresets();
  };
  presetSearch.addEventListener('input', onPresetSearchInput);
  presetSearch.addEventListener('search', onPresetSearchInput);
}

if (presetResetFilter) {
  presetResetFilter.addEventListener('click', () => {
    activePresetFilter = 'all';
    presetQuery = '';
    if (presetSearch) presetSearch.value = '';
    setActivePresetFilterButton('all');
    filterPresets();
    if (presetSearch) presetSearch.focus();
  });
}

async function copyWithFeedback(text, button, options = {}) {
  const {
    successText = 'Copied',
    resetMs = 1400,
    getRestoreText = () => button.dataset.defaultLabel ?? 'Copy',
    onError,
  } = options;
  if (!button.dataset.defaultLabel) button.dataset.defaultLabel = button.textContent;
  clearTimeout(button._copyTimer);
  try {
    await navigator.clipboard.writeText(text);
    button.dataset.copying = 'true';
    button.textContent = successText;
  } catch {
    delete button.dataset.copying;
    if (onError) onError();
    else button.textContent = 'Copy failed';
  }
  button._copyTimer = setTimeout(() => {
    delete button.dataset.copying;
    button.textContent = getRestoreText();
  }, resetMs);
}

function presetBadgeParams(s) {
  const params = new URLSearchParams();
  const style = s.style || config.badge.defaults.style || 'outline';
  params.set('style', style);
  if (s.theme) params.set('theme', s.theme);
  for (const key of config.badge.params) {
    if (['label', 'value', 'style', 'icon'].includes(key) || !s[key]) continue;
    if (s[key] !== config.badge.defaults[key]) params.set(key, s[key]);
  }
  return params;
}

for (const button of document.querySelectorAll('.preset-select')) {
  button.addEventListener('click', () => {
    const cat = button.dataset.selectPresetCat;
    const item = button.dataset.selectPresetItem;
    if (!cat || !item) return;
    const presetRadio = form.querySelector('input[name="source"][value="preset"]');
    if (presetRadio) presetRadio.checked = true;
    form.elements.preset.value = cat;
    for (const option of form.elements.preset_item.options) {
      option.hidden = option.dataset.presetCategory !== cat;
    }
    form.elements.preset_item.value = item;
    if (PRESET_LINKS[item]) {
      form.elements.link.value = PRESET_LINKS[item];
    } else if (Object.values(PRESET_LINKS).includes(form.elements.link.value)) {
      form.elements.link.value = '';
    }
    form.elements.value.value = PRESET_VALUES[item] ?? '';
    update();
  });
}

for (const button of document.querySelectorAll('.preset-copy')) {
  button.addEventListener('click', () => {
    const cat = button.dataset.copyPresetCat;
    const item = button.dataset.copyPresetItem;
    if (!cat || !item) return;
    const s = readState();
    const params = presetBadgeParams(s);
    if (
      s.source === 'preset' &&
      s.preset === cat &&
      s.preset_item === item &&
      s.value !== (PRESET_VALUES[item] ?? '')
    ) {
      params.set('value', s.value);
    }
    const url = `${location.origin}${config.badge.presets.path}/${encodeURIComponent(cat)}/${encodeURIComponent(item)}?${params}`;
    const itemMeta = config.badge.presets.items.find(
      (entry) => entry.category === cat && entry.id === item,
    );
    const alt = markdownAlt(itemMeta?.label || item);
    const link = s.link_badge === 'true' && PRESET_LINKS[item] ? PRESET_LINKS[item] : '';
    const markdown = link ? `[![${alt}](${url})](${link})` : `![${alt}](${url})`;
    copyWithFeedback(markdown, button, { successText: 'Copied', resetMs: 1400 });
  });
}

if (copyPresetStripBtn) {
  copyPresetStripBtn.addEventListener('click', () => {
    if (activePresetFilter === 'all') return;
    const s = readState();
    const params = presetBadgeParams(s);
    const url = `${location.origin}${config.badge.presets.path}/${encodeURIComponent(activePresetFilter)}?${params}`;
    const label =
      copyPresetStripBtn.dataset.stripLabel || getPresetCategoryLabel(activePresetFilter);
    const markdown = `![${markdownAlt(label)} badges](${url})`;
    copyWithFeedback(markdown, copyPresetStripBtn, {
      successText: 'Copied!',
      resetMs: 1400,
      getRestoreText: () =>
        `Copy ${copyPresetStripBtn.dataset.stripLabel || getPresetCategoryLabel(activePresetFilter)} strip`,
    });
  });
}

for (const tile of document.querySelectorAll('[data-badge-style]')) {
  tile.addEventListener('click', () => {
    form.elements.style.value = tile.dataset.badgeStyle;
    update();
  });
}

for (const button of document.querySelectorAll('[data-copy]')) {
  button.addEventListener('click', () => {
    const target = $(button.dataset.copy);
    const text = target?.textContent;
    if (!text) return;
    copyWithFeedback(text, button, {
      successText: 'Copied',
      resetMs: 1500,
      onError: () => {
        button.textContent = 'Press Ctrl+C';
        getSelection().selectAllChildren(target);
      },
    });
  });
}

writeState(new URLSearchParams(location.search));
filterThemes();
filterPresets();
update();
