/* The story page's share section: one headline figure drawn as a picture in the size each place wants, with its source and a link back. */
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

function drawCard(canvas, figure, size, context) {
  const { width, height } = SHARE_SIZES[size];
  canvas.width = width; canvas.height = height;
  const pen = canvas.getContext('2d');
  const ui = cssFont('--font-ui'), serif = cssFont('--font-text');
  const pad = Math.round(Math.min(width, height) * 0.08), inner = width - 2 * pad, wide = size === 'wide';
  const footSize = Math.round(width * (wide ? 0.0165 : 0.021)), footTop = height - pad - footSize * 1.45 * 2;
  const column = wide ? inner * 0.56 : inner;
  const content = (target, top) => {   // the figure, its sentence and its squares from top down; returns the y below them
    let y = drawText(target, figure.value, pad, top, { size: Math.round(wide ? height * 0.26 : width * (size === 'tall' ? 0.24 : 0.2)), weight: 700, family: ui, colour: SHARE_INK.text, width: column, leading: 1.05 });
    y = drawText(target, `${figure.label}.`, pad, y + Math.round(width * 0.02), { size: Math.round(wide ? height * 0.065 : width * (size === 'tall' ? 0.06 : 0.05)), family: serif, colour: SHARE_INK.text, width: column, leading: 1.3 });
    if (wide) return y;
    const room = { x: pad, y: y + height * 0.05, width: inner * (size === 'tall' ? 1 : 0.62), height: footTop - y - height * 0.11 };
    return figure.share != null || figure.ratio != null ? drawSquares(target, figure, room) : y;
  };

  pen.fillStyle = SHARE_INK.page; pen.fillRect(0, 0, width, height);
  pen.fillStyle = SHARE_INK.text; pen.fillRect(pad, pad, Math.round(inner * 0.12), Math.max(4, Math.round(width / 270)));
  const below = drawText(pen, 'ANALYTICS ENGINEERING JOB ADS', pad, pad + Math.round(height * (wide ? 0.06 : 0.04)), { size: Math.round(width * 0.022), weight: 700, family: ui, colour: SHARE_INK.accent, width: column });
  const start = below + Math.round(height * 0.03);
  const scratch = document.createElement('canvas'); scratch.width = width; scratch.height = height;
  const spare = Math.max(0, footTop - height * 0.06 - content(scratch.getContext('2d'), start));   // measure first, then centre what is left between the heading and the source
  content(pen, start + (wide ? 0 : spare / 2));
  if (wide) drawSquares(pen, figure, { x: pad + inner * 0.64, y: pad, width: inner * 0.36, height: footTop - pad - height * 0.08, centre: true });

  const footY = drawText(pen, context.source, pad, footTop, { size: footSize, family: ui, colour: SHARE_INK.muted, width: inner, leading: 1.45 });
  drawText(pen, context.url.replace(/^https?:\/\//, ''), pad, footY, { size: footSize, weight: 700, family: ui, colour: SHARE_INK.accent, width: inner, leading: 1.45 });
}

function renderShare(slot, ads) {
  if (!slot || !window.JDViz || !HTMLCanvasElement.prototype.toBlob) return;
  const figures = JDViz.figures().filter(figure => figure.value !== '–');
  const context = { source: `Source: ${Site.formatCount(ads.length)} job ads saved ${JDViz.savedSpan(ads)}, from one person's job search.`, url: '' };
  const choice = { figure: figures[1] ? figures[1].key : figures[0].key, size: 'square' };
  const radios = (name, options) => options.map(([value, label, detail]) => `<label class="share-pick"><input type="radio" name="${name}" value="${value}"${choice[name] === value ? ' checked' : ''}><span>${label}${detail ? `<small>${detail}</small>` : ''}</span></label>`).join('');
  slot.innerHTML = `<div class="share-controls">
      <fieldset><legend>Finding</legend>${radios('figure', figures.map(figure => [figure.key, `${Site.escapeHtml(figure.value)} ${Site.escapeHtml(figure.label)}`]))}</fieldset>
      <fieldset><legend>Size</legend>${radios('size', Object.entries(SHARE_SIZES).map(([key, size]) => [key, size.name, `${size.width} × ${size.height}, for ${size.use}`]))}</fieldset>
    </div>
    <div class="share-preview"><canvas role="img"></canvas></div>
    <div class="share-actions"><a class="share-button" download>Download the picture</a><button type="button" class="share-button share-copy">Copy the link</button><button type="button" class="share-button share-native" hidden>Share…</button><span class="share-status" role="status"></span></div>`;
  const canvas = slot.querySelector('canvas'), download = slot.querySelector('a[download]'), status = slot.querySelector('.share-status');
  const native = slot.querySelector('.share-native');
  let picture = null;

  function redraw() {
    const figure = figures.find(item => item.key === choice.figure);
    context.url = `${slot.dataset.siteUrl}${figure.link}`;
    drawCard(canvas, figure, choice.size, context);
    canvas.setAttribute('aria-label', `Preview: ${figure.value} ${figure.label}. ${context.source}`);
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

  slot.addEventListener('change', event => { if (event.target.name in choice) { choice[event.target.name] = event.target.value; redraw(); } });
  slot.querySelector('.share-copy').addEventListener('click', () => {
    if (!navigator.clipboard) { status.textContent = context.url; return; }
    navigator.clipboard.writeText(context.url).then(() => { status.textContent = 'Link copied.'; }, () => { status.textContent = context.url; });
  });
  native.addEventListener('click', () => {
    const figure = figures.find(item => item.key === choice.figure);
    navigator.share({ files: [picture], title: 'Analytics engineering job ads', text: `${figure.value} ${figure.label}. ${context.url}` }).catch(() => {});
  });
  redraw();
}
