// Generador: arma la URL de la card a partir del formulario, actualiza la
// vista previa, los snippets y la galería, y guarda el estado en la URL.
const config = JSON.parse(document.getElementById('config').textContent);
const form = document.getElementById('controls');
const $ = (id) => document.getElementById(id);

const USERNAME = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/;
const REPOSITORY = /^[a-zA-Z0-9._-]{1,100}$/;
const WORKFLOW = /^[a-zA-Z0-9._-]{1,100}$/;
const METRIC_SAMPLE = { stars: '128', forks: '24', release: 'v1.0.0', license: 'MIT', issues: '3', ci: 'passing', commits: '42' };
const METRIC_ICON = { stars: 'star', forks: 'fork', issues: 'issue', ci: 'check', commits: 'commit' };
const PRESET_LINKS = { telegram: 'https://t.me/zSnow_7', github: 'https://github.com/zSnowww', email: 'mailto:contact@zsnow.dev' };
const CHECKBOXES = ['show_icons', 'hide_border', 'animate', 'hide_archived', 'hide_stats', 'separator', 'uppercase', 'transparent', 'link_badge'];
const TEXT_FIELDS = [
  'username',
  'theme',
  'layout',
  'palette',
  'langs_count',
  'hide',
  'repos_count',
  'exclude',
  'metric', 'owner', 'repo', 'workflow', 'days',
  'preset', 'preset_item',
  'label', 'value', 'style', 'icon', 'radius', 'height', 'padding',
  'font_size', 'font_weight', 'icon_color', 'label_color', 'value_color', 'link',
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
    if (name === 'metric' && params.has(name) && !config.badge.github.metrics.includes(params.get(name))) continue;
    if (params.has(name)) form.elements.namedItem(name).value = params.get(name);
  }
  for (const name of CHECKBOXES) {
    if (params.has(name)) form.elements[name].checked = params.get(name) === 'true';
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
      : preset ? new URLSearchParams()
      : new URLSearchParams({ label: state.label });
    if (preset) { params.set('preset', state.preset); params.set('item', state.preset_item); }
    if (github && state.label) params.set('label', state.label);
    if (github && state.metric === 'ci') params.set('workflow', state.workflow);
    if (github && state.metric === 'commits' && state.days !== '30') params.set('days', state.days);
    for (const key of config.badge.params) {
      if (key === 'label' || (github && key === 'value') || (preset && ['label', 'value', 'icon'].includes(key)) || !state[key]) continue;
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

const cardUrl = (s, overrides) =>
  `${location.origin}${s.mode === 'badges'
    ? s.source === 'github' ? `${config.badge.github.path}/${s.metric}` : s.source === 'preset' ? `${config.badge.presets.path}/${s.preset}/${s.preset_item}` : config.badge.path
    : cardById(s.card).path}?${cardParams(s, overrides)}`;

const badgeGalleryState = (s) => s.source === 'github'
  ? { ...s, source: 'static', label: s.label || s.metric, value: METRIC_SAMPLE[s.metric], icon: s.icon || METRIC_ICON[s.metric] || '' }
  : s;

const markdownAlt = (value) => value.replace(/[\r\n]+/g, ' ').replace(/([\\\[\]])/g, '\\$1');
const htmlAttr = (value) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

function setStatus(text) {
  $('status').textContent = text;
  $('preview').classList.toggle('has-status', Boolean(text));
}

let galleryKey = '';
function updateGallery(s) {
  // La galería solo se recarga si cambia algo distinto del tema.
  const sample = s.mode === 'badges' ? badgeGalleryState(s) : s;
  const key = cardUrl({ ...sample, theme: '' });
  if (key !== galleryKey) {
    galleryKey = key;
    for (const tile of document.querySelectorAll('.tile')) {
      tile.querySelector('img').src = cardUrl(sample, { theme: tile.dataset.theme, animate: 'false' });
    }
  }
  for (const tile of document.querySelectorAll('.tile')) {
    tile.setAttribute('aria-pressed', String(tile.dataset.theme === s.theme));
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

function update() {
  const presetSelect = form.elements.preset;
  const itemSelect = form.elements.preset_item;
  for (const option of itemSelect.options) option.hidden = option.dataset.presetCategory !== presetSelect.value;
  if (![...itemSelect.options].some((option) => !option.hidden && option.value === itemSelect.value)) {
    const first = [...itemSelect.options].find((option) => !option.hidden);
    if (first) itemSelect.value = first.value;
  }
  if (form.elements.source.value === 'preset' && PRESET_LINKS[form.elements.preset_item.value]) {
    form.elements.link.value = PRESET_LINKS[form.elements.preset_item.value];
  }
  const s = readState();
  const badgeMode = s.mode === 'badges';
  const card = badgeMode ? config.badge : cardById(s.card);
  const githubBadge = badgeMode && s.source === 'github';
  const presetBadge = badgeMode && s.source === 'preset';
  $('preview').classList.toggle('badge-preview', badgeMode);
  $('theme-gallery').classList.toggle('badge-theme-gallery', badgeMode);

  form.querySelector('[data-badge-source="github"]').hidden = !githubBadge;
  form.querySelector('[data-badge-source="preset"]').hidden = !presetBadge;
  form.querySelector('[data-badge-label-control]').hidden = presetBadge;
  form.querySelector('[data-static-badge-value]').hidden = githubBadge || presetBadge;
  form.querySelector('[data-badge-link-control]').hidden = !badgeMode || !s.link_badge;
  form.querySelector('[data-github-label-hint]').hidden = !githubBadge;
  form.elements.label.placeholder = githubBadge ? s.metric : 'BUILD';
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
  }
  else if (card.id !== config.cards[0].id) page.set('card', card.id);
  history.replaceState(null, '', `${location.pathname}?${page}`);

  const invalidRepo = githubBadge && (!USERNAME.test(s.owner) || !REPOSITORY.test(s.repo) || s.repo === '.' || s.repo === '..');
  const invalidMetricOption = githubBadge && (s.metric === 'ci' && !WORKFLOW.test(s.workflow)
    || s.metric === 'commits' && (!Number.isInteger(Number(s.days)) || Number(s.days) < 1 || Number(s.days) > 90));
  if ((!badgeMode && !USERNAME.test(s.username)) || (badgeMode && !githubBadge && !presetBadge && !s.label) || invalidRepo || invalidMetricOption) {
    setStatus(invalidRepo ? 'Enter a valid GitHub owner and repository.'
      : invalidMetricOption ? s.metric === 'ci' ? 'Enter a workflow file, such as ci.yml.' : 'Choose between 1 and 90 days.'
        : badgeMode ? 'Enter a badge label.' : s.username ? 'That is not a valid GitHub username.' : 'Enter a GitHub username.');
    $('preview-img').removeAttribute('src');
    $('markdown').textContent = '';
    $('html').textContent = '';
    return;
  }

  const url = cardUrl(s);
  const img = $('preview-img');
  if (img.getAttribute('src') !== url) {
    setStatus('Loading…');
    img.src = url;
  }
  const alt = markdownAlt(badgeMode ? s.label || s.metric || s.preset_item || s.preset : card.alt);
  const link = s.link_badge && s.link ? s.link : '';
  $('markdown').textContent = link ? `[![${alt}](${url})](${link})` : `![${alt}](${url})`;
  $('html').textContent = link ? `<a href="${htmlAttr(link)}"><img src="${url}" alt="${alt}" /></a>` : `<img src="${url}" alt="${alt}" />`;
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
  if (e.target.name === 'mode' && e.target.value === 'badges' && form.elements.theme.value === config.defaults.theme) {
    form.elements.theme.value = 'xml-studio';
  }
  if (e.target.name === 'source') {
    if (e.target.value === 'github') {
      if (form.elements.label.value === config.badge.defaults.label) form.elements.label.value = '';
      if (form.elements.icon.value === config.badge.defaults.icon) form.elements.icon.value = '';
    } else if (e.target.value === 'static') {
      if (!form.elements.label.value) form.elements.label.value = config.badge.defaults.label;
      if (!form.elements.icon.value) form.elements.icon.value = config.badge.defaults.icon;
    } else if (e.target.value === 'preset') {
      const links = { telegram: 'https://t.me/zSnow_7', github: 'https://github.com/zSnowww', email: 'mailto:contact@zsnow.dev' };
      if (links[form.elements.preset_item.value] && !form.elements.link.value) form.elements.link.value = links[form.elements.preset_item.value];
    }
  }
  if (e.target.name === 'preset_item' && form.elements.source.value === 'preset') {
    if (PRESET_LINKS[e.target.value]) form.elements.link.value = PRESET_LINKS[e.target.value];
  }
  if (e.target.name === 'link_badge' && e.target.checked && form.elements.source.value === 'preset' && !form.elements.link.value) {
    form.elements.link.value = PRESET_LINKS[form.elements.preset_item.value] ?? '';
  }
  update();
});
form.addEventListener('submit', (e) => e.preventDefault());

for (const tile of document.querySelectorAll('.tile')) {
  tile.addEventListener('click', () => {
    form.elements.theme.value = tile.dataset.theme;
    update();
    const preview = $('preview').getBoundingClientRect();
    if (preview.top < 0 || preview.bottom > innerHeight) {
      $('preview').scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  });
}

for (const tile of document.querySelectorAll('[data-badge-style]')) {
  tile.addEventListener('click', () => {
    form.elements.style.value = tile.dataset.badgeStyle;
    update();
  });
}

for (const button of document.querySelectorAll('[data-copy]')) {
  button.addEventListener('click', async () => {
    const text = $(button.dataset.copy).textContent;
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      button.textContent = 'Copied';
    } catch {
      button.textContent = 'Press Ctrl+C';
      getSelection().selectAllChildren($(button.dataset.copy));
    }
    setTimeout(() => (button.textContent = 'Copy'), 1500);
  });
}

writeState(new URLSearchParams(location.search));
update();
