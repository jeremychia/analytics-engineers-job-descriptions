/* The methodology page: the record card, the ads by region, the agreement between classifier runs, and the data dictionary. */
const READING_LABEL = { collaboration_width: 'Partner teams named' };
const labelOf = field => READING_LABEL[field] || (Site.FIELDS[field] && Site.FIELDS[field].label) || field;

function buildReadings() {   // the classifier's readings and what decides each, from the same definitions the data page folds show
  document.getElementById('readingsTable').innerHTML = Object.values(Site.DEFINITIONS).filter(definition => definition.reading)
    .map(definition => `<tr><th scope="row">${Site.escapeHtml(definition.reading)}</th><td>${Site.escapeHtml(definition.values)}</td><td>${Site.escapeHtml(definition.rule)}</td></tr>`).join('');
}
buildReadings();   // needs no data, so the table is there before the ads load

function buildCoverage(ads) {
  const counts = {};
  ads.forEach(ad => { const region = ad.geo_region || 'other'; counts[region] = (counts[region] || 0) + 1; });
  const groups = Site.FIELDS.geo_macro;   // the three groups the region tests use, then everything else
  const cells = count => `<td>${Site.formatCount(count)}</td><td>${Site.percent(count, ads.length)}%</td>`;
  const body = groups.order.map(group => {
    const members = Object.entries(counts).filter(([region]) => Site.regionGroup({ geo_region: region }) === group).sort((a, b) => b[1] - a[1]);
    const total = members.reduce((sum, [, count]) => sum + count, 0);
    const head = `<tr class="region-group"><th scope="rowgroup">${Site.escapeHtml(groups.name[group])}</th>${cells(total)}</tr>`;
    const rows = members.length > 1 ? members.map(([region, count]) => `<tr><th scope="row" class="region-member">${Site.escapeHtml(Site.REGION_NAME[region] || region)}</th>${cells(count)}</tr>`).join('') : '';
    return `<tbody>${head}${rows}</tbody>`;
  }).join('');
  document.getElementById('coverageTable').innerHTML = `<thead><tr><th scope="col">Region</th><th scope="col">Ads</th><th scope="col">Share</th></tr></thead>${body}`;
}

function buildConsistency(check) {
  const rows = check.rows.slice().sort((a, b) => b.mean - a.mean);
  const rough = rows.filter(row => row.mean < Site.ROUGH_AGREEMENT);
  document.getElementById('consistencyLead').textContent = `A small check ran the classifier ${check.runs} times on each of ${check.ads} ads and compared the answers. A score of 1 means every run gave the same answer.`;
  const bars = rows.map(row => {
    const width = 100 * row.mean, inside = width >= 50, isRough = row.mean < Site.ROUGH_AGREEMENT;
    return `<div class="sv-brow${isRough ? ' sv-share-lead' : ''}"><div class="sv-blabel">${Site.escapeHtml(labelOf(row.field))}</div>`
      + `<div class="sv-btrack"><div class="sv-bfill" style="width:${width}%"></div><span class="sv-bval${inside ? ' sv-in' : ''}" style="${inside ? `right:calc(${100 - width}% + 8px)` : `left:calc(${width}% + 6px)`}">${row.mean.toFixed(2)}</span></div></div>`;
  }).join('');
  document.getElementById('consistencyChart').innerHTML = `<div class="sv-sub">Agreement between runs, from 0 to 1</div><div class="sv-bars sv-share">${bars}</div>`;
  document.getElementById('consistencyTable').innerHTML = `<thead><tr><th scope="col">Reading</th><th scope="col">Agreement between runs</th><th scope="col">Ads where every run agreed</th></tr></thead><tbody>`
    + rows.map(row => `<tr><th scope="row">${Site.escapeHtml(labelOf(row.field))}</th><td>${row.mean.toFixed(2)}</td><td>${row.consistent} of ${row.of}</td></tr>`).join('') + '</tbody>';
  const names = rough.map(row => labelOf(row.field).toLowerCase());
  document.getElementById('consistencyRough').textContent = rough.length
    ? `Treat the readings in blue as rough: ${names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0]}. They score below ${Site.ROUGH_AGREEMENT.toFixed(2)}, and every chart that uses them says so.`
    : `Every reading scores ${Site.ROUGH_AGREEMENT.toFixed(2)} or more.`;
}

function describeField(values) {   // a field's type and its values, from what the ads hold
  const present = values.filter(value => value != null && value !== '');
  const counted = list => { const tally = new Map(); list.forEach(value => tally.set(value, (tally.get(value) || 0) + 1)); return [...tally].sort((a, b) => b[1] - a[1]); };
  const shown = (pairs, limit) => pairs.slice(0, limit).map(([value, count]) => `<code>${Site.escapeHtml(value)}</code> ${Site.formatCount(count)}`).join(' · ') + (pairs.length > limit ? ` · ${pairs.length - limit} more` : '');
  if (present.every(value => typeof value === 'boolean')) return ['true or false', shown(counted(present.map(String)), 2)];
  if (present.every(value => typeof value === 'number')) {
    const sorted = present.slice().sort((a, b) => a - b);
    return ['number', `${Site.formatCount(sorted[0])} to ${Site.formatCount(sorted[sorted.length - 1])}, median ${Site.formatCount(Site.median(sorted))}`];
  }
  if (present.every(Array.isArray)) return ['list', shown(counted(present.flat()), 5)];
  const pairs = counted(present.map(String));
  return pairs.length <= 20 ? ['category', shown(pairs, 8)] : ['text', `${Site.formatCount(pairs.length)} different values`];
}
function buildDictionary(ads, themes, check) {
  const names = [...new Set(ads.flatMap(Object.keys))];
  const agreement = Object.fromEntries(check.rows.map(row => [row.field, row.mean]));
  const columns = names.map(name => [name, ads.map(ad => ad[name])]).concat([['duty_themes', ads.map(ad => themes[ad.jd_id])]]);   // duty themes sit in their own file, keyed by ad
  const body = columns.map(([name, values]) => {
    const [type, shown] = describeField(values), missing = values.filter(value => value == null || value === '').length, score = agreement[name];
    const scored = score == null ? 'not checked' : `${score.toFixed(2)}${score < Site.ROUGH_AGREEMENT ? ' (rough)' : ''}`;
    return `<tr id="field-${Site.escapeHtml(name)}"><th scope="row"><code>${Site.escapeHtml(name)}</code></th><td>${type}</td><td>${shown}</td><td>${Site.formatCount(missing)}</td><td>${scored}</td></tr>`;
  }).join('');
  document.getElementById('fieldsTable').innerHTML = '<thead><tr><th scope="col">Field</th><th scope="col">Type</th><th scope="col">Values, with the number of ads</th><th scope="col">Ads missing it</th><th scope="col">Agreement between runs</th></tr></thead>'
    + `<tbody>${body}</tbody>`;
  document.getElementById('fieldsLead').textContent = `Every field in the ads file, ${columns.length} in all, with its type, its values, how many of the ${Site.formatCount(ads.length)} ads have no value, and its agreement score where the check above measured one. Each chart names the fields it reads and links here.`;
  const openTarget = () => {   // a link from a chart opens the table at its field
    const row = location.hash.startsWith('#field-') && document.getElementById(location.hash.slice(1));
    if (!row) return;
    document.querySelectorAll('#fieldsTable .is-linked').forEach(other => other.classList.remove('is-linked'));
    row.classList.add('is-linked');   // :target misses rows built after the page loads
    document.getElementById('fieldsFold').open = true;
    row.scrollIntoView({ block: 'center', behavior: Site.scrollBehaviour() });
  };
  addEventListener('hashchange', openTarget);
  openTarget();
}

Site.load(['ads', 'consistency', 'themes']).then(([ads, consistency, themes]) => {
  JDViz.init({ rows: () => ads });
  buildCoverage(ads);
  buildConsistency(consistency);
  buildDictionary(ads, themes, consistency);
}).catch(error => Site.loadFailed(document.getElementById('main'), error));
