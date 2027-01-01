/* The story page: the headline figures, one figure per chapter from viz.js, and the stage chapter's panels from panels.js. */
renderHeroQuote(document.getElementById('heroQuote'));
(function chapterBar() {   // a reading aid only: the chapter you are in and how far through the story you are
  const chapters = [...document.querySelectorAll('.chapter[id]')].filter(section => section.querySelector('.chapter-num'));
  const start = document.querySelector('.story-figures'), end = document.getElementById('close');
  if (!chapters.length || !start || !end) return;
  const bar = Object.assign(document.createElement('div'), { className: 'chapter-bar' });
  bar.setAttribute('aria-hidden', 'true');
  bar.innerHTML = '<div class="chapter-bar-text"></div><div class="chapter-bar-track"><div class="chapter-bar-fill"></div></div>';
  document.body.append(bar);
  const text = bar.querySelector('.chapter-bar-text'), fill = bar.querySelector('.chapter-bar-fill');
  let queued = false;
  const update = () => {
    queued = false;
    const line = window.innerHeight * 0.3, top = start.getBoundingClientRect().bottom, bottom = end.getBoundingClientRect().top;
    bar.classList.toggle('chapter-bar-on', top < 0 && bottom > line);
    const current = chapters.filter(section => section.getBoundingClientRect().top < line).pop();
    if (current) text.textContent = current.querySelector('.kicker').textContent.replace(/^(\d+)/, '$1 · ') + ` (of ${chapters.length})`;
    const through = (window.scrollY + line - (start.offsetTop + start.offsetHeight)) / Math.max(1, end.offsetTop - (start.offsetTop + start.offsetHeight));
    fill.style.width = `${Math.max(0, Math.min(1, through)) * 100}%`;
  };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue);
  update();
})();
(function chapterTurns() {   // the keyboard and wheel move chapter by chapter, but only once the reader reaches a chapter's end
  const head = document.querySelector('.story-head'), figures = document.querySelector('.story-figures');
  const pages = [head, ...document.querySelectorAll('main > section.chapter')].filter(Boolean);
  if (pages.length < 2) return;
  const current = () => Math.max(0, pages.filter(page => page.getBoundingClientRect().top <= window.innerHeight * 0.3).length - 1);
  const contentEnd = page => (page === head && figures ? figures : page.lastElementChild || page).getBoundingClientRect().bottom;
  const go = page => { page.scrollIntoView({ block: 'start', behavior: Site.scrollBehaviour() }); return true; };
  Site.pageTurns({
    next: () => Boolean(pages[current() + 1]) && go(pages[current() + 1]),
    previous: () => {
      const page = pages[current()];
      if (page.getBoundingClientRect().top < -40) return go(page);   // part-way through a chapter, go back to its start first
      return Boolean(pages[current() - 1]) && go(pages[current() - 1]);
    },
    atEnd: () => Boolean(pages[current() + 1]) && contentEnd(pages[current()]) <= window.innerHeight,
    atStart: () => current() > 0 && pages[current()].getBoundingClientRect().top >= 0,
  });
})();
Site.load(['ads', 'themes', 'consistency']).then(([ads, themes, consistency]) => {
  Site.setConsistency(consistency);
  Panels.prepare(ads, themes);
  JDViz.init({ rows: () => ads, themes });
  const shares = JDViz.shares(), counts = Object.fromEntries(JDViz.figures().map(figure => [figure.key, figure.value]));
  document.querySelectorAll('[data-share]').forEach(slot => {   // a lede's share, with its 95% range
    const { count, total } = shares[slot.dataset.share], [low, high] = Site.wilsonRange(count, total);
    slot.textContent = `${Site.percent(count, total)}% (95% range ${Math.round(low)}–${Math.round(high)}%)`;
  });
  document.querySelectorAll('[data-count]').forEach(slot => { slot.textContent = counts[slot.dataset.count]; });
  const read = ads.filter(ad => themes[ad.jd_id]), tally = {};   // how many kinds of duty most ads share, from the ads whose duties were read
  read.forEach(ad => new Set(themes[ad.jd_id]).forEach(theme => { tally[theme] = (tally[theme] || 0) + 1; }));
  const ranked = Object.entries(tally).sort((a, b) => b[1] - a[1]), common = ranked.filter(([, count]) => count / read.length > 0.5);
  document.querySelectorAll('[data-duties]').forEach(slot => {
    slot.textContent = ranked.length ? `${common.length} of the ${ranked.length} kinds of duty appear in more than half of the ads. The most common, ${JDViz.themeName(ranked[0][0]).toLowerCase()}, appears in ${Site.percent(ranked[0][1], read.length)}% of them.` : '';
  });
  const panels = Object.fromEntries(Panels.relationships(ads).map(panel => [panel.id, panel]));
  const source = `Source: ${Site.formatCount(ads.length)} job ads saved ${JDViz.savedSpan(ads)}.`;
  document.querySelectorAll('[data-panel]').forEach(slot => { slot.innerHTML = Panels.renderStory(panels[slot.dataset.panel], ads, source, Site.moreLink(slot)); });
  shareFindings(ads);
  const linked = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));   // a link to one chart lands on it once the charts exist
  if (linked) linked.scrollIntoView();
}).catch(error => Site.loadFailed(document.getElementById('main'), error));
