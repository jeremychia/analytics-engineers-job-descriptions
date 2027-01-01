/* The data page: every chart and test, one theme per tab, under a role and a region filter.
   Cards come from viz.js and panels from panels.js; this file draws the tool, salary, duty-pair, explorer and lookup charts, and runs the tabs. */
let ALL_DATA = [], activeData = [];
let sortedTools = [];

const KEYWORDS = {
  velocity_vs_rigour: { rigour: ['TDD','CI/CD','production-grade','mocking','performance profiling','compliance','audit','meticulous','controlled','test coverage','regression','quality gate'], velocity: ['move fast','bias for action','agile','iterate','pragmatic','ship','fast-paced','rapid'] },
  jd_authorship: { hiring_manager: ['StarRocks','SparkSQL','PySpark','incremental models','Data Mesh','medallion','1B rows','multi-terabyte','dbt','Airflow','Spark','Kafka'], recruiter: ['collaborate','communication skills','team player','stakeholder','passionate','motivated','dynamic'] },
  greenfield_vs_fix: { greenfield: ['build','establish','define','create from scratch','first analytics hire','design','from the ground up','greenfield','new'], fix_scale: ['improve','scale','maintain','modernise','modernize','optimise','optimize','inherited','migrate','refactor','technical debt','stabilise'] },
  data_team_maturity: { early: ['first','solo','only data','from scratch','from zero','no existing','build out'], mid: ['mentor','junior','lead a team','small team','growing team'], mature: ['Staff','Principal','cross-squad','cross-functional','engineering ladder','multiple teams','architecture'] },
  stakeholder_orientation: { commercial: ['sales','GTM','go-to-market','revenue','customer success','commercial','partnerships','pipeline','win rate','churn'], product: ['product','experiment','A/B','funnel','feature','user behaviour','growth','activation'], internal_data: ['data platform','self-serve','data consumers','analytics infrastructure','modelling layer','data team'], finance: ['FP&A','P&L','financial reporting','forecast','budget','audit','controllership','board'] },
  autonomy_level: { strategic: ['define','establish','own','shape','lead','drive','determine','architect','you will define','set the strategy','build the roadmap'], execution: ['support','assist','deliver','help','contribute to','work alongside','deliver against'] },
};

function highlightKeywords(text, dataKey, segmentKey) {
  const kws = (KEYWORDS[dataKey] || {})[segmentKey] || [];
  if (!kws.length) return text;
  const sorted = [...kws].sort((a, b) => b.length - a.length);
  const regex = new RegExp(`(${sorted.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
  return text.replace(regex, '<mark class="kw-highlight">$1</mark>');
}

// ── Stats strip ──
function buildStats(data) {
  const share = test => Site.percentWhere(data, test);
  const rigourPct = share(d => d.velocity_vs_rigour === 'rigour');
  const hmPct     = share(d => d.jd_authorship === 'hiring_manager');
  const highPct   = share(d => d.domain_risk === 'high');
  const dbtPct    = share(d => Site.isTrue(d.has_dbt));
  const midPct    = share(d => d.data_team_maturity === 'mid');
  const internalPct = share(d => d.stakeholder_orientation === 'internal_data');
  const langGatePct = share(d => d.language_gate_type === 'hard');
  document.getElementById('statsRow').innerHTML = [
    { num: rigourPct+'%',   label: 'Stress rigour over speed' },
    { num: hmPct+'%',       label: 'Written by the hiring manager' },
    { num: midPct+'%',      label: 'Mid-stage teams' },
    { num: internalPct+'%', label: 'Serve the data team' },
    { num: highPct+'%',     label: 'High-risk domain' },
    { num: dbtPct+'%',      label: 'Name dbt' },
    { num: langGatePct+'%', label: 'Require another language' },
  ].map(s => `<div class="stat-cell"><div class="stat-num">${s.num}</div><div class="stat-label">${s.label}</div></div>`).join('');
}

// ── Explorer: one square per ad in a grid of domain risk against the chosen measure ──
const RISK_TIERS = [['high', 'High risk'], ['moderate', 'Moderate'], ['low', 'Low risk']];
let explorerAds = [];

function explorerColumn(ad, xKey) {   // the column an ad falls in, or null when it has no value
  if (xKey === 'salary_mid') {
    if (!(ad.salary_min && ad.salary_max && ad.salary_currency === 'EUR' && ad.salary_period === 'annual')) return null;
    const midpoint = (parseFloat(ad.salary_min) + parseFloat(ad.salary_max)) / 2;
    return Math.min(Math.max(Math.floor(midpoint / 20000), 2), 7);   // steps of €20k, from under €60k to €140k and over
  }
  const width = parseFloat(ad.collaboration_width);
  return Number.isFinite(width) ? Math.min(width, 8) : null;   // 8 means eight or more
}

function explorerColumnName(column, xKey) {
  if (xKey === 'salary_mid') return column === 2 ? 'under €60k' : column === 7 ? '€140k+' : `€${column * 20}k`;
  return column === 8 ? '8+' : String(column);
}

function buildScatter(data) {
  const xKey = document.getElementById('xAxis').value;
  const colKey = document.getElementById('colourBy').value;
  const { colour: colMap, name: labMap, order } = Site.FIELDS[colKey];
  const rank = value => { const position = order.indexOf(value); return position < 0 ? order.length : position; };
  const placed = data
    .map(ad => ({ ad, column: explorerColumn(ad, xKey) }))
    .filter(entry => entry.column !== null && RISK_TIERS.some(([tier]) => tier === entry.ad.domain_risk));
  const columns = xKey === 'salary_mid' ? [2, 3, 4, 5, 6, 7] : [0, 1, 2, 3, 4, 5, 6, 7, 8];
  explorerAds = [];
  const cell = (tier, column) => {
    const ads = placed.filter(entry => entry.ad.domain_risk === tier && entry.column === column).map(entry => entry.ad)
      .sort((a, b) => rank(a[colKey]) - rank(b[colKey]));
    const squares = ads.map(ad => { explorerAds.push(ad); return `<i data-ad="${explorerAds.length - 1}" style="background:${colMap[ad[colKey]] || Site.COLOUR.light}"></i>`; }).join('');
    return `<div class="unit-cell"><span class="unit-n">${ads.length || ''}</span><div class="unit-squares">${squares}</div></div>`;
  };
  document.getElementById('scatterTitle').textContent = `${xKey === 'salary_mid' ? 'Salary midpoint' : 'Partner teams named'}, against domain risk`;
  const grid = document.getElementById('scatterChart');
  grid.style.setProperty('--columns', columns.length);
  grid.innerHTML = RISK_TIERS.map(([tier, label]) => `<div class="unit-row-label">${label}</div>${columns.map(column => cell(tier, column)).join('')}`).join('')
    + `<div></div>${columns.map(column => `<div class="unit-x">${explorerColumnName(column, xKey)}</div>`).join('')}`
    + `<div></div><div class="unit-axis-title" style="grid-column: span ${columns.length}">${xKey === 'salary_mid' ? 'Salary midpoint, euros a year' : 'Partner teams named'}</div>`;

  const tierCounts = RISK_TIERS.map(([tier, label]) => {
    const inTier = placed.filter(entry => entry.ad.domain_risk === tier);
    const byValue = order.map(value => [labMap[value] || value, inTier.filter(entry => entry.ad[colKey] === value).length]).filter(([, count]) => count);
    return inTier.length ? `${label.toLowerCase()}: ${byValue.map(([name, count]) => `${count} ${name}`).join(', ')}` : '';
  }).filter(Boolean);
  document.getElementById('scatterSummary').textContent = `${Site.formatCount(placed.length)} ads placed. ${tierCounts.join('. ')}.`;
  const shown = order.filter(value => placed.some(entry => entry.ad[colKey] === value));
  document.getElementById('scatterLegend').innerHTML = Site.legend(shown.map(value => [labMap[value] || value, colMap[value] || Site.COLOUR.light]));
}

function explorerTip(event) {   // the words that placed the ad under the pointer
  const square = event.target.closest('[data-ad]');
  if (!square) { Site.hideTip(); return; }
  const ad = explorerAds[square.dataset.ad], evidence = ad.evidence || {};
  Site.showTip(`
    <div class="tt-company">${Site.escapeHtml(ad.company)}</div>
    <div class="tt-role">${Site.escapeHtml(ad.role)}</div>
    <div class="tt-field"><div class="tt-label">Seniority</div><div class="tt-quote">${Site.escapeHtml(Site.FIELDS.seniority.name[ad.seniority] || ad.seniority || '—')}</div></div>
    <div class="tt-field"><div class="tt-label">Autonomy</div><div class="tt-quote">${Site.escapeHtml(Site.FIELDS.autonomy_level.name[ad.autonomy_level] || ad.autonomy_level || '—')}</div></div>
    <div class="tt-field"><div class="tt-label">Domain risk</div><div class="tt-quote">${Site.escapeHtml(evidence.domain_risk || '—')}</div></div>
    <div class="tt-field"><div class="tt-label">Rigour signal</div><div class="tt-quote">${Site.escapeHtml(evidence.velocity_vs_rigour || '—')}</div></div>`, event.clientX, event.clientY);
}

// ── Orientation (compact single-dim reference) ──
function buildOrientation() {   // one reading as ranked bars; each bar is a button that lists the ads behind it
  const dataKey = document.getElementById('orientationDim').value;
  const { name: labMap, order } = Site.FIELDS[dataKey];
  const counts = {};
  activeData.forEach(ad => { const value = ad[dataKey]; if (value) counts[value] = (counts[value] || 0) + 1; });
  const keys = order.filter(value => counts[value]).sort((a, b) => counts[b] - counts[a]);
  const n = keys.reduce((sum, value) => sum + counts[value], 0);
  const top = keys.length ? counts[keys[0]] : 1;

  const [low, high] = keys.length ? Site.wilsonRange(counts[keys[0]], n) : [0, 0], moe = Math.round((high - low) / 2);
  document.getElementById('orientationHeadline').textContent = keys.length
    ? `${Site.formatCount(n)} ads. The most common answer is ${labMap[keys[0]] || keys[0]}, at ${Math.round(counts[keys[0]] / n * 100)}% (give or take ${moe} points, 95% confidence). Pick a bar to see the ads.`
    : 'No ads under these filters give this reading.';
  document.getElementById('orientationTabs').innerHTML = keys.map(value => `
    <button type="button" class="orient-bar" data-key="${value}" aria-pressed="false">
      <span class="orient-label">${Site.escapeHtml(labMap[value] || value)}</span>
      <span class="orient-track"><span class="orient-fill" style="width:${(100 * counts[value] / top).toFixed(1)}%"></span></span>
      <span class="orient-n">${Math.round(100 * counts[value] / n)}%<small>${Site.formatCount(counts[value])} ads</small></span>
    </button>`).join('');
  document.querySelectorAll('#orientationTabs .orient-bar').forEach(bar => bar.addEventListener('click', () => selectOrientation(dataKey, bar.dataset.key)));
  if (keys.length) selectOrientation(dataKey, keys[0]);
  else document.getElementById('orientationList').innerHTML = '';
}

function selectOrientation(dataKey, key) {
  document.querySelectorAll('#orientationTabs button').forEach(bar => bar.setAttribute('aria-pressed', String(bar.dataset.key === key)));
  const data = activeData.filter(d => d[dataKey] === key);
  const container = document.getElementById('orientationList');
  if (!data.length) { container.innerHTML = '<div class="empty-state">No roles in this segment.</div>'; return; }
  container.innerHTML = data.map(d => {
    const ev = d.evidence || {};
    const rawQuote = ev[dataKey] || '';
    const quote = rawQuote ? highlightKeywords(Site.escapeHtml(rawQuote), dataKey, key) : '';
    return `<div class="company-card">
      <div class="cc-header"><span class="cc-company">${Site.escapeHtml(d.company)}</span><span class="cc-role">${Site.escapeHtml(d.role)}</span></div>
      ${quote ? `<div class="cc-quote">${quote}</div>` : ''}
    </div>`;
  }).join('');
}

// ── Tool chart ──
const TOOLS = [
  {key:'has_sql',label:'SQL',group:'Core'},{key:'has_dbt',label:'dbt',group:'Core'},{key:'has_python',label:'Python',group:'Core'},{key:'has_dbt_cloud',label:'dbt Cloud',group:'Core'},
  {key:'has_snowflake',label:'Snowflake',group:'Warehouse'},{key:'has_databricks',label:'Databricks',group:'Warehouse'},
  {key:'has_bigquery',label:'BigQuery',group:'Warehouse'},{key:'has_redshift',label:'Redshift',group:'Warehouse'},
  {key:'has_fabric_synapse',label:'Fabric / Synapse',group:'Warehouse'},{key:'has_postgres',label:'Postgres',group:'Warehouse'},
  {key:'has_looker',label:'Looker',group:'BI'},{key:'has_tableau',label:'Tableau',group:'BI'},{key:'has_power_bi',label:'Power BI',group:'BI'},{key:'has_metabase',label:'Metabase',group:'BI'},
  {key:'has_airflow',label:'Airflow',group:'Orchestration'},{key:'has_dagster',label:'Dagster',group:'Orchestration'},{key:'has_prefect',label:'Prefect',group:'Orchestration'},
  {key:'has_spark',label:'Spark',group:'Compute'},{key:'has_glue',label:'AWS Glue',group:'Compute'},
  {key:'has_fivetran',label:'Fivetran',group:'Ingestion'},{key:'has_airbyte',label:'Airbyte',group:'Ingestion'},
  {key:'has_kafka',label:'Kafka',group:'Streaming'},{key:'has_terraform',label:'Terraform',group:'Infra'},
  {key:'has_great_expectations',label:'Great Expectations',group:'Quality'},{key:'has_soda',label:'Soda',group:'Quality'},
  // keyword-derived at compile time (scripts/tool_mentions.py), not classifier-coded
  {key:'has_version_control',label:'Version control',group:'Practice'},{key:'has_ci_cd',label:'CI/CD',group:'Practice'},{key:'has_semantic_layer',label:'Semantic layer',group:'Practice'},
  {key:'has_lightdash',label:'Lightdash',group:'BI'},
  {key:'has_aws',label:'AWS',group:'Cloud'},{key:'has_azure',label:'Azure',group:'Cloud'},{key:'has_gcp',label:'GCP',group:'Cloud'},
];

function buildToolCompanyList(tool) {
  const yes = activeData.filter(d => Site.isTrue(d[tool.key]));
  document.getElementById('toolPanelTitle').textContent = tool.label;
  document.getElementById('toolPanelCount').textContent = `${yes.length} of ${activeData.length} roles (${tool.pct}%)`;
  document.getElementById('toolCompanyList').innerHTML = yes.length
    ? yes.map(d => `<div class="company-card"><div class="cc-header"><span class="cc-company">${Site.escapeHtml(d.company)}</span><span class="cc-role">${Site.escapeHtml(d.role)}</span></div></div>`).join('')
    : '<div class="empty-state">None in current filter.</div>';
  const panel = document.getElementById('toolCompanyPanel');
  panel.style.display = 'block';
  panel.focus();
}

const TOOL_GROUP_ORDER = ['Core','Warehouse','Cloud','BI','Ingestion','Orchestration','Compute','Streaming','Quality','Practice','Infra'];

function buildToolChart(data) {
  const n = data.length||1;
  sortedTools = TOOLS.map(t=>({...t,pct:Math.round(data.filter(d=>String(d[t.key]).toLowerCase()==='true').length/n*100)}));
  document.getElementById('toolCompanyPanel').style.display = 'none';
  const shareOf = key => sortedTools.find(t => t.key === key)?.pct ?? 0;
  const names = (ad, key) => String(ad[key]).toLowerCase() === 'true';
  const withoutDbt = data.filter(ad => !names(ad, 'has_dbt'));
  const otherStack = Site.percentWhere(withoutDbt, ad => ['has_databricks', 'has_bigquery', 'has_spark'].some(key => names(ad, key)));
  document.getElementById('stackBody').innerHTML =
    `SQL is named in ${shareOf('has_sql')}% of ads, Python in ${shareOf('has_python')}% and dbt in ${shareOf('has_dbt')}%. <strong>dbt is common, but not universal.</strong> Of the ads that don't name dbt, ${otherStack}% name Databricks, BigQuery or Spark. Naming a tool is not the same as requiring it.`;

  const byGroup = {};
  sortedTools.forEach(t => { (byGroup[t.group] = byGroup[t.group] || []).push(t); });
  Object.values(byGroup).forEach(list => list.sort((a,b) => b.pct - a.pct));

  const groupsHtml = TOOL_GROUP_ORDER.filter(g => byGroup[g]).map(g => {
    const rows = byGroup[g].map(t => `
      <button type="button" class="tool-row" data-key="${t.key}">
        <span class="tool-row-label">${t.label}</span>
        <span class="tool-row-track"><span class="tool-row-fill" style="width:${Math.max(t.pct,2)}%"></span></span>
        <span class="tool-row-n">${t.pct}%<span class="sr-only"> of roles. Show the companies</span></span>
      </button>`).join('');
    return `<div class="tool-group"><div class="tool-group-title">${g}</div>${rows}</div>`;
  }).join('');
  const wrap = document.getElementById('toolGroups');
  wrap.innerHTML = groupsHtml;
  wrap.querySelectorAll('.tool-row').forEach(row => {
    row.addEventListener('click', () => {
      const tool = sortedTools.find(t => t.key === row.dataset.key);
      if (tool) buildToolCompanyList(tool);
    });
  });
}

// ── Salary: dumbbell of annual ranges, grouped by currency ──
// Restricted to salary_period === 'annual' — the corpus also has monthly-quoted
// figures (Dutch/German market convention) and figures with no period stated at all;
// mixing either into this chart would silently distort the scale (see 2026-08-01 audit,
// which also removed 4 salary values found to have no basis in their own JD's archived
// text — this chart only ever reflects extracted, not estimated, figures).
const SALARY_CUR_COLOR = { EUR: '#3d4452', GBP: '#0891b2', USD: '#1d4ed8', JPY: '#9ca3af' };
const SALARY_CUR_SYM   = { EUR: '€', GBP: '£', USD: '$', JPY: '¥' };
function salaryFmt(n) { return Math.round(n/1000) + 'k'; }

function buildSalary(data) {
  const annual = data.filter(d => d.salary_period === 'annual' && d.salary_min && d.salary_max);
  const n = annual.length;
  const nAll = data.filter(d => d.salary_min && d.salary_max).length;
  document.getElementById('salaryBody').innerHTML =
    `${nAll} of ${data.length} filtered postings named a salary at all — most in this market state none. Sample skews EU/UK; companies willing to disclose are not necessarily representative of the market overall. The summary below uses all ${nAll}; the sections beneath it show the individual postings, extracted-only or converted/estimated.`;
  document.getElementById('salaryCaveat').innerHTML = n < 5
    ? `Too few filtered postings (n=${n}) with an explicitly stated annual range to chart meaningfully — widen the role filter above.`
    : `n=${n} postings stated an explicit annual range (${nAll - n} more stated a monthly figure or a number with no period at all, excluded here to avoid mixing scales). Each line is one posting's own stated min–max; nothing in this chart is inferred or averaged.`;

  const wrap = document.getElementById('salaryChart');
  if (n < 5) { wrap.innerHTML = ''; return; }

  const byCurrency = {};
  annual.forEach(d => { (byCurrency[d.salary_currency] = byCurrency[d.salary_currency] || []).push(d); });
  const currencies = Object.keys(byCurrency).sort((a,b) => byCurrency[b].length - byCurrency[a].length);

  const legendHtml = currencies.map(cur => `
    <div class="legend-item"><div class="legend-dot" style="background:${SALARY_CUR_COLOR[cur]||'#9ca3af'}"></div>${cur} (n=${byCurrency[cur].length})</div>`).join('');

  const groupsHtml = currencies.map(cur => {
    const rows = byCurrency[cur].slice().sort((a,b) => (parseFloat(a.salary_min)+parseFloat(a.salary_max)) - (parseFloat(b.salary_min)+parseFloat(b.salary_max)));
    const vals = rows.flatMap(d => [parseFloat(d.salary_min), parseFloat(d.salary_max)]);
    const lo = Math.min(...vals), hi = Math.max(...vals);
    const pad = (hi - lo) * 0.08 || 1;
    const axisMin = Math.max(0, lo - pad), axisMax = hi + pad;
    const pct = v => ((v - axisMin) / (axisMax - axisMin)) * 100;
    const color = SALARY_CUR_COLOR[cur] || '#9ca3af';
    const sym = SALARY_CUR_SYM[cur] || '';

    const rowsHtml = rows.map(d => {
      const x1 = pct(parseFloat(d.salary_min)), x2 = pct(parseFloat(d.salary_max));
      return `
      <div class="salary-row" data-jd="${d.jd_id}">
        <div class="salary-row-label"><b>${Site.escapeHtml(d.company)}</b>${Site.FIELDS.seniority.name[d.seniority]||d.seniority||''}</div>
        <div class="salary-row-track">
          <div class="salary-range-line" style="left:${x1}%;width:${Math.max(x2-x1,0.5)}%;background:${color}"></div>
          <div class="salary-range-dot" style="left:${x1}%;background:${color}"></div>
          <div class="salary-range-dot" style="left:${x2}%;background:${color}"></div>
          <div class="salary-range-value" style="left:${x2}%">${sym}${salaryFmt(d.salary_min)}–${sym}${salaryFmt(d.salary_max)}</div>
        </div>
      </div>`;
    }).join('');

    return `
      <div class="salary-group">
        <div class="salary-group-title">${cur} — annual (n=${rows.length})</div>
        ${rowsHtml}
        <div class="salary-axis-ticks">
          <div class="salary-axis-spacer"></div>
          <div class="salary-axis-inner">
            <span class="salary-tick" style="left:0%">${sym}${salaryFmt(axisMin)}</span>
            <span class="salary-tick" style="left:50%;transform:translateX(-50%)">${sym}${salaryFmt((axisMin+axisMax)/2)}</span>
            <span class="salary-tick" style="left:100%;transform:translateX(-100%)">${sym}${salaryFmt(axisMax)}</span>
          </div>
        </div>
      </div>`;
  }).join('');

  wrap.innerHTML = `<div class="salary-legend">${legendHtml}</div>${groupsHtml}`;

  wrap.querySelectorAll('.salary-row').forEach(row => {
    const rec = annual.find(d => d.jd_id === row.dataset.jd);
    if (!rec) return;
    row.addEventListener('mousemove', e => {
      const sym = SALARY_CUR_SYM[rec.salary_currency] || '';
      Site.showTip(`
        <div class="tt-company">${Site.escapeHtml(rec.company)}</div>
        <div class="tt-role">${Site.escapeHtml(rec.role)}</div>
        <div class="tt-field"><div class="tt-label">Range</div><div class="tt-quote">${sym}${Number(rec.salary_min).toLocaleString()}–${sym}${Number(rec.salary_max).toLocaleString()} ${rec.salary_currency} / year</div></div>
        <div class="tt-field"><div class="tt-label">Seniority</div><div class="tt-quote">${Site.FIELDS.seniority.name[rec.seniority]||rec.seniority||'—'}</div></div>`, e.clientX, e.clientY);
    });
    row.addEventListener('mouseleave', Site.hideTip);
  });
}

// ── Salary (estimated): normalizes every disclosed figure to EUR/annual ──
// This is a DIFFERENT, deliberately separate view from buildSalary() above.
// buildSalary() only ever plots extracted figures (salary_period === 'annual',
// stated explicitly in the source JD) — that discipline exists because a prior
// audit found fabricated/cross-contaminated salary values and inferred-from-
// magnitude periods had silently corrupted an earlier version of this chart
// (see analysis git history, "fix(data): correct fabricated/mislabeled salary
// data"). This view knowingly reintroduces estimation — fixed FX rates, and a
// magnitude+region heuristic for the ~40% of records with no stated period —
// to answer "what's the market actually paying" at a usable sample size. Every
// inferred cell is flagged inline (row marker + tooltip breakdown) precisely
// so this estimated view is never mistaken for the extraction-only one above it.
const SALARY_FX_TO_EUR = { EUR: 1.0, GBP: 1.17, USD: 0.92, PLN: 0.23, JPY: 0.0061, VND: 0.000038 };
// Below this EUR-equivalent monthly-scale threshold, a no-period figure reads as
// a monthly wage (matches this corpus's real monthly range, e.g. Dutch/German
// listings quoting €2,000–€8,000/month); above it, annual. Applied per-currency
// after FX conversion so it isn't distorted by any single currency's raw scale.
const SALARY_INFERENCE_THRESHOLD_EUR = 12000;

function estimateSalaryEUR(d) {
  const cur = d.salary_currency;
  const fx = SALARY_FX_TO_EUR[cur];
  if (!fx || !d.salary_min) return null;
  let period = d.salary_period;
  let periodInferred = false;
  if (period !== 'annual' && period !== 'monthly') {
    const loEur = parseFloat(d.salary_min) * fx;
    period = loEur < SALARY_INFERENCE_THRESHOLD_EUR ? 'monthly' : 'annual';
    periodInferred = true;
  }
  const mult = period === 'monthly' ? 12 : 1;
  const lo = Math.round(parseFloat(d.salary_min) * fx * mult);
  const hi = Math.round((parseFloat(d.salary_max) || parseFloat(d.salary_min)) * fx * mult);
  return { lo, hi, mid: (lo + hi) / 2, period, periodInferred, currencyConverted: cur !== 'EUR' };
}

function buildSalaryEstimated(data) {
  const withSalary = data.filter(d => d.salary_min && d.salary_currency && SALARY_FX_TO_EUR[d.salary_currency]);
  const est = withSalary.map(d => ({ d, e: estimateSalaryEUR(d) })).filter(x => x.e);
  const n = est.length;
  const nExcluded = data.filter(d => d.salary_min).length - n;

  document.getElementById('salaryEstCaveat').innerHTML = n < 5
    ? `Only ${n} ads match these filters, too few to chart. Widen the role filter above.`
    : `${n} ads, converted to euros a year${nExcluded ? `. ${nExcluded} more stated pay in a currency this page has no rate for, so they are left out` : ''}. <b style="color:#92400e">${est.filter(x=>x.e.periodInferred).length} of ${n}</b> didn't say whether pay is monthly or yearly. For those, the period was guessed from the size of the figure in euros (below ${(SALARY_INFERENCE_THRESHOLD_EUR/1000)}k counts as monthly, the range where these ads really quote monthly pay), not read from the ad. Exchange rates are fixed examples, not the rate on the day the ad was posted. Read this chart as the rough shape of the market, not as exact pay for any one ad.`;

  const wrap = document.getElementById('salaryEstChart');
  if (n < 5) { wrap.innerHTML = ''; return; }

  const rows = est.slice().sort((a, b) => a.e.mid - b.e.mid);
  const vals = rows.flatMap(x => [x.e.lo, x.e.hi]);
  const lo = Math.min(...vals), hi = Math.max(...vals);
  const pad = (hi - lo) * 0.05 || 1;
  const axisMin = Math.max(0, lo - pad), axisMax = hi + pad;
  const pct = v => ((v - axisMin) / (axisMax - axisMin)) * 100;

  const inferredCount = rows.filter(x => x.e.periodInferred).length;
  const legendHtml = `
    <div class="legend-item"><div class="legend-dot" style="background:#3d4452"></div>Stated period (n=${n - inferredCount})</div>
    <div class="legend-item"><div class="legend-dot inferred"></div>Inferred period * (n=${inferredCount})</div>`;

  const rowsHtml = rows.map(({ d, e }) => {
    const x1 = pct(e.lo), x2 = pct(e.hi);
    const color = e.periodInferred ? '#d97706' : '#3d4452';
    return `
      <div class="salary-row${e.periodInferred ? ' inferred' : ''}" data-jd="${d.jd_id}">
        <div class="salary-row-label"><b>${Site.escapeHtml(d.company)}</b>${Site.FIELDS.seniority.name[d.seniority]||d.seniority||''}</div>
        <div class="salary-row-track">
          <div class="salary-range-line" style="left:${x1}%;width:${Math.max(x2-x1,0.5)}%;background:${color}${e.periodInferred?';opacity:0.75':''}"></div>
          <div class="salary-range-dot" style="left:${x1}%;background:${color}"></div>
          <div class="salary-range-dot" style="left:${x2}%;background:${color}"></div>
          <div class="salary-range-value" style="left:${x2}%">€${salaryFmt(e.lo)}–€${salaryFmt(e.hi)}</div>
        </div>
      </div>`;
  }).join('');

  wrap.innerHTML = `<div class="salary-est-legend">${legendHtml}</div>
    <div class="salary-group">
      ${rowsHtml}
      <div class="salary-axis-ticks">
        <div class="salary-axis-spacer"></div>
        <div class="salary-axis-inner">
          <span class="salary-tick" style="left:0%">€${salaryFmt(axisMin)}</span>
          <span class="salary-tick" style="left:50%;transform:translateX(-50%)">€${salaryFmt((axisMin+axisMax)/2)}</span>
          <span class="salary-tick" style="left:100%;transform:translateX(-100%)">€${salaryFmt(axisMax)}</span>
        </div>
      </div>
    </div>`;

  wrap.querySelectorAll('.salary-row').forEach(row => {
    const rec = rows.find(x => x.d.jd_id === row.dataset.jd);
    if (!rec) return;
    const { d, e } = rec;
    row.addEventListener('mousemove', ev => {
      const assumptions = [];
      if (e.currencyConverted) assumptions.push(`Converted ${d.salary_currency} → EUR at a fixed illustrative rate`);
      if (e.periodInferred) assumptions.push(`No period stated — inferred <b>${e.period}</b> from magnitude`);
      else assumptions.push(`Period stated as <b>${e.period}</b> in the ad`);
      Site.showTip(`
        <div class="tt-company">${Site.escapeHtml(d.company)}</div>
        <div class="tt-role">${Site.escapeHtml(d.role)}</div>
        <div class="tt-field"><div class="tt-label">Original</div><div class="tt-quote">${Number(d.salary_min).toLocaleString()}–${Number(d.salary_max||d.salary_min).toLocaleString()} ${d.salary_currency}${d.salary_period ? ' / '+d.salary_period : ''}</div></div>
        <div class="tt-field"><div class="tt-label">Estimated EUR/annual</div><div class="tt-quote">€${e.lo.toLocaleString()}–€${e.hi.toLocaleString()}</div></div>
        <div class="tt-field"><div class="tt-label">Assumptions</div><div class="tt-quote">${assumptions.join('<br>')}</div></div>
        <div class="tt-field"><div class="tt-label">Seniority</div><div class="tt-quote">${Site.FIELDS.seniority.name[d.seniority]||d.seniority||'—'}</div></div>`, ev.clientX, ev.clientY);
    });
    row.addEventListener('mouseleave', Site.hideTip);
  });

  buildSalaryEstSeniority(est);
}

const SENIORITY_ORDER = ['junior', 'mid', 'senior', 'staff', 'lead', 'manager'];
function buildSalaryEstSeniority(est) {
  document.getElementById('salaryEstSenioritySub').textContent =
    `Median of each posting's EUR/annual-equivalent midpoint, grouped by title band. The bar spans the observed min–max within that band, and n is shown per band`;
  const bySen = {};
  est.forEach(({ d, e }) => { (bySen[d.seniority] = bySen[d.seniority] || []).push(e.mid); });
  const allMids = est.map(x => x.e.mid);
  const axisMin = 0, axisMax = Math.max(...allMids) * 1.05;
  const pct = v => (v / axisMax) * 100;

  const rowsHtml = SENIORITY_ORDER.filter(s => bySen[s] && bySen[s].length).map(s => {
    const vals = bySen[s].slice().sort((a,b) => a-b);
    const m = vals.length;
    const median = m % 2 ? vals[(m-1)/2] : (vals[m/2-1]+vals[m/2])/2;
    const lo = vals[0], hi = vals[m-1];
    return `
      <div class="senior-sal-row">
        <div class="senior-sal-label">${Site.FIELDS.seniority.name[s]||s} <span style="color:var(--muted);font-weight:500">n=${m}</span></div>
        <div class="senior-sal-track">
          <div class="senior-sal-range" style="left:${pct(lo)}%;width:${Math.max(pct(hi)-pct(lo),0.5)}%"></div>
          <div class="senior-sal-median" style="left:${pct(median)}%"></div>
        </div>
        <div class="senior-sal-value">€${salaryFmt(median)}</div>
      </div>`;
  }).join('');
  document.getElementById('salaryEstSeniority').innerHTML = rowsHtml || `<p style="font-size:var(--t-sm);color:var(--muted)">Not enough records per band to summarize.</p>`;
}

// ── Responsibility taxonomy: theme prevalence + co-occurrence (lift) ──
// Lift(A,B) = P(A and B) / (P(A) * P(B)) — how much more (or less) often two themes
// co-occur than you'd expect if a JD's responsibilities were assembled from each theme
// independently. Lift alone rewards rare-pair coincidences with tiny support, so pairs
// are also required to clear a minimum joint count (RT_COOC_MIN_N) before ranking.
const RT_COOC_MIN_N = 8;

function buildResponsibilityTaxonomy(data) {
  const withTheme = data.filter(d => Panels.RT_THEME_ORDER.some(t => d[Panels.RT_THEME_FIELDS[t]] !== undefined));
  document.getElementById('rtN').textContent = Site.formatCount(withTheme.length);

  // Co-occurrence: for every theme pair, P(A), P(B), P(A&B), lift.
  const pairs = [];
  for (let i = 0; i < Panels.RT_THEME_ORDER.length; i++) {
    for (let j = i + 1; j < Panels.RT_THEME_ORDER.length; j++) {
      const [tA, tB] = [Panels.RT_THEME_ORDER[i], Panels.RT_THEME_ORDER[j]];
      const [fA, fB] = [Panels.RT_THEME_FIELDS[tA], Panels.RT_THEME_FIELDS[tB]];
      const both = withTheme.filter(d => d[fA] !== undefined && d[fB] !== undefined);
      const nb = both.length;
      if (nb < 20) continue; // too few JDs coded on both themes' underlying dims to trust a rate
      const pA = both.filter(d => d[fA] === 'yes').length / nb;
      const pB = both.filter(d => d[fB] === 'yes').length / nb;
      const nAB = both.filter(d => d[fA] === 'yes' && d[fB] === 'yes').length;
      const pAB = nAB / nb;
      if (nAB < RT_COOC_MIN_N || pA === 0 || pB === 0) continue;
      const lift = pAB / (pA * pB);
      pairs.push({ tA, tB, lift, nAB, nb, pAB: Math.round(pAB * 100) });
    }
  }
  pairs.sort((a, b) => b.lift - a.lift || b.nAB - a.nAB);

  const list = document.getElementById('rtCoocList');
  if (!pairs.length) {
    list.innerHTML = `<p style="font-size:var(--t-sm);color:var(--muted)">Too few ads under this filter list both duties to show which go together.</p>`;
    return;
  }
  const top = pairs.slice(0, 12);
  list.innerHTML = top.map(p => `
    <div class="rt-cooc-row">
      <div class="rt-cooc-pair">${JDViz.themeName(p.tA)}<br><span>+ ${JDViz.themeName(p.tB)}</span></div>
      <div class="rt-cooc-stat"><span class="rt-cooc-lift">${p.lift.toFixed(2)}×</span> lift<br>${p.pAB}% together (n=${p.nAB})</div>
    </div>
  `).join('');
}

// ── Panels and null results, grouped under their theme's sub-headings ──
function buildPanels(data) {
  const panels = Panels.relationships(data), cards = Panels.nulls(data);
  document.querySelectorAll('[data-panels]').forEach(slot => {
    const mine = panels.filter(panel => panel.theme === slot.dataset.panels);
    const groups = [...new Set(mine.map(panel => panel.group))];
    slot.innerHTML = groups.map(group => `<h3 class="theme-sub">${group}</h3><div class="rel-grid">${mine.filter(panel => panel.group === group).map(panel => Panels.renderFull(panel, data)).join('')}</div>`).join('');
  });
  document.querySelectorAll('[data-nulls]').forEach(slot => {
    slot.innerHTML = cards.filter(card => card.theme === slot.dataset.nulls).map(Panels.renderNull).join('');
  });
  document.querySelectorAll('[data-overlap-note]').forEach(slot => { slot.innerHTML = Panels.overlapNote(data); });
}

// ── Filters: role and region, shared by every tab ──
function inRegion(d, region) {
  if (region === 'all') return true;
  if (region === 'europe') return Site.EUROPE_REGIONS.has(d.geo_region);
  return (d.geo_region || 'other') === region;
}
function buildRegionOptions() {
  const counts = {};
  ALL_DATA.forEach(d => { const r = d.geo_region || 'other'; counts[r] = (counts[r] || 0) + 1; });
  const europe = ALL_DATA.filter(d => Site.EUROPE_REGIONS.has(d.geo_region)).length;
  document.getElementById('filterRegion').innerHTML = [['all', `All regions (${ALL_DATA.length})`], ['europe', `Europe, all (${europe})`],
    ...Object.keys(counts).sort((a, b) => counts[b] - counts[a]).map(r => [r, `${Site.REGION_NAME[r] || r} (${counts[r]})`])]
    .map(([value, label]) => `<option value="${value}">${label}</option>`).join('');
}
function render() {
  const role = document.getElementById('filterRoleType').value, region = document.getElementById('filterRegion').value;
  activeData = ALL_DATA.filter(d => (role === 'all' || d.role_type === role) && inRegion(d, region));
  document.getElementById('countBadge').innerHTML = `<strong>${Site.formatCount(activeData.length)}</strong> of ${Site.formatCount(ALL_DATA.length)} ads`;
  const on = (role !== 'all') + (region !== 'all');
  document.getElementById('filterOn').textContent = on ? ` · ${on} on` : '';   // the folded filters on a phone still say when they narrow the ads
  document.getElementById('smallFilter').hidden = activeData.length >= 30;
  buildStats(activeData);
  buildPanels(activeData);
  buildResponsibilityTaxonomy(activeData);
  buildScatter(activeData);
  buildOrientation();
  buildToolChart(activeData);
  buildSalary(activeData);
  buildSalaryEstimated(activeData);
  if (window.JDViz) JDViz.refresh();
  buildSteps();
}

// ── Steps: each tab shows one chart at a time, with a list of its charts above and the next one named below ──
const UNIT = '.sv-step, .rel-grid > .rel-panel, .theme-part';
const shownStep = {};   // tab id → index of the chart it shows
const unitsOf = panel => [...panel.querySelectorAll(UNIT)];
const unitTitle = unit => { const heading = unit.querySelector('.rel-question, h3, .card-title'); return heading ? heading.textContent.trim() : 'Chart'; };

function showStep(panel, index, { moved = false, scroll = false } = {}) {
  const units = unitsOf(panel);
  if (!units.length) return;
  const at = Math.max(0, Math.min(units.length - 1, index));
  shownStep[panel.id] = at;
  units.forEach((unit, i) => { unit.hidden = i !== at; });
  panel.querySelectorAll('.theme-sub').forEach(sub => { sub.hidden = !(sub.nextElementSibling && sub.nextElementSibling.contains(units[at])); });   // a sub-heading shows with the charts it heads
  const nav = panel.querySelector('.step-nav');
  nav.querySelector('summary').textContent = `Chart ${at + 1} of ${units.length} in this tab`;
  nav.querySelector('ol').innerHTML = units.map((unit, i) => `<li><button type="button" class="step-link" data-step-to="${i}"${i === at ? ' aria-current="step"' : ''}>${Site.escapeHtml(unitTitle(unit))}</button></li>`).join('');
  const pager = panel.querySelector('.step-pager'), previous = units[at - 1], next = units[at + 1];
  pager.innerHTML = (previous ? `<button type="button" class="step-prev" data-step-to="${at - 1}"><span>Previous</span>${Site.escapeHtml(unitTitle(previous))}</button>` : '<span></span>')
    + (next ? `<button type="button" class="step-next" data-step-to="${at + 1}"><span>Next</span>${Site.escapeHtml(unitTitle(next))}</button>` : '');
  if (moved) {
    if (matchMedia('(max-width: 760px)').matches) nav.open = false;
    units[at].tabIndex = -1;
    units[at].focus({ preventScroll: true });
    if (scroll || nav.getBoundingClientRect().top < 0) nav.scrollIntoView({ block: 'start', behavior: scroll ? Site.scrollBehaviour() : 'auto' });
  }
}
function buildSteps() {   // runs after every render, since a filter change rebuilds some charts
  document.querySelectorAll('.theme-panel').forEach(panel => {
    if (!panel.querySelector('.step-nav')) {
      const nav = Object.assign(document.createElement('details'), { className: 'step-nav', open: !matchMedia('(max-width: 760px)').matches });
      nav.innerHTML = '<summary></summary><ol></ol><p class="key-hint">Press → for the next chart and ← for the one before. At the end of a chart, keep scrolling to move on.</p>';
      panel.querySelector('.theme-intro').after(nav);
      const pager = Object.assign(document.createElement('nav'), { className: 'step-pager' });
      pager.setAttribute('aria-label', 'Next and previous chart');
      panel.append(pager);
      panel.addEventListener('click', event => { const link = event.target.closest('[data-step-to]'); if (link) showStep(panel, Number(link.dataset.stepTo), { moved: true }); });
    }
    showStep(panel, shownStep[panel.id] || 0);
  });
}
function turnChart(by) {   // the next or previous chart, running on into the next or previous tab
  const panel = document.querySelector('.theme-panel:not([hidden])');
  if (!panel) return false;
  const at = (shownStep[panel.id] || 0) + by, count = unitsOf(panel).length;
  if (at >= 0 && at < count) { showStep(panel, at, { moved: true, scroll: true }); return true; }
  const theme = THEMES[THEMES.indexOf(panel.id.replace(/^theme-/, '')) + by];
  if (!theme) return false;
  showTheme(theme);
  const opened = document.getElementById(`theme-${theme}`);
  showStep(opened, by > 0 ? 0 : unitsOf(opened).length - 1, { moved: true, scroll: true });
  return true;
}
function atChartStart() {   // the list of the tab's charts is in view, so the reader is at the top of this chart
  const nav = document.querySelector('.theme-panel:not([hidden]) .step-nav');
  return Boolean(nav) && nav.getBoundingClientRect().top >= 0;
}

function showStepOf(target) {   // a link to something inside a tab opens the chart that holds it
  const panel = target.closest('.theme-panel');
  if (!panel) return;
  const units = unitsOf(panel), holder = target.closest(UNIT) || (target.classList.contains('theme-sub') && target.nextElementSibling && target.nextElementSibling.querySelector(UNIT));
  if (holder && units.includes(holder)) showStep(panel, units.indexOf(holder));
}

// ── Tabs: one theme at a time; the address remembers it, and links to anything inside a theme open that theme ──
const THEMES = ['job', 'tools', 'signals', 'ai', 'unsaid', 'ladder', 'explore'];
// section ids from the earlier layout of this page, so old links still land somewhere sensible
const OLD_ANCHORS = { summary: 'explore', tested: 'job', relationships: 'signals', 'responsibility-taxonomy': 'job', nulls: 'signals', explorer: 'explore',
  orientation: 'explore', stack: 'tools', lag: 'ai', unsaid: 'unsaid', salary: 'unsaid', juniors: 'ladder', 'moving-up': 'ladder' };
function themeOf(id) {
  if (THEMES.includes(id.replace(/^theme-/, ''))) return id.replace(/^theme-/, '');
  if (OLD_ANCHORS[id]) return OLD_ANCHORS[id];
  const element = document.getElementById(id), panel = element && element.closest('.theme-panel');
  return panel ? panel.id.replace(/^theme-/, '') : null;
}
function showTheme(theme, { focus = false, remember = true } = {}) {
  document.querySelectorAll('.theme-tab').forEach(tab => {
    const on = tab.dataset.theme === theme;
    tab.setAttribute('aria-selected', String(on));
    tab.tabIndex = on ? 0 : -1;
    if (on && focus) tab.focus();
  });
  document.querySelectorAll('.theme-panel').forEach(panel => { panel.hidden = panel.id !== `theme-${theme}`; });
  if (remember) history.replaceState(null, '', `#theme-${theme}`);
}
function followHash() {
  const id = decodeURIComponent((location.hash || '').slice(1));
  const theme = id ? themeOf(id) : null;
  showTheme(theme || 'job', { remember: false });
  const target = id && !id.startsWith('theme-') && document.getElementById(id);
  if (target) {
    showStepOf(target);
    target.scrollIntoView({ block: 'start' });
    target.classList.add('flash');
    setTimeout(() => target.classList.remove('flash'), 2000);
  }
}
function bindTabs() {
  const list = document.getElementById('themeTabs');
  list.addEventListener('click', event => { const tab = event.target.closest('.theme-tab'); if (tab) showTheme(tab.dataset.theme); });
  list.addEventListener('keydown', event => {
    const tabs = [...list.querySelectorAll('.theme-tab')], i = tabs.indexOf(document.activeElement);
    const to = { ArrowRight: (i + 1) % tabs.length, ArrowLeft: (i - 1 + tabs.length) % tabs.length, Home: 0, End: tabs.length - 1 }[event.key];
    if (i < 0 || to === undefined) return;
    event.preventDefault();
    showTheme(tabs[to].dataset.theme, { focus: true });
  });
  window.addEventListener('hashchange', followHash);
}

// ── Load: the ads and their duties first, then the quoted lines and evidence, which only some charts show ──
bindTabs();
Site.pageTurns({ next: () => turnChart(1), previous: () => turnChart(-1), atStart: atChartStart });
document.getElementById('filterToggle').addEventListener('click', event => {   // on a phone the filters fold behind this button
  const open = event.currentTarget.getAttribute('aria-expanded') !== 'true';
  event.currentTarget.setAttribute('aria-expanded', String(open));
  document.querySelector('.toolbar').classList.toggle('filters-open', open);
});
Site.load(['ads', 'themes', 'consistency', 'overlaps']).then(([ads, themes, consistency, overlaps]) => {
  Site.setConsistency(consistency);
  ALL_DATA = Panels.prepare(ads, themes);
  buildRegionOptions();
  document.getElementById('filterRoleType').addEventListener('change', render);
  document.getElementById('filterRegion').addEventListener('change', render);
  document.getElementById('xAxis').addEventListener('change', () => buildScatter(activeData));
  document.getElementById('colourBy').addEventListener('change', () => buildScatter(activeData));
  document.getElementById('scatterChart').addEventListener('mousemove', explorerTip);
  document.getElementById('scatterChart').addEventListener('mouseleave', Site.hideTip);
  document.getElementById('orientationDim').addEventListener('change', buildOrientation);
  render();
  JDViz.init({ rows: () => activeData, themes, overlaps });
  buildSteps();
  followHash();
  return Site.load(['quotes', 'evidence']).then(([quotes, evidence]) => {
    ALL_DATA.forEach(d => { d.evidence = evidence[d.jd_id] || {}; });
    JDViz.setQuotes(quotes);
    buildOrientation();
  });
}).catch(error => Site.loadFailed(document.getElementById('main'), error));
