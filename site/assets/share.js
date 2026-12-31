/* Each story finding can be shared: its headline drawn as a picture in the size each place wants, with its source and a link back to the chart. */
const SHARE_SIZES = {
  square: { width: 1080, height: 1080, name: 'Square', use: 'LinkedIn and Instagram posts' },
  wide: { width: 1200, height: 630, name: 'Wide', use: 'X, Slack and link previews' },
  tall: { width: 1080, height: 1920, name: 'Tall', use: 'Instagram and LinkedIn stories' },
};
const SHARE_INK = { text: '#1a1d24', muted: '#586070', accent: '#1d4ed8', page: '#ffffff' };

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

function drawCard(canvas, figure, size, context) {   // the finding's headline large, the sentence under it smaller, centred between the heading and the source
  const { width, height } = SHARE_SIZES[size];
  canvas.width = width; canvas.height = height;
  const pen = canvas.getContext('2d');
  const ui = cssFont('--font-ui'), serif = cssFont('--font-text');
  const pad = Math.round(Math.min(width, height) * 0.08), inner = width - 2 * pad, wide = size === 'wide';
  const footSize = Math.round(width * (wide ? 0.0165 : 0.021)), footTop = height - pad - footSize * 1.45 * 2;
  const content = (target, top) => {
    const y = drawText(target, figure.title, pad, top, { size: Math.round(wide ? height * 0.1 : width * (size === 'tall' ? 0.085 : 0.07)), weight: 700, family: ui, colour: SHARE_INK.text, width: inner, leading: 1.15 });
    const below = figure.label ? drawText(target, figure.label, pad, y + Math.round(width * 0.025), { size: Math.round(wide ? height * 0.045 : width * (size === 'tall' ? 0.042 : 0.036)), family: serif, colour: SHARE_INK.muted, width: inner, leading: 1.45 }) : y;
    return figure.note ? drawText(target, figure.note, pad, below + Math.round(width * 0.025), { size: Math.round(footSize * 1.15), weight: 600, family: ui, colour: SHARE_INK.text, width: inner, leading: 1.45 }) : below;   // the rough-reading caveat travels with the picture
  };

  pen.fillStyle = SHARE_INK.page; pen.fillRect(0, 0, width, height);
  pen.fillStyle = SHARE_INK.text; pen.fillRect(pad, pad, Math.round(inner * 0.12), Math.max(4, Math.round(width / 270)));
  const below = drawText(pen, 'ANALYTICS ENGINEERING JOB ADS', pad, pad + Math.round(height * (wide ? 0.06 : 0.04)), { size: Math.round(width * 0.022), weight: 700, family: ui, colour: SHARE_INK.accent, width: inner });
  const start = below + Math.round(height * 0.03);
  const scratch = document.createElement('canvas'); scratch.width = width; scratch.height = height;
  const spare = Math.max(0, footTop - height * 0.06 - content(scratch.getContext('2d'), start));   // measure first, then centre what is left
  content(pen, start + spare / 2);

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

function shareFindings(ads) {   // builds a finding's share controls the first time its fold opens
  const siteUrl = (document.querySelector('[data-site-url]') || {}).dataset;
  if (!siteUrl || !HTMLCanvasElement.prototype.toBlob) { document.querySelectorAll('.fig-share').forEach(fold => fold.remove()); return; }
  const source = `Source: ${Site.formatCount(ads.length)} job ads saved ${JDViz.savedSpan(ads)}, from one person's job search.`;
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
