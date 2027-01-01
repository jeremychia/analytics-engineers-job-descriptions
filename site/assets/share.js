/* Each headline figure and each story finding can be shared as a picture in the size each place wants, with its source and a link back. */
const SHARE_SIZES = {
  square: { width: 1080, height: 1080, name: 'Square', use: 'LinkedIn and Instagram posts' },
  wide: { width: 1200, height: 630, name: 'Wide', use: 'X, Slack and link previews' },
  tall: { width: 1080, height: 1920, name: 'Tall', use: 'Instagram and LinkedIn stories' },
};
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

function shareControls(slot, figure, context) {   // the size choice, the preview and the actions for one finding
  const choice = { size: 'square' };
  const name = `size-${figure.key}`;
  slot.innerHTML = `<fieldset class="share-sizes"><legend>Size</legend>${Object.entries(SHARE_SIZES).map(([key, size]) => `<label class="share-pick"><input type="radio" name="${name}" value="${key}"${key === choice.size ? ' checked' : ''}><span>${size.name}<small>${size.width} × ${size.height}, for ${size.use}</small></span></label>`).join('')}</fieldset>
    <div class="share-preview"><canvas role="img"></canvas></div>
    <div class="share-actions"><a class="share-button" download>Download the picture</a><button type="button" class="share-button share-copy">Copy the link</button><button type="button" class="share-button share-native" hidden>Share…</button><span class="share-status" role="status"></span></div>`;
  const canvas = slot.querySelector('canvas'), download = slot.querySelector('a[download]'), status = slot.querySelector('.share-status');
  const native = slot.querySelector('.share-native');
  let picture = null;

  function redraw() {
    drawCard(canvas, figure, choice.size, context);
    canvas.setAttribute('aria-label', `Preview: ${figure.title}. ${figure.label || ''} ${context.source}`);
    canvas.dataset.size = choice.size;
    status.textContent = '';
    canvas.toBlob(blob => {
      if (download.href) URL.revokeObjectURL(download.href);
      picture = new File([blob], `analytics-engineering-job-ads-${figure.key}-${choice.size}.png`, { type: 'image/png' });
      download.href = URL.createObjectURL(blob);
      download.download = picture.name;
      native.hidden = !(navigator.canShare && navigator.canShare({ files: [picture] }));
    }, 'image/png');
  }

  slot.addEventListener('change', event => { if (event.target.name === name) { choice.size = event.target.value; redraw(); } });
  slot.querySelector('.share-copy').addEventListener('click', () => {
    if (!navigator.clipboard) { status.textContent = context.url; return; }
    navigator.clipboard.writeText(context.url).then(() => { status.textContent = 'Link copied.'; }, () => { status.textContent = context.url; });
  });
  native.addEventListener('click', () => {
    navigator.share({ files: [picture], title: 'Analytics engineering job ads', text: `${figure.title}. ${context.url}` }).catch(() => {});
  });
  redraw();
}

function shareFigures(slot, context) {   // a share button on each headline figure opens one panel under the four tiles
  if (!slot) return;
  const panel = Object.assign(document.createElement('div'), { id: 'figureShare', className: 'figure-share', hidden: true });
  slot.after(panel);   // outside the slot, so a redraw of the tiles leaves it open
  let openKey = null;
  const addButtons = () => {
    const shown = new Set(JDViz.figures().filter(figure => figure.value !== '–').map(figure => figure.key));   // a figure with no value has nothing to share
    slot.querySelectorAll('li[data-figure]').forEach(item => {
      if (!shown.has(item.dataset.figure)) return;
      const button = Object.assign(document.createElement('button'), { type: 'button', className: 'figures-share', textContent: 'Share this figure' });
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
    panel.innerHTML = `<p class="figure-share-head">Share: ${Site.escapeHtml(figure.value)} ${Site.escapeHtml(figure.label)}</p><div></div>`;
    shareControls(panel.lastElementChild, { ...figure, title: `${figure.value} ${figure.label}` }, { source: context.source, url: `${context.siteUrl}${figure.link}` });
  });
}

function shareFindings(ads) {   // builds a finding's share controls the first time its fold opens
  const siteUrl = (document.querySelector('[data-site-url]') || {}).dataset;
  if (!siteUrl || !HTMLCanvasElement.prototype.toBlob) { document.querySelectorAll('.fig-share').forEach(fold => fold.remove()); return; }
  const source = `Source: ${Site.formatCount(ads.length)} job ads saved ${JDViz.savedSpan(ads)}, from one person's job search.`;
  shareFigures(document.querySelector('[data-figures]'), { source, siteUrl: siteUrl.siteUrl });
  document.addEventListener('toggle', event => {
    const fold = event.target;
    if (!fold.classList || !fold.classList.contains('fig-share') || !fold.open) return;
    const body = fold.querySelector('.rel-details-body');
    if (body.childElementCount) return;
    const figure = fold.closest('figure');
    const title = figure.querySelector('.story-fig-title, .story-fig-head'), dek = figure.querySelector('.story-fig-dek'), rough = figure.querySelector('.rough-note');
    const note = rough ? [...rough.childNodes].filter(node => node.nodeName !== 'A').map(node => node.textContent).join('').trim() : '';
    shareControls(body, { key: figure.id.replace(/^chart-/, ''), title: title.textContent.trim(), label: dek ? dek.textContent.trim() : '', note },
      { source, url: `${siteUrl.siteUrl}#${figure.id}` });
  }, true);
}
