/* The story page: the headline figures, one figure per chapter from viz.js, and the stage chapter's panels from panels.js. */
renderHeroQuote(document.getElementById('heroQuote'));
Site.load(['ads', 'themes']).then(([ads, themes]) => {
  Panels.prepare(ads, themes);
  JDViz.init({ rows: () => ads, themes });
  const panels = Object.fromEntries(Panels.relationships(ads).map(panel => [panel.id, panel]));
  const source = `Source: ${Site.formatCount(ads.length)} job ads saved ${JDViz.savedSpan(ads)}.`;
  document.querySelectorAll('[data-panel]').forEach(slot => { slot.innerHTML = Panels.renderStory(panels[slot.dataset.panel], ads, source); });
  document.querySelectorAll('[data-takeaway]').forEach(link => { const panel = panels[link.dataset.takeaway]; link.innerHTML = panel.headline ? panel.headline() : panel.takeaway; });
}).catch(error => Site.loadFailed(document.getElementById('main'), error));
