/* The methodology page: the record card, the ads by region, and the agreement between classifier runs. */
const READING_LABEL = { collaboration_width: 'Partner teams named' };
const labelOf = field => READING_LABEL[field] || (Site.FIELDS[field] && Site.FIELDS[field].label) || field;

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
  document.getElementById('consistencyLead').textContent = `A small check ran the classifier ${check.runs} times on each of ${check.ads} ads and compared the answers. A score of 1 means every run gave the same answer.`;
  document.getElementById('consistencyTable').innerHTML = `<thead><tr><th scope="col">Reading</th><th scope="col">Agreement between runs</th><th scope="col">Ads where every run agreed</th></tr></thead><tbody>`
    + rows.map(row => `<tr><th scope="row">${Site.escapeHtml(labelOf(row.field))}</th><td>${row.mean.toFixed(2)}</td><td>${row.consistent} of ${row.of}</td></tr>`).join('') + '</tbody>';
}

Site.load(['ads', 'consistency']).then(([ads, consistency]) => {
  JDViz.init({ rows: () => ads });
  buildCoverage(ads);
  buildConsistency(consistency);
}).catch(error => Site.loadFailed(document.getElementById('main'), error));
