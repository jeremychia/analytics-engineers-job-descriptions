/* Each headline figure and each story finding can be cited, with a stable link, its snapshot and a BibTeX entry, and exported as a PNG, an SVG or the rows behind it. */
const SHARE_SIZES = { wide: { width: 1200, height: 630 } };   // one picture size; drawCard keeps its layouts for others
const SHARE_INK = { text: '#1a1d24', muted: '#586070', accent: '#1d4ed8', grey: '#c9ccd2', page: '#ffffff' };

function cssFont(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || 'sans-serif';
}

function wrapLines(context, text, maxWidth) {   // greedy word wrap for canvas text
  const lines = [];
  let line = '';
  text.split(/\s+/).forEach(word => {
    const trial = line ? `${line} ${word}` : word;
    if (line && context.measureText(trial).width > maxWidth) { lines.push(line); line = word; } else line = trial;
  });
  if (line) lines.push(line);
  return lines;
}

function drawText(context, text, x, y, options) {   // writes wrapped text from y down and returns the y below the last line
  context.font = `${options.weight || 400} ${options.size}px ${options.family}`;
  context.fillStyle = options.colour;
  context.textBaseline = 'top';
  const lines = wrapLines(context, text, options.width);
  lines.forEach((line, index) => context.fillText(line, x, y + index * options.size * (options.leading || 1.25)));
  return y + lines.length * options.size * (options.leading || 1.25);
}

function drawSquares(context, figure, box) {   // a percent as 100 squares, or a ratio as one blue square among the grey ones; returns the y below them
  const count = figure.share != null ? 100 : figure.ratio != null ? figure.ratio + 1 : 0;
  if (!count || box.width <= 0 || box.height <= 0) return box.y;
  const columns = figure.share != null ? 10 : count;
  const rows = Math.ceil(count / columns);
  const step = Math.min(box.width / columns, box.height / rows);
  const gap = step * 0.14, top = box.y + (box.centre ? (box.height - rows * step) / 2 : 0);
  for (let index = 0; index < count; index++) {
    context.fillStyle = (figure.share != null ? index < figure.share : index === 0) ? SHARE_INK.accent : SHARE_INK.grey;
    context.beginPath();
    context.roundRect(box.x + (index % columns) * step, top + Math.floor(index / columns) * step, step - gap, step - gap, step * 0.08);
    context.fill();
  }
  return top + rows * step - gap;
}
function drawCard(canvas, figure, size, context) {   // a headline figure as a big number with its squares, or a chart's finding as its headline and sentence
  const { width, height } = SHARE_SIZES[size];
  canvas.width = width; canvas.height = height;
  const pen = canvas.getContext('2d');
  const ui = cssFont('--font-ui'), serif = cssFont('--font-text');
  const pad = Math.round(Math.min(width, height) * 0.08), inner = width - 2 * pad, wide = size === 'wide', number = figure.value != null;
  const footSize = Math.round(width * (wide ? 0.0165 : 0.021)), footTop = height - pad - footSize * 1.45 * 2;
  const column = number && wide ? inner * 0.56 : inner;
  const numberContent = (target, top) => {   // the figure, its sentence and its squares from top down; returns the y below them
    let y = drawText(target, figure.value, pad, top, { size: Math.round(wide ? height * 0.26 : width * (size === 'tall' ? 0.24 : 0.2)), weight: 700, family: ui, colour: SHARE_INK.text, width: column, leading: 1.05 });
    y = drawText(target, `${figure.label}.`, pad, y + Math.round(width * 0.02), { size: Math.round(wide ? height * 0.065 : width * (size === 'tall' ? 0.06 : 0.05)), family: serif, colour: SHARE_INK.text, width: column, leading: 1.3 });
    if (wide) return y;
    const room = { x: pad, y: y + height * 0.05, width: inner * (size === 'tall' ? 1 : 0.62), height: footTop - y - height * 0.11 };
    return figure.share != null || figure.ratio != null ? drawSquares(target, figure, room) : y;
  };
  const findingContent = (target, top) => {   // the chart's headline, its sentence, then any rough-reading caveat
    const y = drawText(target, figure.title, pad, top, { size: Math.round(wide ? height * 0.1 : width * (size === 'tall' ? 0.085 : 0.07)), weight: 700, family: ui, colour: SHARE_INK.text, width: inner, leading: 1.15 });
    const below = figure.label ? drawText(target, figure.label, pad, y + Math.round(width * 0.025), { size: Math.round(wide ? height * 0.045 : width * (size === 'tall' ? 0.042 : 0.036)), family: serif, colour: SHARE_INK.muted, width: inner, leading: 1.45 }) : y;
    return figure.note ? drawText(target, figure.note, pad, below + Math.round(width * 0.025), { size: Math.round(footSize * 1.15), weight: 600, family: ui, colour: SHARE_INK.text, width: inner, leading: 1.45 }) : below;
  };
  const content = number ? numberContent : findingContent;

  pen.fillStyle = SHARE_INK.page; pen.fillRect(0, 0, width, height);
  pen.fillStyle = SHARE_INK.text; pen.fillRect(pad, pad, Math.round(inner * 0.12), Math.max(4, Math.round(width / 270)));
  const below = drawText(pen, 'ANALYTICS ENGINEERING JOB ADS', pad, pad + Math.round(height * (wide ? 0.06 : 0.04)), { size: Math.round(width * 0.022), weight: 700, family: ui, colour: SHARE_INK.accent, width: column });
  const start = below + Math.round(height * 0.03);
  const scratch = document.createElement('canvas'); scratch.width = width; scratch.height = height;
  const spare = Math.max(0, footTop - height * 0.06 - content(scratch.getContext('2d'), start));   // measure first, then centre what is left between the heading and the source
  content(pen, start + (number && wide ? 0 : spare / 2));
  if (number && wide) drawSquares(pen, figure, { x: pad + inner * 0.64, y: pad, width: inner * 0.36, height: footTop - pad - height * 0.08, centre: true });

  const footY = drawText(pen, context.source, pad, footTop, { size: footSize, family: ui, colour: SHARE_INK.muted, width: inner, leading: 1.45 });
  drawText(pen, context.url.replace(/^https?:\/\//, ''), pad, footY, { size: footSize, weight: 700, family: ui, colour: SHARE_INK.accent, width: inner, leading: 1.45 });
}

/* the same drawing calls, written out as SVG elements; text is measured on a real canvas so the layout matches the PNG */
function svgPen(width, height) {
  const measure = document.createElement('canvas').getContext('2d'), parts = [], escape = Site.escapeHtml;
  let pending = null;
  const pen = {
    fillStyle: '#000', textBaseline: 'top',
    set font(value) { measure.font = value; this.fontValue = value; }, get font() { return this.fontValue; },
    measureText: text => measure.measureText(text),
    fillRect(x, y, w, h) { parts.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${this.fillStyle}"/>`); },
    beginPath() { pending = null; },
    roundRect(x, y, w, h, r) { pending = [x, y, w, h, r]; },
    fill() { if (pending) { const [x, y, w, h, r] = pending; parts.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${this.fillStyle}"/>`); } },
    fillText(text, x, y) {
      const [, weight, size, family] = this.fontValue.match(/^(\d+) (\d+)px (.*)$/);
      parts.push(`<text x="${x}" y="${y}" dominant-baseline="text-before-edge" font-family="${escape(family)}" font-size="${size}" font-weight="${weight}" fill="${this.fillStyle}">${escape(text)}</text>`);
    },
  };
  return { canvas: { width, height, getContext: () => pen }, svg: () => `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${parts.join('')}</svg>` };
}

const csvCell = value => `"${String(value == null ? '' : Array.isArray(value) ? value.join('; ') : value).replace(/"/g, '""')}"`;
function rowsCsv(ads, names) {   // jd_id and each field the chart reads, one row per ad
  const columns = ['jd_id', ...names.flatMap(name => (name === 'has_*' ? Object.keys(ads[0] || {}).filter(key => key.startsWith('has_')) : [name])).filter(name => name !== 'jd_id')];
  return [columns, ...ads.map(ad => columns.map(column => ad[column]))].map(row => row.map(csvCell).join(',')).join('\r\n');
}

function citeControls(slot, figure, context) {   // the stable link, the snapshot, two citation formats and the exports for one finding
  const year = context.year, key = `aejobads${year}${figure.key.replace(/[^a-z0-9]/gi, '')}`;
  const plain = `${context.author} (${year}). "${figure.title}". Analytics-engineering job ads, data build ${context.build}, ${context.snapshot}. ${context.url}`;
  const bibtex = `@misc{${key},\n  author = {${context.author}},\n  title = {${figure.title.replace(/[{}]/g, '')}},\n  year = {${year}},\n  howpublished = {\\url{${context.url}}},\n  note = {Analytics-engineering job ads, data build ${context.build}, ${context.snapshot}}\n}`;
  const files = `analytics-engineering-job-ads-${figure.key}`;
  slot.innerHTML = `<dl class="cite-facts"><dt>Link</dt><dd><code>${Site.escapeHtml(context.url)}</code></dd><dt>Snapshot</dt><dd>${Site.escapeHtml(context.snapshot)}, data build <code>${Site.escapeHtml(context.build)}</code></dd></dl>`
    + `<p class="cite-label">Citation</p><pre class="cite-text" tabindex="0" role="group" aria-label="Citation">${Site.escapeHtml(plain)}</pre>`
    + `<p class="cite-label">BibTeX</p><pre class="cite-text" tabindex="0" role="group" aria-label="BibTeX entry">${Site.escapeHtml(bibtex)}</pre>`
    + '<div class="share-actions"><button type="button" class="share-button" data-copy="link">Copy the link</button><button type="button" class="share-button" data-copy="plain">Copy the citation</button><button type="button" class="share-button" data-copy="bibtex">Copy the BibTeX</button></div>'
    + `<div class="share-actions"><a class="share-button" data-export="png" download="${files}.png">Download PNG</a><a class="share-button" data-export="svg" download="${files}.svg">Download SVG</a>`
    + (context.csv ? `<a class="share-button" download="${files}.csv" href="data:text/csv;charset=utf-8,${encodeURIComponent(context.csv)}">Download CSV of the ${Site.formatCount(context.rows)} rows behind it</a>` : '')
    + '<span class="share-status" role="status"></span></div>';
  const status = slot.querySelector('.share-status'), texts = { link: context.url, plain, bibtex };
  slot.querySelectorAll('[data-copy]').forEach(button => button.addEventListener('click', () => {
    const text = texts[button.dataset.copy];
    if (!navigator.clipboard) { status.textContent = 'Select the text above to copy it.'; return; }
    navigator.clipboard.writeText(text).then(() => { status.textContent = 'Copied.'; }, () => { status.textContent = 'Select the text above to copy it.'; });
  }));
  const canvas = document.createElement('canvas');
  drawCard(canvas, figure, 'wide', context);
  canvas.toBlob(blob => { slot.querySelector('[data-export="png"]').href = URL.createObjectURL(blob); }, 'image/png');
  const vector = svgPen(SHARE_SIZES.wide.width, SHARE_SIZES.wide.height);
  drawCard(vector.canvas, figure, 'wide', context);
  slot.querySelector('[data-export="svg"]').href = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(vector.svg())}`;
}

function citeFigures(slot, context) {   // a cite button on each headline figure opens one panel under the four tiles
  if (!slot) return;
  const panel = Object.assign(document.createElement('div'), { id: 'figureShare', className: 'figure-share', hidden: true });
  slot.after(panel);   // outside the slot, so a redraw of the tiles leaves it open
  let openKey = null;
  const addButtons = () => {
    const shown = new Set(JDViz.figures().filter(figure => figure.value !== '–').map(figure => figure.key));   // a figure with no value has nothing to cite
    slot.querySelectorAll('li[data-figure]').forEach(item => {
      if (!shown.has(item.dataset.figure)) return;
      const button = Object.assign(document.createElement('button'), { type: 'button', className: 'figures-share', textContent: 'Cite or export' });
      button.setAttribute('aria-expanded', String(item.dataset.figure === openKey)); button.setAttribute('aria-controls', 'figureShare');
      button.dataset.figure = item.dataset.figure;
      item.append(button);
    });
  };
  slot.addEventListener('figures-drawn', addButtons);
  addButtons();
  slot.addEventListener('click', event => {
    const button = event.target.closest('.figures-share');
    if (!button) return;
    openKey = openKey === button.dataset.figure ? null : button.dataset.figure;
    slot.querySelectorAll('.figures-share').forEach(other => other.setAttribute('aria-expanded', String(other.dataset.figure === openKey)));
    panel.hidden = !openKey;
    if (!openKey) return;
    const figure = JDViz.figures().find(item => item.key === openKey);
    panel.innerHTML = `<p class="figure-share-head" tabindex="-1">Cite or export: ${Site.escapeHtml(figure.value)} ${Site.escapeHtml(figure.label)}</p><div></div>`;
    citeControls(panel.lastElementChild, { ...figure, title: `${figure.value} ${figure.label}` }, { ...context, url: `${context.siteUrl}${figure.link}` });
    panel.firstElementChild.focus({ preventScroll: true }); panel.firstElementChild.scrollIntoView({ block: 'nearest', behavior: Site.scrollBehaviour() });   // the panel sits below all four figures, so focus moves to it rather than past the other figures
  });
}

function citeFindings(ads) {   // builds a finding's citation and exports the first time its fold opens
  const main = document.querySelector('[data-site-url]');
  if (!main || !HTMLCanvasElement.prototype.toBlob) { document.querySelectorAll('.fig-share').forEach(fold => fold.remove()); return; }
  const span = JDViz.savedSpan(ads), build = (document.querySelector('meta[name="build"]') || {}).content || 'unknown';
  const context = { siteUrl: main.dataset.siteUrl, author: main.dataset.author, build, year: (span.match(/\d{4}(?!.*\d{4})/) || [''])[0],
    snapshot: `${Site.formatCount(ads.length)} ads saved ${span}`, source: `Source: ${Site.formatCount(ads.length)} job ads saved ${span}, from one person's job search.` };
  citeFigures(document.querySelector('[data-figures]'), context);
  document.addEventListener('toggle', event => {
    const fold = event.target;
    if (!fold.classList || !fold.classList.contains('fig-share') || !fold.open) return;
    const body = fold.querySelector('.rel-details-body');
    if (body.childElementCount) return;
    const figure = fold.closest('figure');
    const title = figure.querySelector('.story-fig-title, .story-fig-head'), dek = figure.querySelector('.story-fig-dek'), rough = figure.querySelector('.rough-note');
    const note = rough ? [...rough.childNodes].filter(node => node.nodeName !== 'A').map(node => node.textContent).join('').trim() : '';
    const names = [...figure.querySelectorAll('.fig-fields code')].map(code => code.textContent);
    citeControls(body, { key: figure.id.replace(/^chart-/, ''), title: title.textContent.trim(), label: dek ? dek.textContent.trim() : '', note },
      { ...context, url: `${context.siteUrl}#${figure.id}`, csv: names.length ? rowsCsv(ads, names) : '', rows: ads.length });
  }, true);
}
