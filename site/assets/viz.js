/* Live chart cards for every page, drawn from the build's data files in the house look (site.js, site.css).
   A page lists cards with data-cards="id id …" (data-variant="story" draws the short story figure) and the
   headline figures with data-figures, then calls JDViz.init({ rows, themes }) once, JDViz.setQuotes() when
   the quoted duty lines arrive, and JDViz.refresh() whenever its filter changes. */
(function () {
  'use strict';
  const { COLOUR, REGION_NAME, FIELDS, field, isTrue, percent, formatCount, chiSquare, chiSquareTail, wilsonRange, formatP, significanceLine, escapeHtml, tipAttribute, legend, panelContent } = Site;

  /* ── vocabulary: the values cards group by, beyond the fields every page shares ── */
  const MONTH_NAME = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const LEVEL_OF_SENIORITY = { junior: 'junior', mid: 'mid', senior: 'senior', lead: 'lead', staff: 'lead', manager: 'lead' };
  const statesPay = ad => Boolean(ad.salary_min && ad.salary_max);
  const asksForAi = ad => Boolean(ad.ai_role) && ad.ai_role !== 'none';
  const DERIVED = {
    level: ad => LEVEL_OF_SENIORITY[ad.seniority],
    stack: ad => {
      const dbt = isTrue(ad.has_dbt), powerBi = isTrue(ad.has_power_bi) || isTrue(ad.has_fabric_synapse);
      return dbt && !powerBi ? 'dbt' : powerBi && !dbt ? 'pbi' : dbt ? 'both' : 'neither';
    },
    geo_macro: Site.regionGroup,
    month: ad => String(ad.jd_id).slice(0, 7),
    semantic: ad => (isTrue(ad.has_semantic_layer) ? 'yes' : 'no'),
  };
  const valueOf = (ad, key) => (DERIVED[key] ? DERIVED[key](ad) : ad[key]);
  const DIMENSION = { ...FIELDS,
    level: field('Level', { junior: ['Junior', COLOUR.accent], mid: ['Mid', COLOUR.teal], senior: ['Senior', COLOUR.ink], lead: ['Lead and above', COLOUR.slate] }),
    stack: field('Stack', { dbt: ['dbt, no Power BI', COLOUR.ink], both: ['dbt and Power BI', COLOUR.teal], pbi: ['Power BI or Fabric, no dbt', COLOUR.violet], neither: ['Neither named', COLOUR.grey] }),
    semantic: field('Semantic layer', { yes: ['Names a semantic layer', COLOUR.accent], no: ['Does not', COLOUR.grey] }),
  };
  const THEMES = [
    ['BI & Reporting/Dashboards', 'Reporting and dashboards'], ['Data Modeling & Transformation', 'Data modelling'],
    ['Stakeholder Collaboration & Requirements', 'Working with the people who use data'], ['Data Quality & Testing', 'Data quality and testing'],
    ['Governance & Documentation', 'Governance and documentation'], ['Pipeline Engineering & Orchestration', 'Pipelines'],
    ['Business Analysis & Insight Generation', 'Business analysis'], ['Data Infrastructure & Warehouse Ops', 'Running the warehouse'],
    ['Performance & Cost Optimization', 'Performance and cost'], ['Architecture & Platform Strategy', 'Architecture and platform'],
    ['Data Ownership (end-to-end)', 'Owning data end to end'], ['Self-Service Enablement & Data Literacy', 'Helping others self-serve'],
    ['AI & Agentic Workflows', 'AI and agents'], ['Mentorship & Leadership', 'Mentoring and leading'],
    ['Security, Privacy & Risk', 'Security and privacy'], ['Vendor & Tooling Evaluation', 'Choosing tools and vendors'],
  ];
  const THEME_NAME = Object.fromEntries(THEMES);
  const TOOLS = [['SQL', 'has_sql'], ['Python', 'has_python'], ['dbt', 'has_dbt'], ['Snowflake', 'has_snowflake'], ['BigQuery', 'has_bigquery'],
    ['Databricks', 'has_databricks'], ['Redshift', 'has_redshift'], ['Spark', 'has_spark'], ['Airflow', 'has_airflow'], ['Dagster', 'has_dagster'],
    ['Fivetran', 'has_fivetran'], ['Power BI', 'has_power_bi'], ['Fabric / Synapse', 'has_fabric_synapse'], ['Tableau', 'has_tableau'], ['Looker', 'has_looker'],
    ['Git', 'has_version_control'], ['CI/CD', 'has_ci_cd'], ['AWS', 'has_aws'], ['Azure', 'has_azure'], ['GCP', 'has_gcp']];
  const TOOL_FIELD = Object.fromEntries(TOOLS);
  /* things a card can measure across levels; a duty measure counts only ads whose list of duties was read */
  const METRICS = [
    { key: 'direction', label: 'Asks you to set direction', fields: ['autonomy_level'], test: ad => ad.autonomy_level === 'strategic' },
    { key: 'mentor', label: 'Mentoring and leading', theme: 'Mentorship & Leadership' },
    { key: 'arch', label: 'Architecture and platform', theme: 'Architecture & Platform Strategy' },
    { key: 'people', label: 'Working with the people who use data', theme: 'Stakeholder Collaboration & Requirements' },
    { key: 'reporting', label: 'Reporting and dashboards', theme: 'BI & Reporting/Dashboards' },
    { key: 'selfserve', label: 'Helping others self-serve', theme: 'Self-Service Enablement & Data Literacy' },
    { key: 'sql', label: 'SQL', fields: ['has_sql'], test: ad => isTrue(ad.has_sql) },
    { key: 'dbt', label: 'dbt', fields: ['has_dbt'], test: ad => isTrue(ad.has_dbt) },
    { key: 'python', label: 'Python', fields: ['has_python'], test: ad => isTrue(ad.has_python) },
    { key: 'powerbi', label: 'Power BI', fields: ['has_power_bi'], test: ad => isTrue(ad.has_power_bi) },
    { key: 'ai', label: 'Asks for AI', fields: ['ai_role'], test: asksForAi },
    { key: 'semantic', label: 'Names a semantic layer', fields: ['has_semantic_layer'], test: ad => isTrue(ad.has_semantic_layer) },
    { key: 'greenfield', label: 'Builds from scratch', fields: ['greenfield_vs_fix'], test: ad => ad.greenfield_vs_fix === 'greenfield' },
    { key: 'language', label: 'Requires another language', fields: ['language_gate_type'], test: ad => ad.language_gate_type === 'hard' },
    { key: 'remote', label: 'Fully remote', fields: ['work_arrangement'], test: ad => ad.work_arrangement === 'remote' },
    { key: 'pay', label: 'States the pay', fields: ['salary_min', 'salary_max'], test: statesPay },
  ];
  const metricFields = metric => metric.fields || ['duty_themes'];   // a duty measure reads the duty themes
  const METRIC_BY_KEY = Object.fromEntries(METRICS.map(metric => [metric.key, metric]));

  /* ── state ── */
  const view = { rows: () => [], themeSets: null, bulletsByTheme: null, settings: {}, ready: false };
  const hasDuties = ad => Boolean(view.themeSets && view.themeSets[ad.jd_id]);
  const listsTheme = (ad, theme) => view.themeSets[ad.jd_id].includes(theme);
  const measure = (ads, metric) => {
    const pool = metric.theme ? ads.filter(hasDuties) : ads;
    return [pool.filter(ad => (metric.theme ? listsTheme(ad, metric.theme) : metric.test(ad))).length, pool.length];
  };

  /* ── numbers, words and the tests only cards run; the χ² test itself is shared ── */
  const shareOf = pair => percent(pair[0], pair[1]);
  const plural = (count, word) => `${formatCount(count)} ${word}${count === 1 ? '' : 's'}`;
  const signed = number => `${number > 0 ? '+' : ''}${number}`;
  const lower = text => text.charAt(0).toLowerCase() + text.slice(1);
  const inProse = text => (/^.[A-Z]/.test(text) ? text : lower(text));   // mid-sentence, except a name that starts with an acronym such as AI or NYC
  const fieldInProse = variable => (variable.kind === 'tool' ? variable.label : inProse(variable.label));   // tool names keep their own casing
  const joinList = items => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);
  const chiSquareAcross = (groups, valueFor, order) => chiSquare(groups.map(group => order.map(value => group.items.filter(ad => valueFor(ad) === value).length)));
  function twoShareP([countA, totalA], [countB, totalB]) {
    if (totalA < 5 || totalB < 5) return null;
    const pooled = (countA + countB) / (totalA + totalB), spread = Math.sqrt(pooled * (1 - pooled) * (1 / totalA + 1 / totalB));
    return spread ? chiSquareTail(((countA / totalA - countB / totalB) / spread) ** 2, 1) : null;
  }
  function holm(pValues) {
    const ranked = pValues.map((p, index) => [p, index]).filter(([p]) => p != null).sort((a, b) => a[0] - b[0]);
    const adjusted = pValues.map(() => null);
    let running = 0;
    ranked.forEach(([p, index], rank) => { running = Math.max(running, Math.min(1, (ranked.length - rank) * p)); adjusted[index] = running; });
    return adjusted;
  }
  const holds = test => Boolean(test) && test.p < 0.05;
  const strengthWord = effect => (effect >= 0.3 ? 'strong' : effect >= 0.15 ? 'moderate' : effect >= 0.08 ? 'weak' : 'negligible');
  /* a colour (the accent by default) laid over white as a solid colour; a fill too dark for ink and too light for white is deepened until white text reads at 4.5:1 */
  const luminance = channels => channels.map(channel => channel / 255).map(channel => (channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)).reduce((sum, value, i) => sum + value * [0.2126, 0.7152, 0.0722][i], 0);
  const HEAT_GREY = [61, 68, 82];   // the ink, for the columns a grid does not point to
  function heatFill(alpha, base = [29, 78, 216]) {
    let channels;
    for (let depth = alpha; depth <= 1.0001; depth += 0.01) {
      channels = base.map(channel => Math.round(255 - (255 - channel) * depth));
      const light = luminance(channels);
      if (light >= 0.235 || light <= 0.18) break;   // ink #1a1d24 clears 4.5:1 above 0.229 and white below 0.183; the margin covers rounding
    }
    return '#' + channels.map(channel => channel.toString(16).padStart(2, '0')).join('');
  }
  const countLine = text => `<span class="sig sig-na">note</span> ${text}`;
  const tallyLine = (held, of, text) => `<span class="sig ${held ? 'sig-ok' : 'sig-none'}">${held} of ${of}</span> ${text}`;

  /* ── markup; every value from the data goes through escapeHtml ── */
  const kpiRow = tiles => `<div class="sv-kpis" style="grid-template-columns:repeat(${tiles.length},minmax(0,1fr))">${tiles.map(([value, label]) => `<div><b>${value}</b><span>${escapeHtml(label)}</span></div>`).join('')}</div>`;
  const note = text => `<p class="sv-note">${text}</p>`;
  const subheading = text => `<div class="sv-sub">${text}</div>`;
  const clickable = action => (action ? ` data-act="${escapeHtml(action[0])}" data-v="${escapeHtml(action[1])}" role="button" tabindex="0"` : '');

  /* ── charts; each returns { html, table } in the house look ── */
  const stackedBars = (groups, key, sideNote, focus) => Site.stackedBars(groups, focus ? Site.focusSplit(DIMENSION[key], focus) : DIMENSION[key], ad => valueOf(ad, key), sideNote);

  function rankedBars(items, options = {}) {   // bars on one baseline; a long bar carries its value inside
    const valueText = item => (options.value ? options.value(item) : `${percent(item.count, item.total)}%`);
    const html = items.map((item, i) => {
      const width = options.width ? options.width(item) : 100 * item.count / (item.total || 1), inside = width > 78;
      const divider = options.divider && i === options.divider.after ? `<div class="sv-bdivide">${options.divider.text ? `<span>${options.divider.text}</span>` : ''}</div>` : '';
      const tip = `<b>${valueText(item)}</b> ${escapeHtml(item.label)}<br><span>${item.count} of ${item.total}</span>`;
      return `${divider}<div class="sv-brow${item.active ? ' sv-active' : ''}${item.core ? ' sv-core' : ''}${item.rest ? ' sv-rest' : ''}${item.action ? ' sv-click' : ''}"${clickable(item.action)}${tipAttribute(tip)}>`
        + `<div class="sv-blabel">${escapeHtml(item.label)}</div><div class="sv-btrack"><div class="sv-bfill" style="width:${width}%"></div>`
        + `<span class="sv-bval${inside ? ' sv-in' : ''}" style="${inside ? `right:calc(${100 - width}% + 6px)` : `left:calc(${width}% + 6px)`}">${valueText(item)}</span></div></div>`;
    }).join('');
    return { html: `<div class="sv-bars${options.divider ? ' sv-has-core' : ''}">${html}</div>`, table: { head: ['', options.valueHead || 'Share', 'Count'], rows: items.map(item => [item.label, valueText(item), `${item.count} of ${item.total}`]) } };
  }

  function dotPlot(items, reference, remark) {   // one share per row against a dashed line for all ads; the highlighted row is the story, the rest stay grey
    const at = item => 100 * item.count / (item.total || 1), line = `<i class="sv-dref" style="left:${reference.share}%"></i>`;
    const axis = `<div class="sv-drow sv-daxis"><div></div><div class="sv-dtrack">${[0, 25, 50, 75, 100].map(tick => `<span style="left:${tick}%">${tick}%</span>`).join('')}</div><div></div></div>`;
    const head = `<div class="sv-drow sv-dhead"><div></div><div class="sv-dtrack"><span style="left:${reference.share}%">${escapeHtml(reference.label)}: ${reference.share}%</span></div><div></div></div>`;
    const rows = items.map(item => {
      const tip = `<b>${percent(item.count, item.total)}%</b> ${escapeHtml(item.label)}<br><span>${item.count} of ${item.total}</span>`;
      return `<div class="sv-drow${item.highlight ? ' sv-dhigh' : ''}${item.leftover ? ' sv-dleftover' : ''}"${tipAttribute(tip)}><div class="sv-dlabel">${escapeHtml(item.label)}</div>`
        + `<div class="sv-dtrack">${line}<i class="sv-dot" style="left:${at(item)}%"></i></div><div class="sv-dval">${percent(item.count, item.total)}%</div></div>`
        + (item.highlight && remark ? `<div class="sv-drow sv-dremark"><div></div><div>${escapeHtml(remark)}</div><div></div></div>` : '');
    }).join('');
    return { html: `<div class="sv-dumb sv-dplot">${head}${rows}${axis}</div>`, table: { head: ['', 'Share', 'Count'], rows: items.map(item => [item.label, `${percent(item.count, item.total)}%`, `${item.count} of ${item.total}`]) } };
  }
  function dumbbell(items, first, second) {   // two groups item by item: a dot each, the gap, and whether it holds after Holm
    const adjusted = holm(items.map(item => twoShareP(item.first, item.second)));
    const axis = `<div class="sv-drow sv-daxis"><div></div><div class="sv-dtrack">${[0, 25, 50, 75, 100].map(tick => `<span style="left:${tick}%">${tick}%</span>`).join('')}</div><div></div></div>`;
    const rows = items.map((item, i) => {
      const a = 100 * item.first[0] / (item.first[1] || 1), b = 100 * item.second[0] / (item.second[1] || 1), held = adjusted[i] != null && adjusted[i] < 0.05;
      const verdict = adjusted[i] == null ? 'too few ads to test' : `${held ? 'a gap beyond chance' : 'could be chance'}, Holm ${formatP(adjusted[i])}`;
      const tip = `<b>${escapeHtml(item.label)}</b><br>${escapeHtml(first.name)}: <b>${Math.round(a)}%</b> <span>(${item.first[0]} of ${item.first[1]})</span>`
        + `<br>${escapeHtml(second.name)}: <b>${Math.round(b)}%</b> <span>(${item.second[0]} of ${item.second[1]})</span><br><span>${verdict}</span>`;
      return `<div class="sv-drow${item.active ? ' sv-active' : ''}${item.action ? ' sv-click' : ''}"${clickable(item.action)}${tipAttribute(tip)}>`
        + `<div class="sv-dlabel">${escapeHtml(item.label)}</div><div class="sv-dtrack"><i class="sv-dline" style="left:${Math.min(a, b)}%;width:${Math.abs(a - b)}%"></i>`
        + `<i class="sv-dot" style="left:${b}%;background:${second.colour}"></i><i class="sv-dot" style="left:${a}%;background:${first.colour}"></i></div>`
        + `<div class="sv-dgap${held ? ' sv-held' : ''}">${signed(Math.round(a - b))}</div></div>`;
    }).join('');
    return {
      html: legend([[first.name, first.colour], [second.name, second.colour]]) + `<div class="sv-dumb">${axis}${rows}</div>`
        + note(`The number on the right is the gap in percentage points. Bold gaps hold after correcting for testing ${items.length} items at once (Holm).`),
      held: adjusted.filter(pValue => pValue != null && pValue < 0.05).length,
      table: { head: ['', first.name, second.name, 'Gap', 'Holm p'], rows: items.map((item, i) => [item.label, `${shareOf(item.first)}% (${item.first[0]}/${item.first[1]})`,
        `${shareOf(item.second)}% (${item.second[0]}/${item.second[1]})`, signed(shareOf(item.first) - shareOf(item.second)), adjusted[i] == null ? '–' : formatP(adjusted[i]).replace('&lt;', '<')]) },
    };
  }

  function heatGrid(rowSpecs, columnSpecs, cellFor, options = {}) {   // shares in a grid, darker = higher
    const head = `<tr><td></td>${columnSpecs.map((column, j) => `<th scope="col"${options.rotate ? ' class="sv-rot"' : ''}${j === options.focus ? ' data-focus' : ''}><span>${escapeHtml(column.label)}</span></th>`).join('')}`
      + `${options.extra ? `<th scope="col">${escapeHtml(options.extra.label)}</th>` : ''}</tr>`;
    const body = rowSpecs.map((row, i) => `<tr><th scope="row">${escapeHtml(row.label)}</th>${columnSpecs.map((column, j) => {
      const cell = cellFor(i, j);
      if (!cell || !cell.total) return '<td class="sv-empty">–</td>';
      const share = 100 * cell.count / cell.total, alpha = Math.min(1, share / 100) * 0.92;
      const tip = cell.tip || `<b>${Math.round(share)}%</b> ${escapeHtml(row.label)} · ${escapeHtml(column.label)}<br><span>${cell.count} of ${cell.total}</span>`;
      const muted = options.focus != null && j !== options.focus;   // with a focus column, only that column is blue and the rest stay pale
      const fill = muted ? heatFill(alpha * 0.45, HEAT_GREY) : heatFill(alpha);
      return `<td style="background:${fill};color:${Site.textColourOn(fill)}"${cell.self ? ' class="sv-self"' : ''}${tipAttribute(tip)}>${Math.round(share)}</td>`;
    }).join('')}${options.extra ? `<td class="sv-extra">${options.extra.value(i)}</td>` : ''}</tr>`).join('');
    return {
      html: `<div class="sv-heatwrap" tabindex="0" role="group" aria-label="Grid of shares, scrolls sideways"><table class="sv-heat${options.rotate ? ' sv-compact' : ''}">${head}${body}</table></div>${note(options.note || 'Each cell is a share of ads, in percent. Darker means a higher share.')}`,
      table: { head: ['', ...columnSpecs.map(column => column.label)], rows: rowSpecs.map((row, i) => [row.label, ...columnSpecs.map((_, j) => {
        const cell = cellFor(i, j);
        return cell && cell.total ? `${percent(cell.count, cell.total)}% (${cell.count}/${cell.total})` : '–';
      })]) },
    };
  }

  const PHONE = window.matchMedia ? window.matchMedia('(max-width: 600px)') : { matches: false };
  function levelLines(points, series) {   // lines across ordered points, each point with its 95% range, one hover band per point
    const narrow = PHONE.matches, width = narrow ? 360 : 680, height = narrow ? 280 : 300, left = narrow ? 34 : 44, right = narrow ? 112 : 190, top = 14, bottom = 60, plotWidth = width - left - right, plotHeight = height - top - bottom;   // a phone gets its own drawing so the text stays near its CSS size
    const wrapAt = (text, limit) => text.split(' ').reduce((lines, word) => { const last = lines[lines.length - 1]; if (last && (last + ' ' + word).length <= limit) lines[lines.length - 1] = last + ' ' + word; else lines.push(word); return lines; }, []);
    const ceiling = Math.min(100, Math.ceil(Math.max(10, ...series.flatMap(line => line.points.map(pair => wilsonRange(...pair)[1]))) / 25) * 25);
    const x = i => left + (points.length === 1 ? plotWidth / 2 : i * plotWidth / (points.length - 1));
    const y = value => top + plotHeight - value / ceiling * plotHeight;
    const spoken = series.map(line => line.name + ': ' + line.points.map((pair, i) => `${points[i].label} ${shareOf(pair)}%`).join(', ')).join('; ');
    let svg = `<svg viewBox="0 0 ${width} ${height}" class="sv-svg" role="img" aria-label="${escapeHtml(spoken)}">`;
    for (let tick = 0; tick <= ceiling; tick += 25) svg += `<line x1="${left}" x2="${left + plotWidth}" y1="${y(tick)}" y2="${y(tick)}" class="sv-grid"/><text x="${left - 8}" y="${y(tick) + 4}" text-anchor="end" class="sv-tick">${tick}%</text>`;
    points.forEach((point, i) => {
      const lines = wrapAt(point.label, narrow ? (points.length > 4 ? 3 : 9) : 40);   // with more than four points on a phone, each word gets its own line
      svg += `<text x="${x(i)}" y="${height - bottom + 20}" text-anchor="middle" class="sv-xtick">${lines.map((line, j) => `<tspan x="${x(i)}" dy="${j ? 13 : 0}">${escapeHtml(line)}</tspan>`).join('')}</text>`;
      if (point.total != null) svg += `<text x="${x(i)}" y="${height - bottom + 36 + 13 * (lines.length - 1)}" text-anchor="middle" class="sv-tick">n=${formatCount(point.total)}</text>`;
    });
    const endLabels = [];
    series.forEach(line => {
      const coordinates = line.points.map((pair, i) => [x(i), y(100 * pair[0] / (pair[1] || 1))]);
      line.points.forEach((pair, i) => { const [low, high] = wilsonRange(...pair); svg += `<line x1="${x(i)}" x2="${x(i)}" y1="${y(low)}" y2="${y(high)}" stroke="${line.colour}" stroke-opacity=".35" stroke-width="6" stroke-linecap="round"/>`; });
      svg += `<path d="${coordinates.map((point, i) => (i ? 'L' : 'M') + point[0].toFixed(1) + ' ' + point[1].toFixed(1)).join('')}" fill="none" stroke="${line.colour}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
      coordinates.forEach(point => { svg += `<circle cx="${point[0]}" cy="${point[1]}" r="5" fill="${line.colour}" stroke="#fff" stroke-width="2"/>`; });
      const last = coordinates[coordinates.length - 1];
      endLabels.push({ x: last[0], y: last[1], text: `${line.name} ${shareOf(line.points[line.points.length - 1])}%`, colour: line.colour });
    });
    endLabels.forEach(label => { label.lines = wrapAt(label.text, narrow ? 13 : 22); });   // the right margin holds about 22 characters, 13 on a phone, so a longer label takes more lines
    endLabels.sort((a, b) => a.y - b.y).forEach((label, i, all) => { label.labelY = i ? Math.max(label.y, all[i - 1].labelY + 15 * all[i - 1].lines.length + 2) : label.y; });
    endLabels.forEach(label => { svg += `<line x1="${label.x + 8}" x2="${label.x + 20}" y1="${label.y}" y2="${label.labelY}" stroke="${label.colour}" stroke-width="1.5"/><text x="${label.x + 24}" y="${label.labelY + 4}" class="sv-end">${label.lines.map((line, i) => `<tspan x="${label.x + 24}" dy="${i ? 15 : 0}">${escapeHtml(line)}</tspan>`).join('')}</text>`; });
    points.forEach((point, i) => {
      const band = points.length > 1 ? plotWidth / (points.length - 1) : plotWidth;
      const tip = `<b>${escapeHtml(point.label)}</b>` + series.map(line => {
        const pair = line.points[i], [low, high] = wilsonRange(...pair);
        return `<br><i style="background:${line.colour}"></i>${escapeHtml(line.name)}: <b>${shareOf(pair)}%</b> <span>${pair[0]} of ${pair[1]}, likely ${Math.round(low)}–${Math.round(high)}%</span>`;
      }).join('');
      svg += `<rect x="${x(i) - band / 2}" y="${top}" width="${band}" height="${plotHeight}" fill="transparent"${tipAttribute(tip)}/>`;
    });
    return {
      html: svg + '</svg>' + note('Each point carries its likely range (95%), so a short band means a solid estimate.'),   // every line is named at its end, so no legend
      table: { head: ['', ...points.map(point => point.label)], rows: series.map(line => [line.name, ...line.points.map(pair => `${shareOf(pair)}% (${pair[0]}/${pair[1]})`)]) },
    };
  }

  function timeColumns(bins, key) {   // columns over time, optionally stacked by an ordered group, one hover target per column
    const width = 680, height = 230, left = 40, right = 10, top = 12, bottom = 34, plotWidth = width - left - right, plotHeight = height - top - bottom, dimension = key ? DIMENSION[key] : null;
    const tallest = Math.max(1, ...bins.map(bin => bin.items.length)), step = tallest > 200 ? 100 : tallest > 80 ? 25 : 10, ceiling = Math.ceil(tallest / step) * step;
    const band = plotWidth / bins.length, barWidth = Math.min(24, band * 0.72), y = value => top + plotHeight - value / ceiling * plotHeight;
    const countsIn = bin => (dimension ? dimension.order.map(value => [value, bin.items.filter(ad => valueOf(ad, key) === value).length]) : [[null, bin.items.length]]);
    let svg = `<svg viewBox="0 0 ${width} ${height}" class="sv-svg" role="img" aria-label="${escapeHtml(bins.map(bin => `${bin.label}: ${bin.items.length} ads`).join(', '))}">`;
    for (let tick = 0; tick <= ceiling; tick += step) svg += `<line x1="${left}" x2="${left + plotWidth}" y1="${y(tick)}" y2="${y(tick)}" class="sv-grid"/><text x="${left - 6}" y="${y(tick) + 4}" text-anchor="end" class="sv-tick">${tick}</text>`;
    const labelEvery = Math.ceil(bins.length / 12);
    bins.forEach((bin, i) => {
      const columnX = left + i * band + (band - barWidth) / 2, parts = countsIn(bin);
      let baseline = y(0);
      parts.forEach(([value, count], j) => {
        if (!count) return;
        const barHeight = count / ceiling * plotHeight, gap = dimension && j < parts.length - 1 ? 1 : 0;
        baseline -= barHeight;
        svg += `<rect x="${columnX}" y="${baseline + gap}" width="${barWidth}" height="${Math.max(0, barHeight - gap)}" fill="${dimension ? dimension.colour[value] : 'rgba(26,29,36,0.72)'}" rx="${!dimension || j === parts.length - 1 ? 3 : 0}"/>`;
      });
      if (i % labelEvery === 0) svg += `<text x="${columnX + barWidth / 2}" y="${height - bottom + 18}" text-anchor="middle" class="sv-tick">${escapeHtml(bin.short || bin.label)}</text>`;
      const busiest = largest(tally(bin.items, ad => ad.company)).slice(0, 3);
      const tip = `<b>${bin.items.length} ads</b> ${escapeHtml(bin.label)}`
        + (dimension ? parts.filter(([, count]) => count).map(([value, count]) => `<br><i style="background:${dimension.colour[value]}"></i>${escapeHtml(dimension.name[value])}: <b>${count}</b>`).join('') : '')
        + (busiest.length ? `<br><span>Most ads from ${busiest.map(([employer, count]) => `${escapeHtml(employer)} (${count})`).join(', ')}</span>` : '');
      svg += `<rect x="${left + i * band}" y="${top}" width="${band}" height="${plotHeight}" fill="transparent"${tipAttribute(tip)}/>`;
    });
    return {
      html: svg + '</svg>' + (dimension ? legend(dimension.order.map(value => [dimension.name[value], dimension.colour[value]])) : ''),
      table: { head: ['Period', 'Ads', ...(dimension ? dimension.order.map(value => dimension.name[value]) : [])], rows: bins.map(bin => [bin.label, bin.items.length, ...(dimension ? countsIn(bin).map(([, count]) => count) : [])]) },
    };
  }

  /* ── grouping ── */
  const tally = (items, keyFor) => items.reduce((counts, item) => { const key = keyFor(item); counts[key] = (counts[key] || 0) + 1; return counts; }, {});
  const largest = counts => Object.entries(counts).sort((a, b) => b[1] - a[1]);
  function groupBy(rows, key) {
    const dimension = DIMENSION[key];
    const groups = dimension.order.map(value => ({ key: value, label: dimension.name[value], items: rows.filter(ad => valueOf(ad, key) === value) })).filter(group => group.items.length);
    groups.label = dimension.label;
    return groups;
  }
  function monthGroups(rows, minimum = 1) {
    const groups = [...new Set(rows.map(DERIVED.month))].sort().map(month => {
      const name = MONTH_NAME[Number(month.slice(5)) - 1];
      return { key: month, label: `${name} ${month.slice(0, 4)}`, short: `${name.slice(0, 3)} ${month.slice(2, 4)}`, items: rows.filter(ad => DERIVED.month(ad) === month) };
    }).filter(group => group.items.length >= minimum);
    groups.label = 'Month saved';
    return groups;
  }
  function regionGroups(rows, minimum) {
    const groups = Object.keys(REGION_NAME).map(region => ({ key: region, label: REGION_NAME[region], items: rows.filter(ad => (ad.geo_region || 'other') === region) }))
      .filter(group => group.items.length >= minimum).sort((a, b) => b.items.length - a.items.length);
    groups.label = 'Region';
    return groups;
  }
  const toolsNamed = ad => TOOLS.filter(([, field]) => isTrue(ad[field])).map(([tool]) => tool);
  const themeShares = rows => { const pool = rows.filter(hasDuties); return THEMES.map(([theme, label]) => ({ theme, label, count: pool.filter(ad => listsTheme(ad, theme)).length, total: pool.length })); };
  const LEVEL_WORDS = /\b(senior|sr\.?|junior|jr\.?|lead|staff|principal|mid[- ]?level|associate|graduate|entry[- ]level|intern|head of|i{1,3}|iv)\b/gi;
  const cleanPart = part => part.replace(/\[[^\]]*\]/g, ' ').replace(LEVEL_WORDS, ' ').toLowerCase()
    .replace(/\bbusiness intelligence\b/g, 'bi').replace(/\s+and\s+/g, ' & ').replace(/\s*\/\s*/g, ' / ').replace(/\s+[1-9]$/, '')
    .replace(/\s+/g, ' ').replace(/^[\s./&)-]+|[\s./&(-]+$/g, '').trim();
  function cleanTitle(role) {   // drop team names, places and "(m/f/d)" after a dash, bracket or comma, then the level words, then spell one title one way; "(Senior) Analytics Engineer" keeps the part after the bracket
    const title = String(role || '').split(/\s[-–—|:]\s|[(,|]/).map(cleanPart).find(Boolean) || '';
    return title ? title.replace(/(^|\s)\S/g, letter => letter.toUpperCase()).replace(/\bBi\b/g, 'BI') : '(no title)';
  }
  function highlight(bullet, matched) {   // a pattern may match only a word stem ("collaborat"), so the mark runs to the end of that word
    const text = escapeHtml(bullet);
    if (!matched) return text;
    const found = text.match(new RegExp(escapeHtml(matched).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[\\w-]*', 'i'));
    return found ? `${text.slice(0, found.index)}<mark>${found[0]}</mark>${text.slice(found.index + found[0].length)}` : text;
  }
  const LOADING = { stat: 'Loading the duties read from each ad…', test: countLine('loading…'), takeaway: '', method: '', chart: { html: note('Loading the duties read from each ad…'), table: null } };

  /* ── the cards; each slot on a page lists the ones it shows ── */
  /* ── the pair scan: every field crossed with every other, one χ² test each, Holm-corrected across all of them ── */
  const PAIR_KINDS = [['all', 'All kinds'], ['reading×reading', 'Reading × reading'], ['reading×tool', 'Reading × tool'], ['duty×reading', 'Reading × duty'],
    ['tool×tool', 'Tool × tool'], ['duty×duty', 'Duty × duty'], ['duty×tool', 'Tool × duty']];
  const PAIR_READINGS = ['data_team_maturity', 'autonomy_level', 'greenfield_vs_fix', 'velocity_vs_rigour', 'domain_risk', 'stakeholder_orientation', 'jd_authorship',
    'ai_role', 'testing_framing', 'loss_aversion_framing', 'work_arrangement', 'language_gate_type', 'urgency', 'role_type'];
  const SAME_SIGNAL = new Set(['stack|has_dbt', 'stack|has_power_bi', 'stack|has_fabric_synapse', 'has_dbt|has_dbt_cloud']);
  const yesNo = (yes, no) => value => (value === 'yes' ? yes : no);
  function pairVariables(rows) {
    const named = key => value => (DIMENSION[key] && DIMENSION[key].name[value]) || String(value).replace(/_/g, ' ');
    const labelOf = key => (DIMENSION[key] ? DIMENSION[key].label : key.charAt(0).toUpperCase() + key.slice(1).replace(/_/g, ' '));
    const toolName = key => (TOOLS.find(([, field]) => field === key) || [key.slice(4).replace(/_/g, ' ')])[0];
    const region = ad => { const group = DERIVED.geo_macro(ad); return group === 'other' ? null : group; };   // global-remote and unclear ads stay out, as in the region panels
    return [
      ...PAIR_READINGS.map(key => ({ key, kind: 'reading', field: key, code: key, label: labelOf(key), value: ad => ad[key] || null, name: named(key) })),
      { key: 'level', kind: 'reading', field: 'seniority', code: 'seniority', label: 'Level', value: DERIVED.level, name: named('level') },
      { key: 'geo_macro', kind: 'reading', field: 'geo_region', code: 'geo_region', label: 'Region', value: region, name: named('geo_macro') },
      { key: 'stack', kind: 'reading', field: 'has_dbt', code: 'has_dbt+has_power_bi', label: 'Stack', value: DERIVED.stack, name: named('stack') },
      { key: 'pay', kind: 'reading', field: 'salary_min', code: 'salary_min', label: 'Pay stated', value: ad => (statesPay(ad) ? 'yes' : 'no'), name: yesNo('states the pay', 'no pay stated') },
      { key: 'interview', kind: 'reading', field: 'interview_stages', code: 'interview_stages', label: 'Interview described', value: ad => (ad.interview_stages != null ? 'yes' : 'no'), name: yesNo('describes the interview', 'no interview described') },
      { key: 'ad_language', kind: 'reading', field: 'jd_language', code: 'jd_language', label: 'Ad language', value: ad => (ad.jd_language ? (ad.jd_language === 'en' ? 'yes' : 'no') : null), name: yesNo('written in English', 'in another language') },
      ...Object.keys(rows[0] || {}).filter(key => key.startsWith('has_')).map(key => ({ key, kind: 'tool', field: key, code: key, label: toolName(key),
        value: ad => (isTrue(ad[key]) ? 'yes' : 'no'), name: yesNo(`names ${toolName(key)}`, `does not name ${toolName(key)}`) })),
      ...THEMES.map(([theme, label]) => ({ key: `duty:${theme}`, theme, kind: 'duty', field: 'duty_themes', code: 'duty_themes', label,
        value: ad => (hasDuties(ad) ? (listsTheme(ad, theme) ? 'yes' : 'no') : null), name: yesNo(`lists ${lower(label)}`, `does not list ${lower(label)}`) })),
    ];
  }
  const sameSignal = (a, b) => SAME_SIGNAL.has(`${a.key}|${b.key}`) || SAME_SIGNAL.has(`${b.key}|${a.key}`)
    || (view.overlaps || []).some(([theme, key]) => (a.theme === theme && b.key === key) || (b.theme === theme && a.key === key));
  const holdsIn = test => Boolean(test) && test.p < 0.05 && test.effect >= 0.10;
  const formatV = effect => (Math.abs(effect - 0.10) < 0.005 ? (Math.floor(effect * 1000) / 1000).toFixed(3) : effect.toFixed(2));   // near the 0.10 bar, never round a miss up to a pass
  function thinShare(table) {   // the share of cells whose expected count is below 5, once empty rows and columns are dropped
    const grid = table.filter(row => row.some(Boolean)), columns = grid[0].map((_, j) => j).filter(j => grid.some(row => row[j]));
    const total = grid.flat().reduce((sum, count) => sum + count, 0), rowTotals = grid.map(row => row.reduce((sum, count) => sum + count, 0));
    const columnTotals = columns.map(j => grid.reduce((sum, row) => sum + row[j], 0));
    const cells = rowTotals.flatMap(rowTotal => columnTotals.map(columnTotal => rowTotal * columnTotal / total));
    return cells.filter(expected => expected < 5).length / cells.length;
  }
  function biggestGap(result) {   // the group of 30 ads or more whose share differs most from all ads, read both ways round
    let best = null;
    const consider = (across, down, grid) => {
      const total = grid.flat().reduce((sum, count) => sum + count, 0), columnTotals = down.values.map((_, j) => grid.reduce((sum, row) => sum + row[j], 0));
      grid.forEach((row, i) => {
        const size = row.reduce((sum, count) => sum + count, 0);
        if (size < 30) return;
        row.forEach((count, j) => {
          if (down.values[j] === 'no' && down.values.includes('yes')) return;   // a yes-or-no field is read on its yes side
          const gap = Math.abs(count / size - columnTotals[j] / total);
          if (!best || gap > best.gap) best = { gap, text: `${across.name(across.values[i])} → ${percent(count, size)}% ${down.name(down.values[j])} (${percent(columnTotals[j], total)}% overall)` };
        });
      });
    };
    consider(result.a, result.b, result.table);
    consider(result.b, result.a, result.b.values.map((_, j) => result.table.map(row => row[j])));
    return best ? best.text : '';
  }
  const pairCache = new WeakMap();
  function scanPairs(rows) {   // cached per set of rows, so paging and the kind filter do not rerun two thousand tests
    if (pairCache.has(rows)) return pairCache.get(rows);
    const coded = pairVariables(rows).map(variable => {
      const values = [], codes = rows.map(ad => {
        const value = variable.value(ad);
        if (value == null) return -1;
        if (!values.includes(value)) values.push(value);
        return values.indexOf(value);
      });
      return { ...variable, values, codes };
    });
    const europe = rows.map(ad => DERIVED.geo_macro(ad) === 'europe');
    const count = (a, b, keep) => {
      const table = a.values.map(() => b.values.map(() => 0));
      for (let i = 0; i < rows.length; i++) if ((!keep || keep[i]) && a.codes[i] >= 0 && b.codes[i] >= 0) table[a.codes[i]][b.codes[i]]++;
      return table;
    };
    const results = [];
    let skipped = 0;
    coded.forEach((a, i) => coded.slice(i + 1).forEach(b => {
      if (a.values.length < 2 || b.values.length < 2) return;
      if (sameSignal(a, b)) { skipped++; return; }
      const table = count(a, b), test = chiSquare(table);
      if (!test) return;
      const regional = a.key === 'geo_macro' || b.key === 'geo_macro';
      results.push({ a, b, table, test, kind: [a.kind, b.kind].sort().join('×'), thin: thinShare(table), inEurope: regional ? null : chiSquare(count(a, b, europe)) || undefined });
    }));
    const adjusted = holm(results.map(result => result.test.p));
    results.forEach((result, index) => {
      result.holm = adjusted[index];
      result.verdict = result.holm >= 0.05 ? 'not' : result.test.effect < 0.10 ? 'weak' : result.thin > 0.2 ? 'thin' : 'holds';
    });
    results.sort((x, y) => y.test.effect - x.test.effect);
    const scan = { results, skipped, variables: coded.length, coded, rows };
    pairCache.set(rows, scan);
    return scan;
  }
  function interactionTest(cube) {   // G² of the model with every two-way margin but no three-way term: does the a × b link differ between the third field's groups?
    const I = cube.length, J = cube[0].length, K = cube[0][0].length, at = (i, j, k) => (i * J + j) * K + k;
    const observed = new Float64Array(I * J * K), fit = new Float64Array(I * J * K).fill(1);
    for (let i = 0; i < I; i++) for (let j = 0; j < J; j++) for (let k = 0; k < K; k++) observed[at(i, j, k)] = cube[i][j][k];
    const scale = (outer, inner, index) => {   // match one two-way margin: for each (x, y), sum over the third index
      let change = 0;
      for (let x = 0; x < outer[0]; x++) for (let y = 0; y < outer[1]; y++) {
        let o = 0, e = 0;
        for (let z = 0; z < inner; z++) { const cell = index(x, y, z); o += observed[cell]; e += fit[cell]; }
        const factor = e ? o / e : 0;
        change = Math.max(change, Math.abs(factor - 1));
        for (let z = 0; z < inner; z++) fit[index(x, y, z)] *= factor;
      }
      return change;
    };
    for (let step = 0; step < 100; step++) {
      const change = Math.max(scale([I, J], K, (i, j, k) => at(i, j, k)), scale([I, K], J, (i, k, j) => at(i, j, k)), scale([J, K], I, (j, k, i) => at(i, j, k)));
      if (change < 1e-7) break;
    }
    let statistic = 0;
    for (let cell = 0; cell < observed.length; cell++) if (observed[cell] > 0) statistic += 2 * observed[cell] * Math.log(observed[cell] / fit[cell]);
    const freedom = (I - 1) * (J - 1) * (K - 1);
    return freedom ? { statistic, freedom, p: Site.chiSquareTail(statistic, freedom) } : null;
  }
  const yesShareGap = (a, b, table) => {   // for two yes-or-no fields: the share naming b among ads naming a, minus among the rest
    const ay = a.values.indexOf('yes'), an = a.values.indexOf('no'), by = b.values.indexOf('yes');
    if (ay < 0 || an < 0 || by < 0 || a.values.length !== 2 || b.values.length !== 2) return null;
    const size = row => table[row].reduce((sum, count) => sum + count, 0);
    return size(ay) && size(an) ? table[ay][by] / size(ay) - table[an][by] / size(an) : null;
  };
  const thirdCache = new WeakMap();
  function thirdFields(scan, result) {   // the fields a link runs through (explained by) and the fields it changes strength across (moderated by)
    if (thirdCache.has(result)) return thirdCache.get(result);
    const { a, b } = result, rows = scan.rows, tests = [];
    scan.coded.forEach(c => {
      if (c.key === a.key || c.key === b.key || c.values.length < 2 || sameSignal(c, a) || sameSignal(c, b)) return;
      const tables = c.values.map(() => a.values.map(() => b.values.map(() => 0)));
      for (let i = 0; i < rows.length; i++) if (c.codes[i] >= 0 && a.codes[i] >= 0 && b.codes[i] >= 0) tables[c.codes[i]][a.codes[i]][b.codes[i]]++;
      const strata = c.values.map((value, s) => ({ value, table: tables[s], test: chiSquare(tables[s]) })).filter(stratum => stratum.test && thinShare(stratum.table) <= 0.2);
      const used = strata.reduce((sum, stratum) => sum + stratum.test.n, 0);
      if (strata.length < 2 || used < 0.8 * result.test.n) return;
      const statistic = strata.reduce((sum, stratum) => sum + stratum.test.statistic, 0), freedom = strata.reduce((sum, stratum) => sum + stratum.test.freedom, 0);
      const held = { p: Site.chiSquareTail(statistic, freedom), effect: Math.sqrt(statistic / (used * (Math.min(a.values.length, b.values.length) - 1))) };
      const rowsKept = a.values.map((_, i) => strata.every(stratum => stratum.table[i].some(Boolean))), columnsKept = b.values.map((_, j) => strata.every(stratum => stratum.table.some(row => row[j])));
      const cube = a.values.map((_, i) => i).filter(i => rowsKept[i]).map(i => b.values.map((_, j) => j).filter(j => columnsKept[j]).map(j => strata.map(stratum => stratum.table[i][j])));
      const interaction = cube.length >= 2 && cube[0].length >= 2 ? interactionTest(cube) : null;
      tests.push({ c, strata, held, interaction });
    });
    const moderatorsP = holm(tests.map(test => (test.interaction ? test.interaction.p : 1)));
    const explained = result.verdict === 'holds' ? tests.filter(test => test.held.effect < result.test.effect / 2 && !holdsIn(test.held)).sort((x, y) => x.held.effect - y.held.effect) : [];
    const overall = yesShareGap(a, b, result.table);
    const moderated = tests.map((test, index) => ({ ...test, holm: moderatorsP[index] })).filter(test => {
      const effects = test.strata.map(stratum => stratum.test.effect);
      return test.holm < 0.05 && Math.max(...effects) >= 0.10 && Math.max(...effects) - Math.min(...effects) >= 0.10;
    }).map(test => {
      const ranked = test.strata.slice().sort((x, y) => y.test.effect - x.test.effect), gaps = test.strata.map(stratum => (stratum.test.p < 0.05 ? yesShareGap(a, b, stratum.table) : null)).filter(gap => gap !== null);
      return { ...test, strongest: ranked[0], weakest: ranked[ranked.length - 1], reverses: gaps.some(gap => gap > 0) && gaps.some(gap => gap < 0) || (overall !== null && gaps.some(gap => Math.sign(gap) !== Math.sign(overall))) };
    }).sort((x, y) => x.holm - y.holm);
    const found = { explained, moderated, tried: tests.length };
    thirdCache.set(result, found);
    return found;
  }
  function thirdFieldsOfHeld(scan) {   // the pairs that hold get their third fields in small batches while the page is idle, then the cards redraw
    if (scan.thirdDone) return true;
    if (!scan.thirdQueued) {
      scan.thirdQueued = true;
      const queue = scan.results.filter(result => result.verdict === 'holds'), later = window.requestIdleCallback || (work => setTimeout(work, 0));
      const batch = () => {
        queue.splice(0, 20).forEach(result => thirdFields(scan, result));
        if (queue.length) later(batch);
        else { scan.thirdDone = true; JDViz.refresh(); }
      };
      later(batch);
    }
    return false;
  }
  const thirdText = (found, limit) => {
    const explained = found.explained.slice(0, limit).map(test => `explained by ${fieldInProse(test.c)} (V=${formatV(test.held.effect)} with it held fixed)`);
    const moderated = found.moderated.slice(0, limit).map(test => `moderated by ${fieldInProse(test.c)}: V=${formatV(test.strongest.test.effect)} (${inProse(test.c.name(test.strongest.value))}) to ${formatV(test.weakest.test.effect)} (${inProse(test.c.name(test.weakest.value))})${test.reverses ? ', and the link reverses' : ''}`);
    const more = found.explained.length + found.moderated.length - explained.length - moderated.length;
    return [...explained, ...moderated].join('; ') + (more > 0 ? `; ${more} more in the CSV` : '');
  };

  const FALLBACK_COLOURS = [COLOUR.ink, COLOUR.teal, COLOUR.violet, COLOUR.slate, COLOUR.grey, COLOUR.light];
  function pairSplit(variable) {   // a field's values as a stacked bar's split: its own names and colours where the field has them, the accent for yes
    const dimension = DIMENSION[variable.key];
    if (dimension && variable.values.every(value => dimension.name[value])) return { ...dimension, order: dimension.order.filter(value => variable.values.includes(value)) };
    if (variable.values.includes('yes')) return { label: variable.label, order: ['yes', 'no'], name: { yes: variable.name('yes'), no: variable.name('no') }, colour: { yes: COLOUR.accent, no: COLOUR.light } };
    return { label: variable.label, order: variable.values.slice(), name: Object.fromEntries(variable.values.map(value => [value, variable.name(value)])),
      colour: Object.fromEntries(variable.values.map((value, i) => [value, FALLBACK_COLOURS[Math.min(i, FALLBACK_COLOURS.length - 1)]])) };
  }
  function pairBars(scan, result, keep) {   // the pair as 100% bars: one bar per value of one field, split by the other; a yes-or-no field is the split when only one side is
    const yesNo = variable => variable.values.includes('yes');
    const [across, down] = yesNo(result.a) && !yesNo(result.b) ? [result.b, result.a] : [result.a, result.b];
    const split = pairSplit(down), order = pairSplit(across).order, rows = scan.rows;
    const groups = order.map(value => {
      const index = across.values.indexOf(value);
      return { label: across.name(value), items: rows.filter((ad, i) => across.codes[i] === index && down.codes[i] >= 0 && (!keep || keep(i))) };
    });
    return Site.stackedBars(groups, split, ad => down.value(ad)).html;
  }
  function pairDetail(scan, result) {   // the chart under a pair's row: all ads, then the same bars within the groups of the field that explains or moderates it
    const found = thirdFields(scan, result), explained = found.explained[0], moderated = found.moderated[0];
    const within = (test, strata, lead) => `<div class="sv-pair-held"><p class="sv-pair-held-lead">${lead}</p><div class="sv-pair-multiples">${strata.map(stratum => {
      const index = test.c.values.indexOf(stratum.value);
      const group = test.c.values.includes('yes') ? test.c.name(stratum.value) : `${test.c.label}: ${inProse(test.c.name(stratum.value))}`;   // a yes-or-no group names its field already
      return `<div><p class="sv-pair-multiple-title">${escapeHtml(group)} · V=${formatV(stratum.test.effect)}</p>${pairBars(scan, result, i => test.c.codes[i] === index)}</div>`;
    }).join('')}</div></div>`;
    const biggest = test => test.strata.slice().sort((x, y) => y.test.n - x.test.n).slice(0, 4);
    const verdict = { weak: ', significant but under the 0.10 bar', thin: ', significant but on thin cells', not: `, not significant after correction (Holm ${formatP(result.holm)})` }[result.verdict] || '';
    return `<div class="sv-pair-chart"><p class="sv-pair-multiple-title">All ads · V=${formatV(result.test.effect)}${verdict}</p>${pairBars(scan, result)}</div>`
      + (explained ? within(explained, biggest(explained), `Explained by ${escapeHtml(fieldInProse(explained.c))}: held fixed, it takes the link from V=${formatV(result.test.effect)} to ${formatV(explained.held.effect)}. The same bars within its largest groups:`) : '')
      + (moderated ? within(moderated, [moderated.strongest, moderated.weakest], `Moderated by ${escapeHtml(fieldInProse(moderated.c))}: the link's strength differs between its groups (Holm ${formatP(moderated.holm)})${moderated.reverses ? ', and it runs the other way in one of them' : ''}. Its strongest and weakest groups:`) : '');
  }

  const CARDS = [
    {
      id: 'titles', wide: true,
      fields: () => ['role', 'duty_themes'],
      question: 'How many job titles are there, and does the same title mean the same work?',
      build(rows, settings) {
        const byTitle = tally(rows, ad => cleanTitle(ad.role)), ranked = largest(byTitle), top = ranked.slice(0, 12);
        const rawTitles = new Set(rows.map(ad => String(ad.role || '').trim().toLowerCase())).size;
        const picked = settings.title && byTitle[settings.title] ? settings.title : top[0] && top[0][0];
        const topThree = ranked.slice(0, 3).reduce((sum, [, count]) => sum + count, 0);
        const titleBars = rankedBars(top.map(([title, count]) => ({ label: title, count, total: rows.length, active: title === picked, action: ['title', title] })),
          { value: item => `${item.count}`, valueHead: 'Ads', width: item => 100 * item.count / top[0][1] });
        let profile = { html: note('Loading the duties read from each ad…'), table: null, held: 0 }, difference = '';
        if (view.themeSets && picked) {
          const inTitle = rows.filter(ad => cleanTitle(ad.role) === picked && hasDuties(ad)), others = rows.filter(ad => cleanTitle(ad.role) !== picked && hasDuties(ad));
          const items = THEMES.map(([theme, label]) => ({ label, first: [inTitle.filter(ad => listsTheme(ad, theme)).length, inTitle.length], second: [others.filter(ad => listsTheme(ad, theme)).length, others.length] }))
            .sort((a, b) => Math.abs(shareOf(b.first) - shareOf(b.second)) - Math.abs(shareOf(a.first) - shareOf(a.second)));
          profile = dumbbell(items, { name: `"${picked}" ads (${inTitle.length})`, colour: COLOUR.accent }, { name: `All other ads (${others.length})`, colour: COLOUR.grey });
          difference = ` The biggest difference is ${lower(items[0].label)}: ${shareOf(items[0].first)}% of "${escapeHtml(picked)}" ads against ${shareOf(items[0].second)}% of the rest.`;
        }
        const engineer = byTitle['Analytics Engineer'] || 0, shownTop = ranked.slice(0, 6), rest = rows.length - shownTop.reduce((sum, [, count]) => sum + count, 0);
        const storyBars = rankedBars([...shownTop.map(([title, count]) => ({ label: title, count, total: rows.length, core: title === 'Analytics Engineer' })),
          { label: `The other ${formatCount(ranked.length - shownTop.length)} titles`, count: rest, total: rows.length, rest: true }], { divider: { after: shownTop.length, text: '' } });
        return {
          storyChart: storyBars,
          title: engineer ? `One title leads, but ${formatCount(ranked.length)} names are in use` : undefined,
          stat: `${formatCount(rows.length)} ads use ${formatCount(rawTitles)} different titles. With level words and team names removed, ${formatCount(ranked.length)} remain, and "Analytics Engineer" alone covers ${percent(engineer, rows.length)}% of ads.${difference}`,
          test: view.themeSets ? tallyLine(profile.held, THEMES.length, `kinds of duty differ beyond chance between "${escapeHtml(picked)}" ads and all other ads (two-proportion tests, Holm-corrected)`) : countLine('loading the duties…'),
          takeaway: `Titles bunch on a few names: the top three cover ${percent(topThree, rows.length)}% of ads. But one name covers many jobs${view.themeSets ? `: "${escapeHtml(picked)}" ads differ from the rest on ${plural(profile.held, 'kind')} of duty` : ''}. Pick a title on the left to compare it.`,
          headline: engineer ? `"Analytics Engineer" alone covers ${percent(engineer, rows.length)}% of ads. The next five titles cover ${percent(shownTop.slice(1).reduce((sum, [, count]) => sum + count, 0), rows.length)}%, and the other ${formatCount(ranked.length - shownTop.length)} share the remaining ${percent(rest, rows.length)}%.` : `${formatCount(ranked.length)} job titles remain after cleaning, and the top three cover ${percent(topThree, rows.length)}% of ads.`,
          method: `Titles are cleaned before counting: anything after a dash, comma, bracket or bar is dropped (team names, places, "m/f/d"), and level words such as senior, junior, lead, staff and principal are removed. If that leaves nothing, as in "(Senior) Analytics Engineer", the next part is used. One title is then spelled one way: "Business Intelligence" becomes BI, "and" becomes "&", and a level number at the end is dropped. The comparison uses the duties read from each ad's list of responsibilities, sorted into ${THEMES.length} kinds of work; each dot is the share of ads that list at least one duty of that kind. Ads without a list of responsibilities are left out of the comparison.`,
          chart: { html: `<div class="sv-two"><div>${subheading('Most common titles, after cleaning. Click one to compare.')}${titleBars.html}</div><div>${subheading('Duties in those ads, against all other ads')}${profile.html}</div></div>`, table: profile.table || titleBars.table },
        };
      },
      act(settings, action, value) { if (action === 'title') settings.title = value; },
    },
    {
      id: 'duties', wide: true,
      fields: settings => ['duty_themes', ...{ none: [], stack: ['stack'], level: ['level'], region: ['geo_macro'], ai: ['ai_role'] }[settings.compare]],
      question: 'Which duties do ads list, and where do two kinds of ad part ways?',
      controls: [{ key: 'compare', label: 'Compare', options: [['none', 'All ads'], ['stack', 'dbt vs Power BI'], ['level', 'Junior vs senior and above'], ['region', 'Europe vs NYC metro'], ['ai', 'AI ask vs none']], initial: 'none' },
        { key: 'shown', hidden: true, initial: 3 }],
      build(rows, settings) {
        if (!view.themeSets) return LOADING;
        const shares = themeShares(rows).sort((a, b) => b.count - a.count), withDuties = rows.filter(hasDuties).length, core = shares.slice(0, 4);
        const picked = settings.theme && THEME_NAME[settings.theme] ? settings.theme : shares[0].theme;
        const PAIRS = {
          stack: [ad => DERIVED.stack(ad) === 'dbt', ad => DERIVED.stack(ad) === 'pbi', 'dbt, no Power BI', 'Power BI or Fabric, no dbt'],
          level: [ad => DERIVED.level(ad) === 'junior', ad => ['senior', 'lead'].includes(DERIVED.level(ad)), 'Junior', 'Senior and above'],
          region: [ad => DERIVED.geo_macro(ad) === 'europe', ad => DERIVED.geo_macro(ad) === 'nyc_metro', 'Europe', 'NYC metro'],
          ai: [asksForAi, ad => !asksForAi(ad), 'Asks for AI', 'No AI ask'],
        };
        let chart, stat, test, takeaway;
        if (settings.compare === 'none') {
          chart = rankedBars(shares.map((share, i) => ({ label: share.label, count: share.count, total: share.total, core: i < core.length, active: share.theme === picked, action: ['theme', share.theme] })),
            { divider: { after: core.length, text: `Above: the shared core, in ${percent(core[core.length - 1].count, withDuties)}% to ${percent(core[0].count, withDuties)}% of ads. Below: the edges, where jobs differ.` } });
          stat = `${formatCount(withDuties)} ads have a list of duties to read. The four most common kinds appear in ${percent(core[3].count, withDuties)}% to ${percent(core[0].count, withDuties)}% of them, and ${shares.filter(share => 2 * share.count > withDuties).length} of ${THEMES.length} kinds appear in more than half.`;
          test = countLine('one ad can list several kinds of duty, so the shares add up to more than 100%');
          takeaway = `A core of ${joinList(core.map(share => lower(share.label)))} appears in ${percent(core[3].count, withDuties)}% to ${percent(core[0].count, withDuties)}% of ads. Past that core, each kind of duty appears in fewer ads, and that is where jobs differ.`;
        } else {
          const [isFirst, isSecond, firstName, secondName] = PAIRS[settings.compare];
          const first = rows.filter(ad => hasDuties(ad) && isFirst(ad)), second = rows.filter(ad => hasDuties(ad) && isSecond(ad));
          const items = THEMES.map(([theme, label]) => ({ label, first: [first.filter(ad => listsTheme(ad, theme)).length, first.length], second: [second.filter(ad => listsTheme(ad, theme)).length, second.length], active: theme === picked, action: ['theme', theme] }))
            .sort((a, b) => (shareOf(b.first) - shareOf(b.second)) - (shareOf(a.first) - shareOf(a.second)));
          chart = dumbbell(items, { name: `${firstName} (${first.length})`, colour: COLOUR.accent }, { name: `${secondName} (${second.length})`, colour: COLOUR.ink });
          const most = items[0], least = items[items.length - 1];
          stat = `${firstName} ads list ${lower(most.label)} more often than ${secondName} ads: ${shareOf(most.first)}% against ${shareOf(most.second)}%. The gap runs the other way for ${lower(least.label)}: ${shareOf(least.first)}% against ${shareOf(least.second)}%.`;
          test = tallyLine(chart.held, THEMES.length, `kinds of duty differ beyond chance between the two groups (two-proportion tests, Holm-corrected, n=${first.length + second.length})`);
          takeaway = chart.held ? `The two kinds of ad share the core but part ways on ${plural(chart.held, 'kind')} of duty. The widest gaps are ${lower(most.label)} and ${lower(least.label)}.` : 'Under this filter, the two kinds of ad list much the same duties. No gap holds once chance is allowed for.';
        }
        const byId = Object.fromEntries(rows.map(ad => [ad.jd_id, ad]));
        const lines = ((view.bulletsByTheme || {})[picked] || []).filter(line => byId[line.jd_id]);
        const spread = Math.max(1, Math.floor(lines.length / 24)), sample = lines.filter((_, i) => i % spread === 0).slice(0, settings.shown);
        const evidence = !view.bulletsByTheme ? `<div class="sv-evidence">${note('Loading the lines quoted from each ad…')}</div>` : `<div class="sv-evidence">${subheading(`Real lines from these ads: ${escapeHtml(lower(THEME_NAME[picked]))}, ${formatCount(lines.length)} lines in all. The highlighted words are what matched. Click another kind of duty to change.`)}`
          + (sample.map(line => `<blockquote>${highlight(line.bullet, line.matched_text)}<cite>${escapeHtml(byId[line.jd_id].company)} · ${escapeHtml(byId[line.jd_id].role)}</cite></blockquote>`).join('') || note('No lines under this filter.'))
          + (sample.length < Math.min(lines.length, 24) ? '<button type="button" class="sv-opt sv-more" data-act="more" data-v="6">Show more lines</button>' : '') + '</div>';
        return {
          title: settings.compare === 'none' ? `${core.length} duties make up the shared core of the job` : undefined,
          headline: settings.compare === 'none' ? `Each appears in ${percent(core[core.length - 1].count, withDuties)}% to ${percent(core[0].count, withDuties)}% of ads: ${core.slice(0, -1).map(share => lower(share.label)).join(', ')}, and ${lower(core[core.length - 1].label)}.` : undefined,   // the comma before "and" keeps labels that contain "and" apart
          stat, test, takeaway, base: { n: withDuties, who: 'those with a list of duties to read' },
          method: `Each ad's list of responsibilities is split into single lines, and each line is matched against ${THEMES.length} kinds of work using fixed phrase lists. A line can match more than one kind. A share is the percentage of ads with at least one matching line. Comparisons use a two-proportion test for each kind of duty, then a Holm correction, because testing ${THEMES.length} kinds at once makes a chance gap more likely somewhere. The quoted lines are spread evenly across the matching lines in the current filter.`,
          chart: { html: chart.html, extra: evidence, table: chart.table },
        };
      },
      act(settings, action, value) {
        if (action === 'theme') { settings.theme = value; settings.shown = 3; }
        if (action === 'more') settings.shown += Number(value);
      },
    },
    {
      id: 'stack',
      fields: settings => ['stack', settings.field, ...(settings.level === 'all' ? [] : ['level'])],
      question: 'Does the stack an ad names tell you more about the job than its title?',
      controls: [{ key: 'field', label: 'Show', options: [['autonomy_level', 'Who sets direction'], ['greenfield_vs_fix', 'Build or fix'], ['ai_role', 'AI ask'], ['data_team_maturity', 'Team stage']], initial: 'autonomy_level' },
        { key: 'level', label: 'Level', options: [['all', 'All'], ['mid', 'Mid'], ['senior', 'Senior']], initial: 'all' }],
      build(rows, settings, story) {
        const pool = settings.level === 'all' ? rows : rows.filter(ad => DERIVED.level(ad) === settings.level);
        const groups = groupBy(pool, 'stack'), dimension = DIMENSION[settings.field], lead = dimension.order[0];
        const leadShare = key => { const group = groups.find(item => item.key === key); return group ? [group.items.filter(ad => ad[settings.field] === lead).length, group.items.length] : [0, 0]; };
        const dbt = leadShare('dbt'), powerBi = leadShare('pbi'), test = chiSquareAcross(groups, ad => ad[settings.field], dimension.order);
        const atLevel = settings.level === 'all' ? '' : ` at ${settings.level} level`;
        return {
          stat: `${dimension.name[lead]}: ${shareOf(dbt)}% of dbt ads (n=${dbt[1]}) against ${shareOf(powerBi)}% of Power BI or Fabric ads (n=${powerBi[1]})${atLevel}.${test ? ` The link between stack and ${lower(dimension.label)} is ${strengthWord(test.effect)}.` : ''}`,
          test: significanceLine(test),
          title: settings.field === 'autonomy_level' && holds(test) && shareOf(dbt) > shareOf(powerBi) ? 'dbt ads ask you to set direction more often than Power BI ads' : undefined,
          takeaway: `${dimension.name[lead]} appears in ${shareOf(dbt)}% of dbt ads and ${shareOf(powerBi)}% of Power BI ads${atLevel}. ${holds(test) ? 'The stacks go with different jobs, beyond chance.' : 'Under this filter, the gap could be chance.'} It is a pattern in ads, not proof that a tool causes the work.`,
          method: 'Ads are grouped by the modelling and BI tools they name: dbt without Power BI or Fabric, Power BI or Fabric without dbt, both, or neither. Each bar shows how the chosen reading splits inside a group. The test is a χ² test of independence across all four groups; V (Cramér\'s V) measures how strong the link is, from 0 (none) to 1 (total). Picking a level holds seniority fixed, because Power BI ads include more junior and mid roles.',
          chart: stackedBars(groups, settings.field),
          storyChart: story && holds(test) ? Site.shareBars(groups, ad => ad[settings.field] === lead, { lead: 'dbt', base: 'pbi', measure: `Ads where the hire ${lower(dimension.name[lead])}, by stack` }) : undefined,
        };
      },
    },
    {
      id: 'tools', wide: true,
      fields: () => ['has_*'],
      question: 'When an ad names one tool, which others does it name?',
      controls: [{ key: 'order', label: 'Order', options: [['prevalence', 'Most named first'], ['family', 'By family']], initial: 'family' }],
      build(rows, settings) {
        const FAMILY_ORDER = ['SQL', 'Python', 'Git', 'CI/CD', 'dbt', 'Snowflake', 'Fivetran', 'Looker', 'BigQuery', 'GCP', 'Airflow', 'Dagster', 'Redshift', 'AWS', 'Tableau', 'Databricks', 'Spark', 'Power BI', 'Fabric / Synapse', 'Azure'];
        const naming = Object.fromEntries(TOOLS.map(([tool, field]) => [tool, rows.filter(ad => isTrue(ad[field]))]));
        const order = settings.order === 'family' ? FAMILY_ORDER : TOOLS.map(([tool]) => tool).sort((a, b) => naming[b].length - naming[a].length);
        const pairings = [];
        order.forEach((tool, i) => order.slice(i + 1).forEach(other => {
          const together = naming[tool].filter(ad => isTrue(ad[TOOL_FIELD[other]])).length, expected = naming[tool].length * naming[other].length / (rows.length || 1);
          if (naming[tool].length >= 30 && naming[other].length >= 30 && expected > 0) pairings.push({ a: tool, b: other, lift: together / expected });
        }));
        pairings.sort((first, second) => second.lift - first.lift);
        const grid = heatGrid(order.map(tool => ({ label: `${tool} (${naming[tool].length})` })), order.map(tool => ({ label: tool })), (row, column) => {
          const tool = order[row], other = order[column];
          if (row === column) return { count: naming[tool].length, total: rows.length, self: true, tip: `<b>${percent(naming[tool].length, rows.length)}%</b> of all ads name ${escapeHtml(tool)}<br><span>${naming[tool].length} of ${rows.length}</span>` };
          const together = naming[tool].filter(ad => isTrue(ad[TOOL_FIELD[other]])).length;
          return { count: together, total: naming[tool].length, tip: `<b>${percent(together, naming[tool].length)}%</b> of ${escapeHtml(tool)} ads also name ${escapeHtml(other)}<br><span>${together} of ${naming[tool].length} · ${percent(naming[other].length, rows.length)}% of all ads name ${escapeHtml(other)}</span>` };
        }, { rotate: true, note: 'Read along a row: of the ads that name the tool on the left, the share that also name the tool above. The outlined diagonal is the share of all ads that name the tool.' });
        const strongest = pairings.slice(0, 3);
        return {
          stat: strongest.length ? `The strongest pairings: ${strongest.map(pair => `${escapeHtml(pair.a)} with ${escapeHtml(pair.b)} (${pair.lift.toFixed(1)} times as often as chance)`).join('; ')}. ${percent(naming.SQL.length, rows.length)}% of ads name SQL, so it sits alongside almost everything.` : 'Too few ads under this filter to compare pairs of tools.',
          test: countLine('"times as often as chance" compares how often two tools appear together with how often they would if ads picked them independently; only tools named in at least 30 ads are compared'),
          takeaway: strongest.length ? `Tools come in families. The tightest pair is ${escapeHtml(strongest[0].a)} with ${escapeHtml(strongest[0].b)}, named together ${strongest[0].lift.toFixed(1)} times as often as chance. Read which family an ad belongs to, not only the single tools it names.` : '',
          method: 'A cell is a conditional share: among the ads that name the row\'s tool, the percentage that also name the column\'s tool. The grid is not symmetric, because a rare tool can almost always appear with a common one while the common one rarely appears with it. The pairings use lift: how often two tools appear together, divided by how often they would if ads chose them independently. A lift of 2 means twice as often as chance.',
          chart: grid,
        };
      },
    },
    {
      id: 'mix', wide: true,
      fields: settings => ['has_*', ...(settings.level === 'all' ? [] : ['level'])],
      question: 'Which ads does your set of tools cover, and which tool would open the most new ones?',
      controls: [{ key: 'mine', label: 'Your tools', multiple: true, options: TOOLS.map(([tool]) => [tool, tool]), initial: ['SQL', 'Python', 'dbt'] },
        { key: 'level', label: 'Level', options: [['all', 'All'], ['junior', 'Junior'], ['mid', 'Mid'], ['senior', 'Senior'], ['lead', 'Lead and above']], initial: 'all' }],
      build(rows, settings) {
        const mine = new Set(settings.mine), levelPool = settings.level === 'all' ? rows : rows.filter(ad => DERIVED.level(ad) === settings.level);
        const pool = levelPool.map(toolsNamed).filter(tools => tools.length);
        const covered = pool.filter(tools => tools.every(tool => mine.has(tool))), exact = covered.filter(tools => tools.length === mine.size);
        const oneAway = pool.filter(tools => tools.filter(tool => !mine.has(tool)).length === 1);
        const opens = largest(tally(oneAway, tools => tools.find(tool => !mine.has(tool)))).slice(0, 10);
        const unique = Object.values(tally(pool, tools => tools.slice().sort().join(' + '))).filter(count => count === 1).length;
        const bars = rankedBars(opens.map(([tool, count]) => ({ label: `+ ${tool}`, count, total: pool.length })), { value: item => `+${item.count} ads`, valueHead: 'Ads opened', width: item => 100 * item.count / opens[0][1] });
        const where = settings.level === 'all' ? '' : ` at ${settings.level === 'lead' ? 'lead level and above' : settings.level + ' level'}`;
        return {
          stat: `With ${escapeHtml([...mine].join(', ') || 'no tools')}, you cover ${percent(covered.length, pool.length)}% of ${formatCount(pool.length)} ads${where}: every tool they name is one you have. Another ${formatCount(oneAway.length)} ads are one tool away, and ${plural(exact.length, 'ad')} name exactly your set.`,
          test: countLine('an ad is covered when every one of the 20 tools it names is in your set; ads that name none of them are left out'),
          takeaway: `${percent(unique, pool.length)}% of these ads name a mix of tools no other ad names, so a close match is normal and a perfect one is rare.${opens.length ? ` With your set, the next tool that opens the most ads is ${escapeHtml(opens[0][0])} (+${opens[0][1]}).` : ''}`,
          method: 'Each ad\'s tool set is the subset of 20 common tools it names anywhere in the text. "Covered" means the ad names no tool outside your set. "One tool away" means it names exactly one tool you don\'t have; the bars count those ads by the missing tool, so they show which single tool would open the most new ads. Naming a tool is not the same as requiring it, so read coverage as an upper bound.',
          chart: { html: kpiRow([[`${percent(covered.length, pool.length)}%`, 'of ads covered'], [formatCount(covered.length), 'ads covered'], [formatCount(oneAway.length), 'ads one tool away'], [formatCount(exact.length), 'ads with exactly your set']])
            + subheading('The next tool to learn: ads it would add to your coverage') + (opens.length ? bars.html : note('No ads are one tool away from this set.')), table: bars.table },
        };
      },
    },
    {
      id: 'ai',
      fields: settings => ['ai_role', settings.by],
      question: 'Which ads ask for AI, and do they want you to use it or to build for it?',
      controls: [{ key: 'by', label: 'Split by', options: [['level', 'Level'], ['stack', 'Stack'], ['geo_macro', 'Region'], ['month', 'Month saved']], initial: 'stack' }],
      build(rows, settings) {
        const splitBy = key => (key === 'month' ? monthGroups(rows, 30) : groupBy(rows, key)), roles = DIMENSION.ai_role.order;
        const test = chiSquareAcross(splitBy(settings.by), ad => ad.ai_role, roles);
        const effects = ['level', 'stack', 'geo_macro'].map(key => { const result = chiSquareAcross(splitBy(key), ad => ad.ai_role, roles); return [key, result ? result.effect : 0]; }).sort((a, b) => b[1] - a[1]);
        const users = rows.filter(ad => ad.ai_role === 'ai_user').length, builders = rows.filter(ad => ad.ai_role === 'ai_enabler').length;
        const [strongest, ...rest] = effects;
        return {
          stat: `${percent(users + builders, rows.length)}% of ads ask for AI in some form: ${percent(users, rows.length)}% want you to use AI tools and ${percent(builders, rows.length)}% want you to get data ready for AI. Of level, stack and region, the ask varies most with ${lower(DIMENSION[strongest[0]].label)} (V=${strongest[1].toFixed(2)}, against ${joinList(rest.map(([key, effect]) => `${lower(DIMENSION[key].label)} ${effect.toFixed(2)}`))}).`,
          test: significanceLine(test),
          takeaway: `AI is common in these ads but uneven. Ads ask you to ${builders >= users ? 'build for AI more often than to use AI tools' : 'use AI tools more often than to build for AI'}, and the ask depends more on the ${lower(DIMENSION[strongest[0]].label)} than on anything else here.`,
          method: 'An ad counts as asking for AI when AI is part of the job, not company marketing or a note about the hiring process. "Uses AI tools" means the ad expects you to work with AI assistants, such as Copilot or Cursor. "Builds for AI" means the ad asks you to prepare data, metrics or pipelines that AI products or agents rely on. Months with fewer than 30 ads are left out of the month split. V compares how strongly each split goes with the AI ask.',
          chart: stackedBars(splitBy(settings.by), 'ai_role'),
        };
      },
    },
    {
      id: 'semantic',
      fields: settings => ['ai_role', 'has_semantic_layer', ...(settings.level === 'all' ? [] : ['level'])],
      question: 'Do ads that ask for AI also ask for a semantic layer?',
      controls: [{ key: 'level', label: 'Level', options: [['all', 'All'], ['mid', 'Mid'], ['senior', 'Senior']], initial: 'all' }],
      build(rows, settings, story) {
        const pool = settings.level === 'all' ? rows : rows.filter(ad => DERIVED.level(ad) === settings.level), groups = groupBy(pool, 'ai_role');
        const test = chiSquareAcross(groups, DERIVED.semantic, ['yes', 'no']);
        const namesIt = key => { const group = groups.find(item => item.key === key); return group ? [group.items.filter(ad => DERIVED.semantic(ad) === 'yes').length, group.items.length] : [0, 0]; };
        const builders = namesIt('ai_enabler'), users = namesIt('ai_user'), none = namesIt('none');
        return {
          stat: `${shareOf(builders)}% of ads that ask you to build for AI name a semantic layer, against ${shareOf(users)}% of ads that ask you to use AI tools and ${shareOf(none)}% of ads with no AI ask${settings.level === 'all' ? '' : ` (${settings.level} level only)`}.`,
          test: significanceLine(test),
          title: shareOf(builders) > shareOf(none) && holds(test) ? 'Some of the AI ask is the old metrics work' : undefined,
          headline: shareOf(builders) > shareOf(none) && holds(test) ? `${shareOf(builders)}% of ads that ask you to build for AI name a semantic layer, the place that defines each metric. Only ${shareOf(none)}% of ads with no AI ask do.` : undefined,
          takeaway: shareOf(builders) > shareOf(none) && holds(test) ? 'Ads that ask for AI name a semantic layer more often, beyond chance. Some of the AI work is the old metrics work under a new name.' : 'Under this filter, ads that ask for AI do not name a semantic layer more often beyond chance.',
          method: 'A semantic layer is one place that defines each business metric, such as revenue or active users, so every dashboard and tool returns the same number. The match counts phrases such as "semantic layer" and "metrics layer". Power BI\'s "semantic model" is counted too, because ads use it for the same job. Picking a level rules out the idea that senior ads simply mention more of everything.',
          chart: stackedBars(groups, 'semantic'),
          storyChart: story && holds(test) ? Site.shareBars(groups, ad => DERIVED.semantic(ad) === 'yes', { lead: 'ai_enabler', base: 'none', measure: 'Ads that name a semantic layer, by AI ask' }) : undefined,
        };
      },
    },
    {
      id: 'trend',
      fields: () => ['ai_role', 'month'],
      question: 'Is the share of ads asking for AI rising month by month?',
      build(rows) {
        const months = monthGroups(rows, 30);
        const series = [{ name: 'Any AI ask', colour: COLOUR.accent, points: months.map(month => [month.items.filter(asksForAi).length, month.items.length]) },
          { name: 'Builds for AI', colour: COLOUR.ink, points: months.map(month => [month.items.filter(ad => ad.ai_role === 'ai_enabler').length, month.items.length]) }];
        const test = chiSquare(months.map(month => [month.items.filter(asksForAi).length, month.items.filter(ad => !asksForAi(ad)).length]));
        const first = series[0].points[0], last = series[0].points[series[0].points.length - 1];
        return {
          stat: months.length > 1 ? `In ${months[0].label}, ${shareOf(first)}% of ads asked for AI (n=${first[1]}). In ${months[months.length - 1].label}, ${shareOf(last)}% did (n=${last[1]}). The band on each point shows how far one month can move by chance.` : 'Too few months with 30 or more ads under this filter.',
          test: significanceLine(test, 'months differ'),
          takeaway: `${holds(test) ? 'The months differ beyond chance' : 'The months do not differ beyond chance'}. Ads are longer in some months than others, and longer ads mention more of everything, so read any rise with care.`,
          method: 'Each point is the share of that month\'s ads that ask for AI, with its 95% Wilson range. Months with fewer than 30 ads are left out. The test asks whether the months differ more than chance allows; it does not test a straight-line trend, and it does not hold ad length fixed.',
          chart: months.length > 1 ? levelLines(months.map(month => ({ label: month.short, total: month.items.length })), series) : { html: note('Too few months to draw.'), table: null },
        };
      },
    },
    {
      id: 'disclose', wide: true,
      fields: () => ['geo_region', 'salary_min', 'salary_max', 'work_arrangement', 'interview_stages', 'collaboration_width', 'language_gate_type'],
      question: 'What does an ad tell you, region by region?',
      build(rows) {
        const COLUMNS = [{ label: 'States the pay', plural: 'state the pay', test: statesPay }, { label: 'Says where you work', plural: 'say where you work', test: ad => ad.work_arrangement && ad.work_arrangement !== 'not_stated' },
          { label: 'Describes the interview', plural: 'describe the interview', test: ad => ad.interview_stages != null }, { label: 'Names partner teams', plural: 'name partner teams', test: ad => ad.collaboration_width > 0 },
          { label: 'Names a language requirement', plural: 'name a language requirement', test: ad => ad.language_gate_type && ad.language_gate_type !== 'none' }];
        const regions = regionGroups(rows, 10), groups = [{ label: 'All ads', items: rows }, ...regions];
        const grid = heatGrid(groups.map(group => ({ label: `${group.label} (${group.items.length})` })), COLUMNS, (i, j) => ({ count: groups[i].items.filter(COLUMNS[j].test).length, total: groups[i].items.length }),
          { focus: 0, note: 'Each cell is a share of ads, in percent. Darker means a higher share. The pay column is blue.' });
        const test = chiSquare(regions.map(region => [region.items.filter(statesPay).length, region.items.filter(ad => !statesPay(ad)).length]));
        const told = COLUMNS.map(column => ({ label: column.plural, share: percent(rows.filter(column.test).length, rows.length) })).sort((a, b) => b.share - a.share);
        const payByRegion = regions.filter(region => region.items.length >= 30 && region.key !== 'other').map(region => [region.label, percent(region.items.filter(statesPay).length, region.items.length)]).sort((a, b) => b[1] - a[1]);
        const nyc = regions.find(region => region.key === 'nyc_metro'), nycPay = nyc && nyc.items.length >= 30 ? percent(nyc.items.filter(statesPay).length, nyc.items.length) : null;
        const allPay = percent(rows.filter(statesPay).length, rows.length), bigRegions = regions.filter(region => region.items.length >= 30);
        const payDots = dotPlot(bigRegions.map(region => ({ label: region.label, count: region.items.filter(statesPay).length, total: region.items.length, highlight: region.key === 'nyc_metro', leftover: region.key === 'other' }))
          .sort((a, b) => (a.leftover - b.leftover) || (b.count / b.total - a.count / a.total)), { label: 'All ads', share: allPay }, 'New York law requires a pay range in job ads.');
        const lawLine = nycPay != null && nycPay > 2 * percent(rows.filter(statesPay).length, rows.length) ? ` Where the law asks for pay, ads give it: ${nycPay}% of NYC metro ads state a range.` : '';
        return {
          stat: `Of all ads, ${joinList(told.map(item => `${item.share}% ${item.label}`))}.${payByRegion.length > 1 ? ` Among regions with at least 30 ads, pay is stated most in ${escapeHtml(payByRegion[0][0])} (${payByRegion[0][1]}%) and least in ${escapeHtml(payByRegion[payByRegion.length - 1][0])} (${payByRegion[payByRegion.length - 1][1]}%).` : ''}`,
          test: significanceLine(test, 'pay stated, by region'),
          title: nycPay != null ? 'Most ads leave out the pay, unless the law requires it' : undefined,
          headline: nycPay != null ? `Only ${allPay}% of ads say what the job pays. In NYC metro, where the law asks for a range, ${nycPay}% do.` : undefined,
          storyChart: { html: payDots.html + note('Regions with fewer than 30 ads are left out. Ads with no clear region sit at the bottom, apart from the ranking.'), table: payDots.table },
          takeaway: `An ad asks a lot and tells little. Ads most often ${told[0].label} and ${told[1].label}; few ${told[told.length - 1].label} or ${told[told.length - 2].label}.${lawLine}`,
          method: 'Each column counts ads that state the item at all, however briefly. Pay counts when the ad gives a figure or a range. Interview counts when the ad lists its stages. Partner teams counts when the ad names at least one team you would work with. Regions with fewer than 10 ads under the current filter are left out of the grid but stay in "All ads". The test asks whether the share stating pay differs between regions more than chance allows.',
          chart: grid,
        };
      },
    },
    {
      id: 'payranges', wide: true,
      fields: () => ['salary_min', 'salary_max', 'salary_currency', 'salary_period', 'level', 'geo_region'],
      question: 'Where an ad states the pay, what range does it give at each level?',
      build(rows) {
        const LEVELS = [['mid', 'Mid'], ['senior', 'Senior'], ['lead', 'Lead and above']];
        const yearly = currency => rows.filter(ad => statesPay(ad) && ad.salary_currency === currency && ad.salary_period === 'annual');
        const panels = [['USD', '$'], ['EUR', '€']].map(([currency, symbol]) => {
          const ads = yearly(currency), groups = LEVELS.map(([level, label]) => {
            const items = ads.filter(ad => DERIVED.level(ad) === level).sort((a, b) => (a.salary_min + a.salary_max) - (b.salary_min + b.salary_max));
            return { level, label, items, median: items.length ? Site.median(items.map(ad => (ad.salary_min + ad.salary_max) / 2)) : null };
          });
          return { currency, symbol, ads, groups: groups.filter(group => group.items.length) };
        }).filter(panel => panel.ads.length && panel.groups.length);
        if (!panels.length) return { stat: 'No ad under this filter states a yearly range in USD or EUR.', test: countLine('nothing to compare'), takeaway: 'No ad under this filter states a yearly range in USD or EUR.', chart: { html: note('No ad under this filter states a yearly range in USD or EUR.'), table: null } };
        const money = (symbol, value) => (value ? `${symbol}${Math.round(value / 1000)}k` : `${symbol}0`);
        const few = group => group.items.length < 10;   // a median of a handful of ads moves with one ad, so it is drawn and worded as a hint
        const rising = panels.length === 2 && panels.every(panel => panel.groups.length === LEVELS.length && panel.groups.every((group, i) => !i || group.median > panel.groups[i - 1].median));
        const strips = panel => {
          const top = Math.max(...panel.ads.map(ad => ad.salary_max)), step = top > 300000 ? 100000 : top > 150000 ? 50000 : 25000, ceiling = Math.ceil(top / (step / 2)) * (step / 2);   // the axis ends half a step past the top range, not a whole step
          const at = value => `${(100 * value / ceiling).toFixed(2)}%`;
          const ticks = Array.from({ length: Math.floor(ceiling / step) + 1 }, (_, i) => i * step);
          const groupsHtml = panel.groups.map(group => `<div class="sv-prow${few(group) ? ' sv-pfew' : ''}"><div class="sv-plabel"><b>${escapeHtml(group.label)}</b><span>${plural(group.items.length, 'ad')} · median ${money(panel.symbol, group.median)}${few(group) ? '<em>too few ads to compare</em>' : ''}</span></div>`
            + `<div class="sv-ptrack" style="--rows:${group.items.length}">${ticks.map(tick => `<i class="sv-pgrid" style="left:${at(tick)}"></i>`).join('')}`
            + group.items.map((ad, i) => `<i class="sv-prange" style="left:${at(ad.salary_min)};width:calc(${at(ad.salary_max - ad.salary_min)} + 2px);--row:${i}"></i>`).join('')
            + `<i class="sv-pmedian" style="left:${at(group.median)}"></i></div></div>`).join('');
          const axis = `<div class="sv-prow sv-paxis"><div></div><div class="sv-ptrack">${ticks.map(tick => `<span${tick === ceiling ? ' class="sv-pend"' : ''} style="left:${at(tick)}">${money(panel.symbol, tick)}</span>`).join('')}</div></div>`;
          return `<div class="sv-ppanel">${subheading(`${panel.currency} a year · ${panel.ads.length} ads`)}${groupsHtml}${axis}</div>`;
        };
        const junior = [...yearly('USD'), ...yearly('EUR')].filter(ad => DERIVED.level(ad) === 'junior').length, nyc = yearly('USD').filter(ad => ad.geo_region === 'nyc_metro').length;
        const medians = panel => panel.groups.map(group => `${lower(group.label)} ${money(panel.symbol, group.median)}${few(group) ? ` (only ${plural(group.items.length, 'ad')})` : ''}`).join(', ');
        const inEach = panels.map(panel => `${panel.ads.length} ${panel.currency} ads`).join(' and ');
        return {
          title: rising ? 'Where ads state the pay, each level up pays more' : undefined,
          base: { n: panels.reduce((sum, panel) => sum + panel.ads.length, 0), who: 'those giving a yearly range in USD or EUR' },
          headline: rising ? `These are the ${inEach.replace(' and ', ' and the ')} that give a yearly range. Each currency has its own scale, and nothing is converted.`
            : panels.map(panel => `In the ${panel.ads.length} ${panel.currency} ads that give a yearly range, the median midpoint is ${medians(panel)}.`).join(' '),
          stat: `${inEach} give a yearly range${nyc ? `; ${nyc} of the USD ads are in NYC metro` : ''}. Junior ads are left out: only ${junior} state a yearly range in these currencies.`,
          test: countLine('these are the few ads that state pay, so read them as examples, not as the market rate'),
          takeaway: `Where ads state the pay, the median midpoint is ${panels.map(panel => `${medians(panel)} in ${panel.currency}`).join(', and ')}.`,
          method: 'Each line is one ad, drawn from the lowest to the highest figure it states. The blue line marks the median of the midpoints in each level. Only yearly ranges in USD and EUR are shown; ranges that do not say whether they are yearly or monthly are left out, and no currency is converted. Most USD ads are in NYC metro, where the law requires a range, so they show New York pay.',
          chart: { html: `<div class="sv-pay">${panels.map(strips).join('')}</div>` + note('Each grey line is one ad, from its lowest to its highest figure. The blue line is the median midpoint for the level.' + (panels.some(panel => panel.groups.some(few)) ? ' A pale level with a dashed line has fewer than 10 ads, too few to compare.' : '')),
            table: { head: ['Currency', 'Level', 'Ads', 'Median midpoint', 'Lowest figure', 'Highest figure'], rows: panels.flatMap(panel => panel.groups.map(group => [panel.currency, group.label, group.items.length, money(panel.symbol, group.median), money(panel.symbol, Math.min(...group.items.map(ad => ad.salary_min))), money(panel.symbol, Math.max(...group.items.map(ad => ad.salary_max)))])) } },
        };
      },
    },
    {
      id: 'arrangement',
      fields: settings => ['work_arrangement', settings.by],
      question: 'Remote, hybrid or office: what do ads say, and who says nothing?',
      controls: [{ key: 'by', label: 'Split by', options: [['geo_macro', 'Region'], ['level', 'Level'], ['data_team_maturity', 'Team stage']], initial: 'geo_macro' }],
      build(rows, settings) {
        const groups = groupBy(rows, settings.by), dimension = DIMENSION.work_arrangement, test = chiSquareAcross(groups, ad => ad.work_arrangement, dimension.order);
        const answersGiven = dimension.order.map(value => [dimension.name[value], percent(rows.filter(ad => ad.work_arrangement === value).length, rows.length)]).sort((a, b) => b[1] - a[1]);
        const mostSilent = groups.map(group => [group.label, percent(group.items.filter(ad => ad.work_arrangement === 'not_stated').length, group.items.length)]).sort((a, b) => b[1] - a[1])[0];
        const remote = percent(rows.filter(ad => ad.work_arrangement === 'remote').length, rows.length);
        return {
          stat: `${joinList(answersGiven.map(([name, share]) => `${lower(name)} ${share}%`))}. Silence is highest among ${mostSilent ? `${escapeHtml(lower(mostSilent[0]))} ads (${mostSilent[1]}%)` : '–'}.`,
          test: significanceLine(test),
          takeaway: `The most common answer is ${lower(answersGiven[0][0])} (${answersGiven[0][1]}%), then ${lower(answersGiven[1][0])} (${answersGiven[1][1]}%). Fully remote is ${remote}% of ads.`,
          method: 'The arrangement is read from the ad text. "Not stated" means the ad gives no clue at all; an ad that names an office city but no policy also counts as not stated. The test is a χ² test across all four answers.',
          chart: stackedBars(groups, 'work_arrangement'),
        };
      },
    },
    {
      id: 'language',
      fields: () => ['language_gate_type', 'language_gate_languages', 'geo_region'],
      question: 'Which ads require a language other than English, and which languages?',
      build(rows) {
        const regions = regionGroups(rows, 15), dimension = DIMENSION.language_gate_type;
        const test = chiSquareAcross(regions, ad => ad.language_gate_type || 'none', dimension.order);
        const required = rows.filter(ad => ad.language_gate_type === 'hard');
        const languages = largest(tally(required.flatMap(ad => ad.language_gate_languages || []), language => language)).slice(0, 8);
        const mostRequired = regions.map(region => [region.label, percent(region.items.filter(ad => ad.language_gate_type === 'hard').length, region.items.length)]).sort((a, b) => b[1] - a[1])[0];
        const split = stackedBars(regions, 'language_gate_type');
        const bars = rankedBars(languages.map(([language, count]) => ({ label: language, count, total: required.length })), { value: item => `${item.count}`, valueHead: 'Ads', width: item => 100 * item.count / languages[0][1] });
        return {
          stat: `${percent(required.length, rows.length)}% of ads require a language other than English, and ${percent(rows.filter(ad => ad.language_gate_type === 'soft').length, rows.length)}% name one as a plus.${languages.length ? ` The most required: ${languages.slice(0, 3).map(([language, count]) => `${escapeHtml(language)} (${count} ads)`).join(', ')}.` : ''}`,
          test: significanceLine(test),
          takeaway: test && mostRequired ? `Language requirements are a ${strengthWord(test.effect)} regional pattern${holds(test) ? '' : ' that could be chance here'}: they are most common in ${escapeHtml(mostRequired[0])}, where ${mostRequired[1]}% of ads require one. It is a yes-or-no dealbreaker, so check it first.` : 'It is a yes-or-no dealbreaker, so check it first.',
          method: '"Required" means the ad asks for fluency in a language other than English as a condition. "A plus" means it names the language as welcome but not required. Regions with fewer than 15 ads under the current filter are left out of the split. The language bars count required languages only.',
          chart: { html: split.html + `<div class="sv-sub sv-gap">Languages required, number of ads</div>${bars.html}`, table: split.table },
        };
      },
    },
    {
      id: 'ladder', wide: true,
      fields: settings => ['level', ...settings.pick.flatMap(key => metricFields(METRIC_BY_KEY[key]))],
      question: 'What changes from one level to the next, and what stays the same?',
      controls: [{ key: 'pick', label: 'Follow', multiple: true, limit: 4, options: METRICS.map(metric => [metric.key, metric.label]), initial: ['direction', 'mentor', 'sql'] }],
      build(rows, settings, story) {
        const levels = DIMENSION.level.order.map(level => ({ label: DIMENSION.level.name[level], items: rows.filter(ad => DERIVED.level(ad) === level) }));
        const palette = story ? [COLOUR.accent, '#5b8def', COLOUR.ink] : [COLOUR.accent, COLOUR.ink, COLOUR.teal, COLOUR.slate];   // on the story page the two climbing asks are blue and the flat one is the dark comparison
        const picked = settings.pick.map(key => METRIC_BY_KEY[key]).filter(metric => metric && (!metric.theme || view.themeSets));
        const series = picked.map((metric, i) => ({ name: metric.label, colour: palette[i], points: levels.map(level => measure(level.items, metric)) }));
        const verdicts = series.map(line => {
          const test = chiSquare(line.points.map(([count, total]) => [count, total - count])), change = shareOf(line.points[line.points.length - 1]) - shareOf(line.points[0]);
          return { name: line.name, test, kind: !holds(test) || Math.abs(change) < 10 ? 'flat' : change > 0 ? 'climbs' : 'falls' };
        });
        const phrase = (kind, singular, several) => { const names = verdicts.filter(item => item.kind === kind).map(item => lower(item.name)); return names.length ? `${joinList(names)} ${names.length === 1 ? singular : several}` : null; };
        const parts = [phrase('climbs', 'climbs', 'climb'), phrase('falls', 'falls', 'fall'), phrase('flat', 'stays flat', 'stay flat')].filter(Boolean);
        const climbing = verdicts.filter(item => item.kind === 'climbs'), flat = verdicts.find(item => item.kind === 'flat');
        return {
          stat: series.map(line => `${escapeHtml(line.name)}: ${shareOf(line.points[0])}% of junior ads, ${shareOf(line.points[line.points.length - 1])}% of lead ads`).join('. ') + '.',
          test: verdicts.map(item => significanceLine(item.test, escapeHtml(item.name))).join('<br>'),
          title: climbing.length && flat ? `The asks to lead climb with level, while ${flat.name} stays flat` : undefined,
          takeaway: parts.length ? `Of what you picked, ${parts.join('; ')} from junior to lead. Pick other asks to see which climb.` : 'Pick something to follow up the ladder.',
          headline: climbing.length && flat ? `Each line follows one ask from junior to lead. ${climbing.length === 1 ? 'One of them climbs' : `${climbing.length} of them climb`}, and ${flat.name} stays about the same.`
            : series.length ? series.map((line, i) => {
            const shares = line.points.map(shareOf);
            return verdicts[i].kind === 'flat' ? `${line.name} stays between ${Math.min(...shares)}% and ${Math.max(...shares)}% at every level.`
              : `${line.name} ${verdicts[i].kind === 'climbs' ? 'climbs' : 'falls'} from ${shares[0]}% of junior ads to ${shares[shares.length - 1]}% of lead ads.`;
          }).join(' ') : '',
          method: 'Each line is the share of ads at each level that ask for the chosen thing, with its 95% range. Duty lines count only ads whose list of responsibilities was read. Each test asks whether the share differs across the four levels more than chance allows. A line counts as climbing or falling when it moves 10 points or more from junior to lead and the test holds. These are ads for outside hires, not a company\'s promotion rules, so read the climb as what employers ask a new person at each level.',
          chart: levelLines(levels.map(level => ({ label: level.label, total: level.items.length })), series),
        };
      },
    },
    {
      id: 'levelduties', wide: true,
      fields: () => ['level', 'duty_themes'],
      question: 'Which kinds of work grow with seniority, and which shrink?',
      build(rows) {
        if (!view.themeSets) return LOADING;
        const levels = DIMENSION.level.order.map(level => ({ label: DIMENSION.level.name[level], items: rows.filter(ad => DERIVED.level(ad) === level && hasDuties(ad)) }));
        const themes = THEMES.map(([theme, label]) => {
          const shares = levels.map(level => [level.items.filter(ad => listsTheme(ad, theme)).length, level.items.length]);
          return { label, shares, change: shareOf(shares[3]) - shareOf(shares[0]), test: chiSquare(shares.map(([count, total]) => [count, total - count])) };
        }).sort((a, b) => b.change - a.change);
        const adjusted = holm(themes.map(theme => (theme.test ? theme.test.p : null))), held = adjusted.filter(pValue => pValue != null && pValue < 0.05).length;
        const grid = heatGrid(themes.map(theme => ({ label: theme.label })), levels.map(level => ({ label: `${level.label} (${level.items.length})` })), (i, j) => ({ count: themes[i].shares[j][0], total: themes[i].shares[j][1] }), {
          extra: { label: 'Junior → lead', value: i => `<span class="${adjusted[i] != null && adjusted[i] < 0.05 ? 'sv-held' : ''}">${signed(themes[i].change)}</span>` },
          note: 'Each cell is the share of ads at that level that list the kind of duty. The last column is the change from junior to lead and above, in percentage points; bold changes hold across the four levels after a Holm correction.' });
        const rising = themes.slice(0, 3), falling = themes[themes.length - 1];
        return {
          stat: `From junior to lead, ${joinList(rising.map(theme => `${lower(theme.label)} ${signed(theme.change)}`))} points.${falling.change < 0 ? ` ${falling.label} moves ${falling.change} points.` : ''}`,
          test: tallyLine(held, THEMES.length, 'kinds of duty differ across levels beyond chance (χ² per kind, Holm-corrected)'),
          takeaway: `Seniority adds ${joinList(rising.map(theme => lower(theme.label)))}. ${falling.change < 0 ? `It lets go of little: the biggest fall is ${lower(falling.label)}, ${falling.change} points.` : 'Nothing falls from junior to lead.'}`,
          method: `Each kind of duty is tested across the four levels with a χ² test, then the ${THEMES.length} tests are corrected together (Holm). Rows are sorted by the change from junior to lead and above. With ${levels[0].items.length} junior ads and ${levels[3].items.length} lead ads, the end columns carry the widest ranges.`,
          chart: grid,
        };
      },
    },
    {
      id: 'levels', wide: true,
      fields: settings => ['level', settings.by],
      question: 'How many ads are there at each level, and where are the junior ones?',
      controls: [{ key: 'by', label: 'Split by', options: [['geo_macro', 'Region'], ['stack', 'Stack'], ['data_team_maturity', 'Team stage']], initial: 'geo_macro' }],
      build(rows, settings) {
        const isJunior = ad => DERIVED.level(ad) === 'junior', groups = groupBy(rows, settings.by);
        const test = chiSquareAcross(groups, ad => (isJunior(ad) ? 'junior' : 'other'), ['junior', 'other']);
        const juniors = rows.filter(isJunior).length, seniorPlus = rows.filter(ad => ['senior', 'lead'].includes(DERIVED.level(ad))).length, ratio = juniors ? Math.round(seniorPlus / juniors) : null;
        const highest = groups.map(group => [group.label, percent(group.items.filter(isJunior).length, group.items.length), group.items.length]).sort((a, b) => b[1] - a[1])[0];
        const withAll = Object.assign([{ label: 'All ads', items: rows }, ...groups], { label: groups.label });
        return {
          stat: `${ratio ? `There is 1 junior ad for every ${ratio} at senior level or above (${juniors} against ${formatCount(seniorPlus)}).` : 'No junior ads under this filter.'} Junior ads are ${percent(juniors, rows.length)}% of all ads.${highest ? (test && test.p < 0.05 ? ` The junior share is highest among ${escapeHtml(highest[0])} ads (${highest[1]}% of ${formatCount(highest[2])}).` : ` The junior share is about the same in every group; the highest, ${escapeHtml(highest[0])} at ${highest[1]}% of ${formatCount(highest[2])} ads, is within chance.`) : ''}`,
          test: significanceLine(test, 'junior share differs'),
          title: ratio && ratio >= 3 ? 'Few ads open the door to juniors' : undefined,
          takeaway: ratio ? `For every junior ad there are ${ratio} at senior level or above. Today's juniors are the seniors teams will need in five years, and these ads open few doors for them.` : 'No junior ads under this filter.',
          method: 'Level is read from each ad: junior, mid, senior, and lead and above (lead, staff and manager together). The ads come from one person\'s job search, which leans senior, so read the ratio as this snapshot\'s, not the market\'s. The test asks whether the junior share differs between the groups more than chance allows.',
          chart: stackedBars(withAll, 'level', group => `junior ${percent(group.items.filter(isJunior).length, group.items.length)}%`),
          storyChart: unitChart([{ label: 'Junior', count: juniors, colour: COLOUR.accent }, { label: 'Mid', count: rows.filter(ad => DERIVED.level(ad) === 'mid').length, colour: '#c4c8ce' },
            { label: 'Senior or above', count: seniorPlus, colour: COLOUR.ink }, { label: 'Level not stated', count: rows.filter(ad => !DERIVED.level(ad)).length, colour: '#e5e5e1' }].filter(part => part.count)),
        };
      },
    },
    {
      id: 'juniorask', wide: true,
      fields: () => ['level', ...METRICS.flatMap(metricFields)],
      question: 'What do junior ads ask for, compared with mid-level ads?',
      build(rows) {
        const juniors = rows.filter(ad => DERIVED.level(ad) === 'junior'), mids = rows.filter(ad => DERIVED.level(ad) === 'mid');
        const items = METRICS.filter(metric => !metric.theme || view.themeSets).map(metric => ({ label: metric.label, first: measure(juniors, metric), second: measure(mids, metric) }))
          .sort((a, b) => (shareOf(b.first) - shareOf(b.second)) - (shareOf(a.first) - shareOf(a.second)));
        const chart = dumbbell(items, { name: `Junior (${juniors.length})`, colour: COLOUR.accent }, { name: `Mid (${mids.length})`, colour: COLOUR.teal });
        const most = items[0], least = items[items.length - 1];
        return {
          stat: `${juniors.length} junior ads against ${formatCount(mids.length)} mid-level ads. Junior ads ask for ${lower(most.label)} more often (${shareOf(most.first)}% against ${shareOf(most.second)}%), and for ${lower(least.label)} less often (${shareOf(least.first)}% against ${shareOf(least.second)}%).`,
          test: tallyLine(chart.held, items.length, 'asks differ beyond chance between junior and mid-level ads (two-proportion tests, Holm-corrected)'),
          takeaway: `${chart.held ? `${plural(chart.held, 'ask')} of ${items.length} differ beyond chance; the rest are close.` : 'No ask differs beyond chance.'} The first step asks for much the same as the next one, so a junior title does not mean a lighter ask.`,
          method: `Each row compares the share of junior ads and of mid-level ads that ask for something. Duty rows count only ads whose list of responsibilities was read. With ${juniors.length} junior ads, a gap needs to be large to hold after the Holm correction, so a thin gap here is not evidence of no difference.`,
          chart,
        };
      },
    },
    {
      id: 'juniorlist', wide: true,
      fields: () => ['level', 'company', 'role', 'geo_region', 'language_gate_type', 'language_gate_languages', 'work_arrangement', 'ai_role', 'salary_min', 'salary_max', 'salary_currency', 'has_*'],
      question: 'What does each junior ad actually say?',
      controls: [{ key: 'only', label: 'Show', multiple: true, options: [['english', 'No other language required'], ['ai', 'Asks for AI'], ['remote', 'Remote or hybrid'], ['pay', 'States the pay']], initial: [] },
        { key: 'search', label: 'Search', search: true, initial: '' }, { key: 'shown', hidden: true, initial: 12 }],
      build(rows, settings) {
        const FILTERS = { english: ad => ad.language_gate_type !== 'hard', ai: asksForAi, remote: ad => ['remote', 'hybrid'].includes(ad.work_arrangement), pay: statesPay };
        const juniors = rows.filter(ad => DERIVED.level(ad) === 'junior'), term = settings.search.trim().toLowerCase();
        const matching = juniors.filter(ad => settings.only.every(key => FILTERS[key](ad)))
          .filter(ad => !term || [ad.company, ad.role, ad.job_location, ...toolsNamed(ad)].join(' ').toLowerCase().includes(term))
          .sort((a, b) => String(b.jd_id).localeCompare(String(a.jd_id)));
        const language = ad => (ad.language_gate_type === 'hard' ? `${(ad.language_gate_languages || []).join(', ')} required` : ad.language_gate_type === 'soft' ? 'another language a plus' : 'English only');
        const card = ad => `<article class="sv-job"><header><b>${escapeHtml(ad.company)}</b><span>${escapeHtml(REGION_NAME[ad.geo_region] || ad.geo_region || '')}</span></header>`
          + `<a href="${escapeHtml(ad.source_url || '#')}" target="_blank" rel="noopener">${escapeHtml(ad.role)}<span class="sr-only"> (opens in a new tab)</span></a><p>${escapeHtml(ad.job_location || '')}</p>`
          + `<div class="sv-chips">${toolsNamed(ad).slice(0, 7).map(tool => `<span>${escapeHtml(tool)}</span>`).join('')}</div>`
          + `<dl><dt>Language</dt><dd>${escapeHtml(language(ad))}</dd><dt>Work</dt><dd>${escapeHtml(DIMENSION.work_arrangement.name[ad.work_arrangement] || '–')}</dd>`
          + `<dt>AI</dt><dd>${escapeHtml(DIMENSION.ai_role.name[ad.ai_role] || '–')}</dd><dt>Pay</dt><dd>${statesPay(ad) ? `${formatCount(ad.salary_min)}–${formatCount(ad.salary_max)} ${escapeHtml(ad.salary_currency || '')}` : 'not stated'}</dd></dl></article>`;
        const remaining = matching.length - settings.shown;
        return {
          stat: `${juniors.length} junior ads. ${percent(juniors.filter(ad => ad.language_gate_type === 'hard').length, juniors.length)}% require a language other than English, ${percent(juniors.filter(asksForAi).length, juniors.length)}% ask for AI, ${percent(juniors.filter(FILTERS.remote).length, juniors.length)}% offer remote or hybrid work and ${percent(juniors.filter(statesPay).length, juniors.length)}% state the pay.`,
          test: countLine(`${matching.length} of ${juniors.length} match the filters; showing ${Math.min(matching.length, settings.shown)}, newest first`),
          takeaway: 'Every junior ad in the snapshot, read one by one. Filter to the ones you could apply to today, and open the original to read it in full.',
          method: 'These are the ads read as junior level. The tools are the ones the ad names; the language, work and AI lines are what the ad says, read by a language model. Search matches the employer, title, place and tools.',
          chart: { html: `<div class="sv-jobs">${matching.slice(0, settings.shown).map(card).join('') || note('No junior ads match these filters.')}</div>`
            + (remaining > 0 ? `<button type="button" class="sv-opt sv-more" data-act="more" data-v="12">Show ${Math.min(12, remaining)} more of ${remaining}</button>` : ''), table: null },
        };
      },
      act(settings, action, value) { if (action === 'more') settings.shown += Number(value); },
    },
    {
      id: 'pairs', wide: true,
      question: 'Every pair of fields, tested: which ones go together beyond chance?',
      controls: [{ key: 'kind', label: 'Pairs of', options: PAIR_KINDS, initial: 'all' },
        { key: 'verdict', label: 'Show', options: [['holds', 'Hold'], ['weak', 'Significant, weak'], ['thin', 'Significant, thin cells'], ['not', 'Not significant']], initial: 'holds' },
        { key: 'shown', hidden: true, initial: 25 }, { key: 'open', hidden: true, initial: '' }],
      build(rows, settings) {
        if (!view.themeSets) return LOADING;
        const scan = scanPairs(rows), results = scan.results, tally = verdict => results.filter(result => result.verdict === verdict).length;
        const held = results.filter(result => result.verdict === 'holds'), strongest = held[0];
        const thirdReady = thirdFieldsOfHeld(scan);
        const checked = held.filter(result => result.inEurope), inEurope = checked.filter(result => holdsIn(result.inEurope)).length;
        const listed = results.filter(result => result.verdict === settings.verdict && (settings.kind === 'all' || result.kind === settings.kind));
        const remaining = listed.length - settings.shown;
        const code = variable => `<a href="methodology.html#field-${escapeHtml(variable.field)}"><code>${escapeHtml(variable.code)}</code></a>`;
        const europeCell = result => (result.inEurope === null ? '–' : result.inEurope === undefined ? 'too few'   // a verdict only where the pair holds overall: the Europe rerun is not corrected, so on other pairs it would be a fresh, uncorrected test
          : result.verdict === 'holds' ? `${holdsIn(result.inEurope) ? 'holds' : 'does not'} (V=${formatV(result.inEurope.effect)})` : `V=${formatV(result.inEurope.effect)}`);
        const pairId = result => `${result.a.key}|${result.b.key}`, onScreen = listed.slice(0, settings.shown).map(pairId);
        const open = settings.open === 'none' ? '' : onScreen.includes(settings.open) ? settings.open : (onScreen[0] || '');   // the first pair opens until the reader picks another or closes it
        settings.openNow = open;
        const body = listed.slice(0, settings.shown).map((result, index) => {
          const gap = biggestGap(result), third = thirdText(thirdFields(scan, result), 1), id = pairId(result), isOpen = id === open, detail = `sv-pair-detail-${index}`;
          return `<tr class="sv-pair-main"><th scope="row">${code(result.a)} × ${code(result.b)}<span class="sv-pair-label">${escapeHtml(result.a.label)} × ${escapeHtml(result.b.label)}</span><button type="button" class="sv-opt sv-pair-toggle" data-act="open" data-v="${escapeHtml(id)}" aria-expanded="${isOpen}" aria-controls="${detail}">${isOpen ? 'Hide chart' : 'Show chart'}</button></th>`
            + `<td>${formatCount(result.test.n)}</td><td>${formatV(result.test.effect)}<span class="sv-vbar" aria-hidden="true"><span style="width:${Math.min(100, 100 * result.test.effect)}%"></span></span></td><td>${formatP(result.holm)}</td><td class="sv-pair-gap">${gap ? escapeHtml(gap) : '–'}</td><td>${europeCell(result)}</td></tr><tr class="sv-pair-third"><td colspan="6"><div class="sv-pair-held">Third fields: ${third ? escapeHtml(third) : 'none found'}</div></td></tr>`
            + `<tr class="sv-pair-detail" id="${detail}"${isOpen ? '' : ' hidden'}><td colspan="6">${isOpen ? pairDetail(scan, result) : ''}</td></tr>`;
        }).join('');
        const table = `<div class="sv-tablewrap" tabindex="0" role="group" aria-label="Pairs of fields, scrolls sideways"><table class="sv-table sv-pairs"><thead><tr><th scope="col">Pair</th><th scope="col">Ads</th><th scope="col">V</th><th scope="col">Holm p</th><th scope="col">Biggest gap</th><th scope="col">Within Europe</th></tr></thead><tbody>${body}</tbody></table></div>`;
        const download = { head: ['field_a', 'field_b', 'ads', 'chi_square', 'df', 'p', 'holm_p', 'cramers_v', 'share_of_cells_expected_below_5', 'verdict', 'europe_v', 'europe_p', 'biggest_gap', 'explained_by', 'moderated_by'],
          rows: results.map(result => [result.a.key, result.b.key, result.test.n, result.test.statistic.toFixed(2), result.test.freedom, result.test.p, result.holm, result.test.effect.toFixed(3), result.thin.toFixed(2), result.verdict,
            result.inEurope ? result.inEurope.effect.toFixed(3) : '', result.inEurope ? result.inEurope.p : '', biggestGap(result) || '',
            ...(found => (!found ? ['', ''] : [found.explained.map(test => `${test.c.key} (V=${test.held.effect.toFixed(3)})`).join('; '),
              found.moderated.map(test => `${test.c.key} (holm_p=${test.holm.toPrecision(2)}, V ${test.strongest.test.effect.toFixed(3)} where ${test.strongest.value}, ${test.weakest.test.effect.toFixed(3)} where ${test.weakest.value}${test.reverses ? ', reverses' : ''})`).join('; ')]))(thirdReady && result.verdict === 'holds' ? thirdFields(scan, result) : null)]) };
        const thirds = thirdReady ? held.map(result => thirdFields(scan, result)) : [];
        const thirdLine = thirdReady ? ` Of the ${formatCount(held.length)} that hold, ${thirds.filter(found => found.explained.length).length} are explained by a third field and ${thirds.filter(found => found.moderated.length).length} are moderated by one.` : ' Third fields are still being worked out.';
        const byKind = PAIR_KINDS.slice(1).map(([kind, label]) => `${lower(label)} ${held.filter(result => result.kind === kind).length}`).join(', ');
        return {
          stat: `${formatCount(results.length)} pairs tested from ${scan.variables} fields. ${formatCount(held.length)} hold, ${tally('weak')} are significant but weak, ${tally('thin')} are significant but rest on thin cells, and ${formatCount(tally('not'))} are not significant. ${scan.skipped} more pairs are left out because both sides measure the same signal. The pairs that hold, by kind: ${byKind}.${thirdLine}`,
          test: countLine(`χ² test of independence on every pair, Holm-corrected across all ${formatCount(results.length)} tests; "hold" means Holm p below 0.05, Cramér's V of 0.10 or more, and no more than a fifth of cells expected below 5`),
          takeaway: strongest ? `${formatCount(held.length)} of ${formatCount(results.length)} pairs hold. The strongest is ${escapeHtml(fieldInProse(strongest.a))} × ${escapeHtml(fieldInProse(strongest.b))}, V=${formatV(strongest.test.effect)}. ${inEurope} of the ${checked.length} that can be checked still hold within European ads alone.${thirdReady ? thirdLine : ''}` : 'No pair holds under these filters.',
          method: `Every field is crossed with every other: the classifier's readings, level, region, stack, whether the ad states the pay or the interview, the ad's language, each tool flag and each kind of duty. A pair is tested only where at least 30 ads have a value on both sides. Duty themes count English-language ads only: their phrase lists are in English, so an ad in another language would seem to list fewer duties. Pairs that would measure one signal twice are left out: a stack and the tools that define it, and each duty theme whose phrases match a classification's own rules. The Holm correction runs across every pair tested, whatever the filter above shows. "Biggest gap" is the group, of 30 ads or more, whose share differs most from all ads. "Within Europe" reruns the test on European ads only, without a further correction, as a check that region is not behind the link; it gives a verdict only for pairs that hold overall, and shows just V for the rest. Tools and duties that appear together often share a cause: read those rows as co-occurrence. The readings come from one model reading one text, so two readings can move together partly because of how the model reads, and a pair with the ad's language can reflect how it reads other languages. Readings marked rough on the methodology page are included. "Third fields" holds each other field fixed in turn, using only its groups of 30 ads or more with no more than a fifth of cells expected below 5, and only where those groups cover four in five of the pair's ads. A link is "explained by" a field when, with that field held fixed, it loses more than half its strength and no longer holds. That field may sit between the two (a mediator) or drive both (a common cause): ads alone cannot tell which. A link is "moderated by" a field when its strength differs between that field's groups: a three-way interaction test (G² against a model with every two-way link but no three-way term), Holm-corrected across the fields tried for that pair, with the strongest group at V of 0.10 or more and at least 0.10 above the weakest. "Reverses" means the link runs one way in one group and the other way in another. The table shows the strongest of each; the CSV lists them all for the pairs that hold.`,
          chart: { html: `<div>${listed.length ? table : note('No pairs of this kind have this verdict under these filters.')}`
            + (remaining > 0 ? `<button type="button" class="sv-opt sv-more" data-act="more" data-v="25">Show ${Math.min(25, remaining)} more of ${remaining}</button>` : '')
            + `<p>${csvLink(download, 'every-pair-tested')}</p></div>`, table: null },
        };
      },
      act(settings, action, value) {
        if (action === 'more') settings.shown += Number(value);
        if (action === 'open') settings.open = settings.openNow === value ? 'none' : value;
      },
    },
    {
      id: 'record',
      fields: settings => ['jd_id', 'company', 'geo_region', 'jd_language', ...(settings.split === 'level' ? ['level'] : [])],
      question: 'Which ads sit behind these numbers, and when were they saved?',
      controls: [{ key: 'by', label: 'Group', options: [['week', 'By week'], ['month', 'By month']], initial: 'month' }, { key: 'split', label: 'Split', options: [['all', 'All ads'], ['level', 'By level']], initial: 'level' }],
      build(rows, settings) {
        const dated = rows.filter(ad => /^\d{4}-\d{2}-\d{2}/.test(ad.jd_id)), dates = dated.map(ad => ad.jd_id.slice(0, 10)).sort();
        const employers = new Set(rows.map(ad => ad.company)).size, mostFromOne = Math.max(0, ...Object.values(tally(rows, ad => ad.company)));
        const english = rows.filter(ad => ad.jd_language === 'en').length, regions = new Set(rows.map(ad => ad.geo_region)).size, languages = new Set(rows.map(ad => ad.jd_language)).size;
        const asDay = text => { const date = new Date(text + 'T00:00:00Z'); return `${date.getUTCDate()} ${MONTH_NAME[date.getUTCMonth()]} ${date.getUTCFullYear()}`; };
        const mondayOf = text => { const date = new Date(text + 'T00:00:00Z'); date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7)); return date.toISOString().slice(0, 10); };
        const bins = settings.by === 'month' ? monthGroups(rows) : [...new Set(dates.map(mondayOf))].sort().map(monday => ({
          label: `Week of ${asDay(monday)}`, short: `${Number(monday.slice(8))} ${MONTH_NAME[Number(monday.slice(5, 7)) - 1].slice(0, 3)}`, items: dated.filter(ad => mondayOf(ad.jd_id.slice(0, 10)) === monday) }));
        const busiest = bins.slice().sort((a, b) => b.items.length - a.items.length)[0], columns = timeColumns(bins, settings.split === 'level' ? 'level' : null);
        return {
          stat: `${formatCount(rows.length)} ads from ${plural(employers, 'employer')} in ${plural(regions, 'region')}, saved between ${dates.length ? asDay(dates[0]) : '–'} and ${dates.length ? asDay(dates[dates.length - 1]) : '–'}. ${percent(english, rows.length)}% are written in English${languages > 1 ? `; the rest use ${plural(languages - 1, 'other language')}` : ''}. The busiest ${settings.by} was ${busiest ? escapeHtml(busiest.label) : '–'}, with ${busiest ? busiest.items.length : 0} ads.`,
          test: countLine(`no employer has more than ${mostFromOne} ads, so one big hirer cannot tilt a share on its own`),
          takeaway: 'These ads come from one person\'s job search, and most are in English. Read every share as this snapshot\'s habit, not the whole market\'s size.',
          method: 'Each ad was saved from LinkedIn or a company\'s own careers page, then read by a language model against a fixed set of questions: level, team stage, who sets direction, the tools named, the AI ask, what the ad states about pay and work arrangement, and the duties in its list of responsibilities. The search followed one person\'s interests, so senior roles and English-language ads are over-represented, and some regions appear only once a search reached them. Later snapshots can be compared with this one, which is why the dates matter.',
          chart: { html: kpiRow([[formatCount(rows.length), 'ads'], [formatCount(employers), 'employers'], [regions, 'regions'], [languages, 'ad languages'], [`${percent(english, rows.length)}%`, 'written in English']]) + columns.html, table: columns.table },
        };
      },
    },
  ];
  const CARD_BY_ID = Object.fromEntries(CARDS.map(card => [card.id, card]));

  /* ── the headline figures: one live number per finding the story leads with ── */
  const rangeText = (count, total) => { const [low, high] = Site.wilsonRange(count, total); return `${Math.round(low)}–${Math.round(high)}%`; };
  function figures(rows) {
    const juniors = rows.filter(ad => DERIVED.level(ad) === 'junior').length, seniorPlus = rows.filter(ad => ['senior', 'lead'].includes(DERIVED.level(ad))).length;
    const ai = rows.filter(asksForAi).length, pay = rows.filter(statesPay).length;
    return [   // share and ratio feed the exported picture: a square per percent, or one square per ad in the ratio
      { key: 'titles', value: formatCount(Object.keys(tally(rows, ad => cleanTitle(ad.role))).length), label: 'different job titles, once level words and spellings are tidied', link: '#job' },
      { key: 'ai', value: `${percent(ai, rows.length)}%`, share: percent(ai, rows.length), range: rangeText(ai, rows.length), label: 'of ads ask for AI in some form', link: '#ai' },
      { key: 'pay', value: `${percent(pay, rows.length)}%`, share: percent(pay, rows.length), range: rangeText(pay, rows.length), label: 'of ads state the pay', link: '#unsaid' },
      { key: 'juniors', value: juniors ? `${Math.round(seniorPlus / juniors)} to 1` : '–', ratio: juniors ? Math.round(seniorPlus / juniors) : null, label: 'senior ads for every junior ad', link: '#door' },
    ];
  }
  function savedSpan(rows) {   // "April to November 2026", from the dates the ads were saved
    const months = rows.map(DERIVED.month).filter(month => /^\d{4}-\d{2}$/.test(month)).sort();
    if (!months.length) return '';
    const [first, last] = [months[0], months[months.length - 1]], name = month => MONTH_NAME[Number(month.slice(5)) - 1];
    return first.slice(0, 4) === last.slice(0, 4) ? `${name(first)} to ${name(last)} ${last.slice(0, 4)}` : `${name(first)} ${first.slice(0, 4)} to ${name(last)} ${last.slice(0, 4)}`;
  }

  /* ── rendering ── */
  function controlsHtml(card, settings) {
    return (card.controls || []).filter(control => !control.hidden).map(control => {
      if (control.search) return `<label class="sv-ctl"><span class="sv-ctl-label">${escapeHtml(control.label)}</span><input type="search" class="sv-search" data-ctl="${control.key}" value="${escapeHtml(settings[control.key])}" placeholder="Employer, title, place or tool"></label>`;
      const pressed = value => (control.multiple ? settings[control.key].includes(value) : settings[control.key] === value);
      return `<div class="sv-ctl" role="group" aria-label="${escapeHtml(control.label)}"><span class="sv-ctl-label">${escapeHtml(control.label)}</span>`
        + control.options.map(([value, label]) => `<button type="button" class="sv-opt" data-ctl="${control.key}" data-v="${escapeHtml(value)}" aria-pressed="${pressed(value)}">${escapeHtml(label)}</button>`).join('') + '</div>';
    }).join('');
  }
  function unitChart(parts) {   // 100 squares, one per per cent of ads, shared out by largest remainder so they always add to 100
    const total = parts.reduce((sum, part) => sum + part.count, 0) || 1, exact = parts.map(part => 100 * part.count / total), squares = exact.map(Math.floor);
    exact.map((value, i) => [value - squares[i], i]).sort((a, b) => b[0] - a[0]).slice(0, 100 - squares.reduce((sum, value) => sum + value, 0)).forEach(([, i]) => { squares[i] += 1; });
    const grid = parts.map((part, i) => `<i style="background:${part.colour}"></i>`.repeat(squares[i])).join('');
    const key = parts.map((part, i) => `<li><i style="background:${part.colour}"></i><b>${squares[i]}%</b> ${escapeHtml(part.label)} <span>${formatCount(part.count)} ads</span></li>`).join('');
    return {
      html: `<div class="sv-units"><div class="sv-ugrid" aria-hidden="true">${grid}</div><div class="sv-ukey"><ul>${key}</ul>`
        + `<p class="sv-unote">Each square is 1% of ads, about ${formatCount(Math.round(total / 100))} ads.</p></div></div>`,
      table: { head: ['', 'Share', 'Count'], rows: parts.map(part => [part.label, `${percent(part.count, total)}%`, `${part.count} of ${total}`]) },
    };
  }
  function csvLink(table, name) {   // the same rows as the table, as a file a reader can open in a spreadsheet
    const cell = value => `"${String(value).replace(/"/g, '""')}"`;
    const csv = [table.head, ...table.rows].map(row => row.map(cell).join(',')).join('\r\n');
    return `<a class="sv-csv" download="${name}.csv" href="data:text/csv;charset=utf-8,${encodeURIComponent(csv)}">Download these numbers (CSV)</a>`;
  }
  function numbersTable(table, name) {
    if (!table) return '';
    const head = table.head.map(cell => (cell ? `<th scope="col">${escapeHtml(cell)}</th>` : '<td></td>')).join('');
    const body = table.rows.map(row => `<tr>${row.map((cell, i) => (i ? `<td>${escapeHtml(cell)}</td>` : `<th scope="row">${escapeHtml(cell)}</th>`)).join('')}</tr>`).join('');
    return `<div class="sv-tablewrap" tabindex="0" role="group" aria-label="Table of the numbers, scrolls sideways"><table class="sv-table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>` + (name ? csvLink(table, name) : '');
  }
  const numbersHtml = (table, name) => (table ? `<details class="rel-details" data-keep="numbers"><summary>The table behind the chart</summary><div class="rel-details-body">${numbersTable(table, name)}</div></details>` : '');
  const settingsFor = card => view.settings[card.id]
    || (view.settings[card.id] = Object.fromEntries((card.controls || []).map(control => [control.key, Array.isArray(control.initial) ? control.initial.slice() : control.initial])));
  function renderCard(step, card, story) {
    const panel = step.querySelector('.rel-panel'), settings = settingsFor(card);
    const opened = new Set([...panel.querySelectorAll('details[data-keep]')].filter(details => details.open).map(details => details.dataset.keep));
    const focused = panel.contains(document.activeElement) ? { control: document.activeElement.dataset.ctl, value: document.activeElement.dataset.v, caret: document.activeElement.selectionStart } : null;
    const rows = view.rows(), out = card.build(rows, settings, story), named = card.fields ? card.fields(settings) : [];
    const rough = named.flatMap(Site.sourceFields), fields = { fields: named, rows: out.base ? out.base.n : rows.length, of: rows.length, tools: TOOLS.length };   // the fields behind the chart, and the ads it counts
    if (story) {
      const chart = out.storyChart || out.chart;
      panel.innerHTML = Site.storyFigure({ id: `chart-${card.id}`, title: out.title, headline: out.headline || out.takeaway, chart: chart.html, stat: out.stat, test: out.test, method: out.method, table: numbersTable(chart.table, card.id), more: Site.moreLink(step.parentElement), rough, fields,
        source: out.base && out.base.n !== rows.length ? `Source: ${formatCount(out.base.n)} of the ${formatCount(rows.length)} job ads saved ${savedSpan(rows)}, ${out.base.who}.` : `Source: ${formatCount(rows.length)} job ads saved ${savedSpan(rows)}.` });   // a chart drawn from fewer ads names its own count
    } else {
      const controls = (card.controls || []).some(control => !control.hidden) ? `<div class="sv-controls">${controlsHtml(card, settings)}</div>` : '';
      panel.innerHTML = panelContent({ question: escapeHtml(card.question), stat: out.stat, test: out.test, takeaway: out.takeaway, method: out.method,
        wide: card.wide, rough, fields, viz: controls + out.chart.html + (out.chart.extra || ''), numbers: numbersHtml(out.chart.table, card.id) });
    }
    panel.querySelectorAll('details[data-keep]').forEach(details => { if (opened.has(details.dataset.keep)) details.open = true; });
    if (focused && focused.control) {
      const again = [...panel.querySelectorAll(`[data-ctl="${focused.control}"]`)].find(element => element.tagName === 'INPUT' || element.dataset.v === focused.value);
      if (again) { again.focus(); if (again.tagName === 'INPUT' && focused.caret != null) again.setSelectionRange(focused.caret, focused.caret); }
    }
  }
  function bindCard(step, card, story) {
    const panel = step.querySelector('.rel-panel'), redraw = () => renderCard(step, card, story);
    const act = target => {
      const element = target.closest('[data-act]');
      if (!element || !card.act) return;
      const { act: action, v: value } = element.dataset, hadFocus = element === document.activeElement || element.contains(document.activeElement);
      card.act(settingsFor(card), action, value);
      redraw();
      const again = hadFocus && [...panel.querySelectorAll(`[data-act="${action}"]`)].find(candidate => candidate.dataset.v === value);   // the redraw replaced the control, so focus goes back to its copy
      if (again) again.focus();
    };
    panel.addEventListener('click', event => {
      const button = event.target.closest('button[data-ctl]');
      if (!button) { act(event.target); return; }
      const control = card.controls.find(item => item.key === button.dataset.ctl), settings = settingsFor(card), value = button.dataset.v;
      if (control.multiple) {
        const list = settings[control.key], at = list.indexOf(value);
        if (at >= 0) list.splice(at, 1); else { list.push(value); if (control.limit && list.length > control.limit) list.shift(); }
      } else settings[control.key] = value;
      const shown = card.controls.find(item => item.key === 'shown');
      if (shown) settings.shown = shown.initial;   // a new filter starts the list again from the top
      redraw();
    });
    panel.addEventListener('keydown', event => { if ((event.key === 'Enter' || event.key === ' ') && event.target.closest('[data-act]') && !event.target.closest('button')) { event.preventDefault(); act(event.target); } });
    panel.addEventListener('input', event => { const input = event.target.closest('input[data-ctl]'); if (input) { settingsFor(card)[input.dataset.ctl] = input.value; redraw(); } });
  }
  function renderSlot(slot) {
    const story = slot.dataset.variant === 'story';
    slot.dataset.cards.split(/\s+/).filter(id => CARD_BY_ID[id]).forEach(id => {
      const card = CARD_BY_ID[id];
      let step = slot.querySelector(`:scope > [data-step="${id}"]`);
      if (!step) {
        step = Object.assign(document.createElement('div'), { className: story ? 'sv-step sv-story' : 'sv-step' });
        step.dataset.step = id;
        step.innerHTML = `<div class="rel-panel" id="${story ? 'story' : 'sv'}-${id}"></div>`;
        slot.append(step);
        bindCard(step, card, story);
      }
      renderCard(step, card, story);
    });
  }
  function renderSample(slot) {   // who is in the snapshot: one bar for where the ads are and one for their level, in greys because it frames the numbers rather than making a point
    const rows = view.rows(), GREYS = ['#3d4452', '#6b7280', '#a3a8b1', '#d5d8dd'];
    const bars = [['Where', 'geo_macro'], ['Level', 'level']].map(([name, key]) => {
      const split = DIMENSION[key], counts = split.order.map(value => rows.filter(ad => valueOf(ad, key) === value).length);
      const segments = split.order.map((value, i) => {
        const share = 100 * counts[i] / rows.length, colour = GREYS[i];
        if (!counts[i]) return '';
        return `<div class="sample-seg" style="width:${share}%;background:${colour};color:${Site.textColourOn(colour)}"${tipAttribute(`<b>${Math.round(share)}%</b> ${escapeHtml(split.name[value])}<br><span>${counts[i]} of ${rows.length} ads</span>`)}>${share >= 25 ? `${escapeHtml(split.name[value])} ${Math.round(share)}%` : ''}</div>`;
      }).join('');
      const spoken = split.order.map((value, i) => `${split.name[value]} ${percent(counts[i], rows.length)}%`).join(', ');
      const small = split.order.map((value, i) => [value, i]).filter(([, i]) => counts[i] && 100 * counts[i] / rows.length < 25).map(([value, i]) => `<span><i style="background:${GREYS[i]}"></i>${escapeHtml(split.name[value])} ${percent(counts[i], rows.length)}%</span>`).join('');
      return `<div class="sample-row"><div class="sample-name">${name}</div><div class="sample-bar" role="img" aria-label="${escapeHtml(`${name}: ${spoken}`)}">${segments}</div>${small ? `<div class="sample-small">${small}</div>` : ''}</div>`;
    }).join('');
    slot.innerHTML = `<figure class="sample"><figcaption>Who is in the snapshot: ${formatCount(rows.length)} ads</figcaption>${bars}</figure>`;
  }
  function renderFigures(slot) {
    const chapterOf = link => { const number = document.querySelector(`${link} .chapter-num`); return number ? number.textContent.trim() : ''; };
    slot.innerHTML = `<ol class="figures">${figures(view.rows()).map(item => `<li data-figure="${item.key}"><a href="${item.link}"><b>${item.value}</b><span>${escapeHtml(item.label)}</span>${item.range ? `<small class="figures-range">95% range ${item.range}</small>` : ''}`
      + `${chapterOf(item.link) ? `<em class="figures-go">Read chapter ${chapterOf(item.link)}<i aria-hidden="true"> →</i></em>` : ''}</a></li>`).join('')}</ol>`;
    slot.dispatchEvent(new CustomEvent('figures-drawn'));   // lets the share buttons come back after a redraw
  }

  /* ── page API ── */
  window.JDViz = {
    init(options) {
      if (PHONE.addEventListener) PHONE.addEventListener('change', () => JDViz.refresh());   // redraw the line charts when the screen crosses the phone width
      view.rows = options.rows;
      if (options.themes) view.themeSets = options.themes;
      if (options.overlaps) view.overlaps = options.overlaps;
      view.ready = true;
      JDViz.refresh();
    },
    setQuotes(quotes) { view.bulletsByTheme = quotes || {}; JDViz.refresh(); },
    savedSpan: rows => savedSpan(rows),
    figures: () => figures(view.rows()),
    shares() {   // the counts the story's lede sentences quote, each with its total, from the same rules as the charts
      const rows = view.rows(), count = test => ({ count: rows.filter(test).length, total: rows.length });
      return { pay: count(statesPay), ai: count(asksForAi), interview: count(ad => ad.interview_stages != null), english: count(ad => ad.jd_language === 'en'),
        europe: count(ad => Site.regionGroup(ad) === 'europe'), junior: count(ad => DERIVED.level(ad) === 'junior'), seniorPlus: count(ad => ['senior', 'lead'].includes(DERIVED.level(ad))) };
    },
    themeName: theme => THEME_NAME[theme] || theme,   // the plain name every chart uses for a duty
    refresh() {
      if (!view.ready) return;
      document.querySelectorAll('[data-figures]').forEach(renderFigures);
      document.querySelectorAll('[data-sample]').forEach(renderSample);
      document.querySelectorAll('[data-cards]').forEach(renderSlot);
    },
  };
})();
