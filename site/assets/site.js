/* Shared by every page: one name and colour for every value a chart shows, the tests behind every test line, the house card and the story figure, and the data loader. */
window.Site = (function () {
  'use strict';

  /* ── vocabulary ── */
  const COLOUR = { ink: '#3d4452', slate: '#6b7280', grey: '#9ca3af', light: '#c9ccd2', teal: '#0891b2', violet: '#7c3aed', accent: '#1d4ed8' };   // categories only: green and red read as good and bad, so they are left out; violet never shares a chart with the accent, which colour-blind readers cannot tell apart
  const EUROPE_REGIONS = new Set(['uk_remote', 'benelux', 'iberia', 'berlin', 'other_europe', 'france', 'nordics', 'dach_other', 'baltics', 'hamburg', 'ireland']);
  const REGION_NAME = { apac: 'APAC', uk_remote: 'UK / remote', benelux: 'Benelux', berlin: 'Berlin', iberia: 'Iberia', other_europe: 'Other Europe', nordics: 'Nordics',
    france: 'France', global_remote: 'Global remote', dach_other: 'DACH (other)', hamburg: 'Hamburg', baltics: 'Baltics', ireland: 'Ireland', nyc_metro: 'NYC metro', other: 'Other / unclear' };
  const ROUGH_AGREEMENT = 0.70;   // a reading whose classifier runs agree less than this is shown as rough wherever it is used
  let roughReadings = {}, consistencyRuns = 0;   // field -> its consistency row, for the readings below ROUGH_AGREEMENT
  const setConsistency = check => { consistencyRuns = check.runs; roughReadings = Object.fromEntries(check.rows.filter(row => row.mean < ROUGH_AGREEMENT).map(row => [row.field, row])); };
  function roughNote(fields) {   // one line under a chart's headline when it rests on a reading the classifier gives inconsistently
    const rough = [...new Set(fields || [])].filter(field => roughReadings[field]);
    if (!rough.length) return '';
    const parts = rough.map(field => `"${escapeHtml(FIELDS[field] ? FIELDS[field].label.toLowerCase() : field)}" the same way in only ${roughReadings[field].consistent} of ${roughReadings[field].of} test ads`);
    return `<p class="rough-note"><b>Rough reading.</b> Run ${consistencyRuns} times, the classifier read ${parts.join(', and ')}. <a href="methodology.html#reliability">How reliable each reading is</a></p>`;
  }
  /* the stored columns behind a derived reading, so a chart can name the fields it reads */
  const SOURCE_FIELDS = { level: ['seniority'], stack: ['has_dbt', 'has_power_bi', 'has_fabric_synapse'], geo_macro: ['geo_region'], month: ['jd_id'], week: ['jd_id'],
    semantic: ['has_semantic_layer'], dbt_named: ['has_dbt'], salary_stated: ['salary_min', 'salary_max'], interview_stated: ['interview_stages'], ad_language: ['jd_language'] };
  const sourceFields = key => SOURCE_FIELDS[key] || (/^rt_/.test(key) ? ['duty_themes'] : [key]);
  function fieldsLine(parts) {   // the stored fields a chart reads, each linked to the data dictionary, and the rows it counts
    if (!parts || !parts.fields || !parts.fields.length) return '';
    const names = [...new Set(parts.fields.flatMap(sourceFields))];
    const link = name => (name === 'has_*' ? `<a href="methodology.html#field-has_sql"><code>has_*</code></a> (${parts.tools} tool fields)` : `<a href="methodology.html#field-${escapeHtml(name)}"><code>${escapeHtml(name)}</code></a>`);
    const missing = parts.missing ? ` · excluded ${formatCount(parts.missing)}` : '';
    return `<p class="fig-fields">fields: ${names.map(link).join(', ')} · rows ${formatCount(parts.rows)} of ${formatCount(parts.of)}${missing}</p>`;
  }
  const regionGroup = ad => (ad.geo_region === 'apac' || ad.geo_region === 'nyc_metro' ? ad.geo_region : EUROPE_REGIONS.has(ad.geo_region) ? 'europe' : 'other');
  /* a field lists its values in display order, each as [name, colour] */
  const field = (label, values) => ({ label, order: Object.keys(values),
    name: Object.fromEntries(Object.entries(values).map(([value, [name]]) => [value, name])),
    colour: Object.fromEntries(Object.entries(values).map(([value, [, colour]]) => [value, colour])) });
  const yesNo = (label, yes) => field(label, { yes: [yes, COLOUR.ink], no: ['Does not', COLOUR.grey] });
  const FIELDS = {
    seniority: field('Seniority', { junior: ['Junior', COLOUR.accent], mid: ['Mid', COLOUR.teal], senior: ['Senior', COLOUR.ink], lead: ['Lead', COLOUR.slate], staff: ['Staff', COLOUR.grey], manager: ['Manager', COLOUR.light] }),
    data_team_maturity: field('Team stage', { early: ['Early stage', COLOUR.accent], mid: ['Mid stage', COLOUR.grey], mature: ['Mature', COLOUR.ink] }),
    autonomy_level: field('Who sets direction', { strategic: ['Sets direction', COLOUR.accent], mixed: ['Mixed', COLOUR.grey], execution: ['Carries out plans', COLOUR.ink] }),
    greenfield_vs_fix: field('Build or fix', { greenfield: ['Builds from scratch', COLOUR.accent], mixed: ['Mixed', COLOUR.grey], fix_scale: ['Fixes and scales', COLOUR.ink] }),
    ai_role: field('AI ask', { none: ['No AI ask', COLOUR.grey], ai_user: ['Uses AI tools', COLOUR.teal], ai_enabler: ['Builds for AI', COLOUR.violet] }),
    work_arrangement: field('Where you work', { remote: ['Remote', COLOUR.accent], hybrid: ['Hybrid', COLOUR.ink], onsite: ['Office', COLOUR.teal], not_stated: ['Not stated', COLOUR.grey] }),
    language_gate_type: field('Language', { hard: ['Another language required', COLOUR.accent], soft: ['Another language a plus', COLOUR.teal], none: ['None named', COLOUR.grey] }),
    domain_risk: field('Domain risk', { low: ['Low risk', COLOUR.light], moderate: ['Moderate', COLOUR.grey], high: ['High risk', COLOUR.accent] }),
    velocity_vs_rigour: field('Rigour or speed', { rigour: ['Rigour', COLOUR.ink], mixed: ['Mixed', COLOUR.grey], velocity: ['Speed', COLOUR.accent] }),
    jd_authorship: field('Who wrote the ad', { hiring_manager: ['Hiring manager', COLOUR.ink], mixed: ['Mixed', COLOUR.grey], recruiter: ['Recruiter', COLOUR.accent] }),
    stakeholder_orientation: field('Who the work serves', { finance: ['Finance', COLOUR.accent], internal_data: ['Internal data', COLOUR.ink], commercial: ['Commercial', COLOUR.slate], mixed: ['Mixed', COLOUR.grey], product: ['Product', COLOUR.teal] }),
    testing_framing: field('Testing', { responsibility: ['Owns quality', COLOUR.ink], tool_listed: ['Tool listed', COLOUR.teal], absent: ['Absent', COLOUR.grey] }),
    loss_aversion_framing: field('Fear framing', { high: ['Compliance / trust fear', COLOUR.accent], moderate: ['Operational fear', COLOUR.teal], none: ['No fear signal', COLOUR.grey] }),
    geo_macro: field('Region', { europe: ['Europe', COLOUR.ink], nyc_metro: ['NYC metro', COLOUR.teal], apac: ['APAC', COLOUR.violet], other: ['Elsewhere or remote', COLOUR.grey] }),
    dbt_named: field('dbt', { named: ['dbt named', COLOUR.ink], not_named: ['dbt not named', COLOUR.grey] }),
    salary_stated: field('Pay', { stated: ['States the pay', COLOUR.ink], not_stated: ['Not stated', COLOUR.grey] }),
    rt_mentorship: yesNo('Mentoring', 'Lists mentoring'),
    rt_infra: yesNo('Running the warehouse', 'Lists warehouse work'),
  };
  /* what decides each field; the readings marked for the table also fill the methodology page's table of readings */
  const KEYWORD_TOOLS = new Set(['has_version_control', 'has_ci_cd', 'has_aws', 'has_azure', 'has_gcp', 'has_semantic_layer', 'has_lightdash']);
  const DEFINITIONS = {
    seniority: { reading: 'Level', values: 'junior, mid, senior, lead, staff, manager', rule: 'The level the ad names in its title or text.' },
    data_team_maturity: { reading: 'Team stage', values: 'early, mid, mature', rule: 'Early means the data function is still being set up. Mature means several specialised data teams working at scale.' },
    autonomy_level: { reading: 'Who sets direction', values: 'sets direction, mixed, carries out plans', rule: 'The verbs. "Define", "own" and "shape" set direction; "support", "assist" and "deliver" carry out plans.' },
    greenfield_vs_fix: { reading: 'Build or fix', values: 'builds from scratch, mixed, fixes and scales', rule: 'The main verb across the infrastructure work: build and establish, or improve, migrate and maintain.' },
    velocity_vs_rigour: { reading: 'Rigour or speed', values: 'rigour, mixed, speed', rule: 'Whether the duties stress correctness, testing and governance, or speed and shipping.' },
    domain_risk: { reading: 'Domain risk', values: 'low, moderate, high', rule: 'High means errors reach financial reporting, regulation or a public product at scale.' },
    stakeholder_orientation: { reading: 'Who the work serves', values: 'finance, internal data, commercial, product, mixed', rule: 'Where the duties place the main audience.' },
    jd_authorship: { reading: 'Who wrote the ad', values: 'hiring manager, mixed, recruiter', rule: 'Whether the duties name tools, scale and methods, or read as boilerplate that fits any data role.' },
    collaboration_width: { reading: 'Partner teams named', values: 'a count', rule: 'Teams named outright, such as Finance or Product. "Stakeholders" and "the business" don\'t count.' },
    ai_role: { reading: 'AI ask', values: 'none, uses AI tools, builds for AI', rule: 'What the candidate is expected to do with AI. A company that sells AI doesn\'t count on its own.' },
    testing_framing: { reading: 'Testing', values: 'owns quality, tool listed, absent', rule: 'Whether testing is a duty the candidate owns, a tool in a skills list, or missing.' },
    loss_aversion_framing: { reading: 'Fear framing', values: 'none, operational, compliance or trust', rule: 'The risk the ad is most worried about, if any.' },
    work_arrangement: { reading: 'Where you work', values: 'remote, hybrid, office, not stated', rule: 'The work policy the ad states. A city with no policy counts as not stated.' },
    language_gate_type: { reading: 'Language', values: 'required, a plus, none named', rule: 'Languages other than English only.' },
    language_gate_languages: { rule: 'The languages other than English that the ad names.' },
    duty_themes: { rule: 'Each duty line, copied word for word from the ad, is matched against fixed phrase lists for each kind of work, not a model. A line can match more than one kind. The lists are in English, so only English-language ads are counted.' },
    geo_region: { rule: 'A region bucket derived from the ad\'s location text by fixed rules. An ad with no clear location counts as other.' },
    salary_min: { rule: 'The lowest pay figure the ad states, in its own currency. Empty when the ad states none. Never inferred.' },
    salary_max: { rule: 'The highest pay figure the ad states, in its own currency. Empty when the ad states none. Never inferred.' },
    salary_currency: { rule: 'The currency of the pay the ad states.' },
    salary_period: { rule: 'Annual, monthly, daily or hourly, from the ad\'s own wording, never from the size of the figure. Empty when the ad doesn\'t say.' },
    interview_stages: { rule: 'The number of interview steps the ad states. Empty when it states none.' },
    jd_language: { rule: 'The language the ad is written in, worked out from its script and common words, not by the classifier.' },
    jd_id: { rule: 'The date the ad was saved, then the employer and the title. Charts by month or week read the date from it.' },
    company: { rule: 'The employer, as the ad names it.' },
    role: { rule: 'The job title, as the ad gives it.' },
    job_location: { rule: 'The location, as the ad gives it.' },
  };
  const definitionOf = name => DEFINITIONS[name]
    || (name === 'has_*' ? { rule: 'True when the ad names the tool. The classifier reads most tools. Git, CI/CD, the three clouds, semantic layers and Lightdash are a keyword match over the full text.' }
      : /^has_/.test(name) ? { rule: KEYWORD_TOOLS.has(name) ? 'True when a keyword match over the ad\'s full text finds the tool.' : 'True when the classifier finds the tool named in the ad.' } : null);
  function definitionsHtml(parts) {   // how each field a chart reads is decided, with a link to its row in the data dictionary
    const names = parts && parts.fields ? [...new Set(parts.fields.flatMap(sourceFields))] : [];
    const rows = names.map(name => [name, definitionOf(name)]).filter(([, definition]) => definition);
    if (!rows.length) return '';
    return `<dl class="field-defs">${rows.map(([name, definition]) => `<dt><a href="methodology.html#field-${escapeHtml(name === 'has_*' ? 'has_sql' : name)}"><code>${escapeHtml(name)}</code></a></dt><dd>${definition.values ? `Values: ${escapeHtml(definition.values)}. ` : ''}${escapeHtml(definition.rule)}</dd>`).join('')}</dl>`;
  }

  /* ── numbers ── */
  const isTrue = value => value === true || String(value).toLowerCase() === 'true';
  const percent = (count, total) => (total ? Math.round(100 * count / total) : 0);
  const percentWhere = (rows, test) => percent(rows.filter(test).length, rows.length);
  const formatCount = number => number.toLocaleString('en-GB');
  function median(values) {
    const sorted = values.filter(value => !Number.isNaN(value)).sort((a, b) => a - b), half = sorted.length / 2;
    if (!sorted.length) return 0;
    return sorted.length % 2 ? sorted[half - 0.5] : (sorted[half - 1] + sorted[half]) / 2;
  }

  /* ── tests ── */
  function logGamma(x) {
    const series = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
    let y = x, tmp = x + 5.5, sum = 1.000000000190015;
    tmp -= (x + 0.5) * Math.log(tmp);
    series.forEach(term => { sum += term / ++y; });
    return -tmp + Math.log(2.5066282746310005 * sum / x);
  }
  function upperGamma(a, x) {   // regularised Q(a, x)
    if (x <= 0) return 1;
    if (x < a + 1) {
      let ap = a, sum = 1 / a, term = sum;
      for (let i = 1; i < 300; i++) { ap++; term *= x / ap; sum += term; if (Math.abs(term) < Math.abs(sum) * 1e-12) break; }
      return 1 - sum * Math.exp(-x + a * Math.log(x) - logGamma(a));
    }
    let b = x + 1 - a, c = 1 / 1e-300, d = 1 / b, h = d;
    for (let i = 1; i < 300; i++) {
      const an = -i * (i - a); b += 2;
      d = an * d + b; if (Math.abs(d) < 1e-300) d = 1e-300;
      c = b + an / c; if (Math.abs(c) < 1e-300) c = 1e-300;
      d = 1 / d; const delta = d * c; h *= delta;
      if (Math.abs(delta - 1) < 1e-12) break;
    }
    return Math.exp(-x + a * Math.log(x) - logGamma(a)) * h;
  }
  const chiSquareTail = (statistic, freedom) => upperGamma(freedom / 2, statistic / 2);
  const formatP = p => (p < 0.0001 ? 'p&lt;0.0001' : p < 0.001 ? 'p&lt;0.001' : 'p=' + p.toFixed(p < 0.01 ? 3 : 2));
  function chiSquare(observed) {   // a table of counts; empty rows and columns are dropped, and fewer than 30 ads is not tested
    const rows = observed.filter(row => row.some(count => count > 0));
    const columns = rows.length ? rows[0].map((_, column) => column).filter(column => rows.some(row => row[column] > 0)) : [];
    const table = rows.map(row => columns.map(column => row[column]));
    const total = table.flat().reduce((sum, count) => sum + count, 0);
    if (total < 30 || table.length < 2 || columns.length < 2) return null;
    const rowTotals = table.map(row => row.reduce((sum, count) => sum + count, 0));
    const columnTotals = columns.map((_, column) => table.reduce((sum, row) => sum + row[column], 0));
    let statistic = 0, minExpected = Infinity;
    table.forEach((row, i) => row.forEach((count, j) => {
      const expected = rowTotals[i] * columnTotals[j] / total;
      minExpected = Math.min(minExpected, expected);
      if (expected > 0) statistic += (count - expected) ** 2 / expected;
    }));
    const freedom = (table.length - 1) * (columns.length - 1), p = chiSquareTail(statistic, freedom);
    const effect = Math.sqrt(statistic / (total * Math.min(table.length - 1, columns.length - 1)));
    return { n: total, statistic, freedom, p, effect, minExpected, summary: `χ²=${statistic.toFixed(1)}, df=${freedom}, ${formatP(p)}, V=${Math.abs(effect - 0.10) < 0.005 ? (Math.floor(effect * 1000) / 1000).toFixed(3) : effect.toFixed(2)}` };   // near the 0.10 bar, three places rounded down, so the figure never crosses the verdict
  }
  function wilsonRange(count, total) {   // 95% range of a share, in percent
    if (!total) return [0, 0];
    const z = 1.96, share = count / total, denominator = 1 + z * z / total;
    const centre = (share + z * z / (2 * total)) / denominator, half = z * Math.sqrt(share * (1 - share) / total + z * z / (4 * total * total)) / denominator;
    return [100 * Math.max(0, centre - half), 100 * Math.min(1, centre + half)];
  }
  function significanceLine(test, subject) {   // a pill for the verdict, then the test as reported
    if (!test) return '<span class="sig sig-na">not testable</span> too few ads under this filter for a meaningful test';
    const weak = test.p < 0.05 && /V=/.test(test.summary) && test.effect < 0.10;   // passes the chance test but sits under the site's 0.10 bar for a finding
    const [badge, word] = weak ? ['sig-marginal', 'significant, weak'] : test.p < 0.05 ? [test.p < 0.001 ? 'sig-strong' : 'sig-ok', 'significant'] : test.p < 0.10 ? ['sig-marginal', 'marginal'] : ['sig-none', 'not significant'];
    const sparse = test.minExpected < 5 ? '. Some groups are small, so read the test as a rough guide' : '';
    return `<span class="sig ${badge}">${word}</span> ${subject ? subject + ': ' : ''}${test.summary}, n=${formatCount(test.n)}${sparse}`;
  }

  /* ── markup; every value from the data goes through escapeHtml ── */
  const escapeHtml = text => String(text).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
  const tipAttribute = html => ` data-tip="${escapeHtml(html)}"`;
  function textColourOn(hex) {   // white or ink, whichever clears 4.5:1 on the fill
    const channels = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(channel => (channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4));
    return 1.05 / (0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2] + 0.05) >= 4.5 ? '#fff' : 'var(--text)';
  }
  const legend = entries => `<div class="legend">${entries.map(([name, colour]) => `<span class="legend-item"><i class="legend-dot" style="background:${colour}"></i>${escapeHtml(name)}</span>`).join('')}</div>`;
  function stackedBars(groups, split, valueFor, sideNote) {   // a 100% bar per group, split by a field's values, n= on the right
    const counted = groups.filter(group => group.items.length).map(group => ({ group, counts: split.order.map(value => group.items.filter(item => valueFor(item) === value).length) }));
    const shown = split.order.map((_, i) => i).filter(i => counted.some(({ counts }) => counts[i]));
    const rows = counted.map(({ group, counts }) => {
      const total = group.items.length;
      const segments = split.order.map((value, i) => {
        if (!counts[i]) return '';
        const share = 100 * counts[i] / total, colour = split.colour[value];
        const tip = `<b>${Math.round(share)}%</b> ${escapeHtml(split.name[value])}<br><span>${counts[i]} of ${total} · ${escapeHtml(group.label)}</span>`;
        return `<div class="xtab-seg" style="width:${share}%;background:${colour};color:${textColourOn(colour)}"${tipAttribute(tip)}>${share >= 11 ? Math.round(share) + '%' : ''}</div>`;
      }).join('');
      const spoken = shown.filter(i => counts[i]).map(i => `${split.name[split.order[i]]} ${percent(counts[i], total)}%`).join(', ');
      return `<div class="xtab-row"><div class="xtab-label">${escapeHtml(group.label)}</div><div class="xtab-bar" role="img" aria-label="${escapeHtml(group.label + ': ' + spoken)}">${segments}</div>`
        + `<div class="xtab-n">n=${formatCount(total)}</div>${sideNote ? `<div class="xtab-side">${sideNote(group)}</div>` : ''}</div>`;
    }).join('');
    return {
      html: rows + legend(shown.map(i => [split.name[split.order[i]], split.colour[split.order[i]]])),
      table: { head: [groups.label || 'Group', ...shown.map(i => split.name[split.order[i]]), 'Ads'],
        rows: counted.map(({ group, counts }) => [group.label, ...shown.map(i => `${percent(counts[i], group.items.length)}% (${counts[i]})`), group.items.length]) },
    };
  }
  function shareBars(groups, holds, options) {   // the story page's version of a split: one share per group, the lead group in the accent, the comparison group dark, the lead's multiple of the comparison after its value, every multiple in the tooltip and the table
    const shown = groups.filter(group => group.items.length).map(group => ({ group, count: group.items.filter(holds).length, total: group.items.length }));
    const base = shown.find(row => row.group.key === options.base), baseShare = base && base.count / base.total;
    const note = row => (row === base ? 'the baseline' : !baseShare ? '' : row.count / row.total / baseShare >= 1.15 ? `${(row.count / row.total / baseShare).toFixed(1).replace(/\.0$/, '')}× as often` : 'about the same');
    const html = shown.map(row => {
      const share = 100 * row.count / row.total, inside = share >= 50, kind = row.group.key === options.lead ? ' sv-share-lead' : row === base ? ' sv-share-base' : '';
      const tip = `<b>${Math.round(share)}%</b> ${escapeHtml(row.group.label)}<br><span>${row.count} of ${row.total}${row === base || !note(row) ? '' : `, ${note(row)}`}</span>`;
      return `<div class="sv-brow${kind}"${tipAttribute(tip)}><div class="sv-blabel">${escapeHtml(row.group.label)}</div>`
        + `<div class="sv-btrack"><div class="sv-bfill" style="width:${share}%"></div><span class="sv-bval${inside ? ' sv-in' : ''}" style="${inside ? `right:calc(${100 - share}% + 8px)` : `left:calc(${share}% + 6px)`}">${Math.round(share)}%${kind ? `<span class="sv-share-note">${note(row)}</span>` : ''}</span></div></div>`;
    }).join('');
    return {
      html: `<div class="sv-sub">${escapeHtml(options.measure)}</div><div class="sv-bars sv-share">${html}</div>`,
      table: { head: ['', options.measure, 'Ads', ''], rows: shown.map(row => [row.group.label, `${percent(row.count, row.total)}%`, `${row.count} of ${row.total}`, note(row)]) },
    };
  }
  const STORY_GREYS = ['#6b7280', '#a3a8b1', '#c9ccd2', '#e1e3e6'];
  function focusSplit(split, focus) {   // the story page's colour rule: the value the headline names in the accent, the value furthest from it the darkest grey
    const others = split.order.filter(value => value !== focus).reverse();
    return { ...split, colour: Object.fromEntries(split.order.map(value => [value, value === focus ? COLOUR.accent : STORY_GREYS[others.indexOf(value)] || STORY_GREYS[STORY_GREYS.length - 1]])) };
  }
  function panelContent(parts) {   // the inside of a .rel-panel: question and claim, then the chart, then the field definitions and the method folded away
    const detail = [parts.stat && `<p class="rel-stat">${parts.stat}</p>`, parts.test && `<p class="rel-test">${parts.test}</p>`, parts.method && `<p>${parts.method}</p>`].filter(Boolean).join('');
    const defined = definitionsHtml(parts.fields);
    return `<div class="rel-head"><h3 class="rel-question">${parts.question}</h3>${parts.takeaway ? `<p class="rel-takeaway">${parts.takeaway}</p>` : ''}${fieldsLine(parts.fields)}${roughNote(parts.rough)}</div>`
      + `<div class="rel-body${parts.wide ? ' rel-wide' : ''}"><div class="rel-viz">${parts.viz}</div><div class="rel-read">`
      + (parts.numbers || '')
      + (defined ? `<details class="rel-details" data-keep="defined"><summary>How these fields are defined</summary><div class="rel-details-body">${defined}</div></details>` : '')
      + (detail ? `<details class="rel-details" data-keep="method"><summary>The numbers and how they were worked out</summary><div class="rel-details-body">${detail}</div></details>` : '')
      + '</div></div>';
  }
  const moreLink = slot => (slot && slot.dataset.more ? { href: slot.dataset.more, text: slot.dataset.moreText } : null);   // the chapter's link to the data page, set on the chart's slot
  function storyFigure(parts) {   // the story page's figure: the finding as a headline, one chart, the source line, the detail folded away
    const detail = [parts.stat && `<p>${parts.stat}</p>`, parts.method && `<p>${parts.method}</p>`, parts.table].filter(Boolean).join('');   // the test sits under the headline, not in the fold
    const head = parts.title ? `<h3 class="story-fig-title">${parts.title}</h3><p class="story-fig-dek">${parts.headline}</p>` : `<h3 class="story-fig-head">${parts.headline}</h3>`;
    return `<figure class="story-fig"${parts.id ? ` id="${parts.id}"` : ''}>${head}${parts.test ? `<p class="fig-test">${parts.test}</p>` : ''}${fieldsLine(parts.fields)}${roughNote(parts.rough)}<div class="story-fig-chart">${parts.chart}</div>`
      + `<figcaption class="story-fig-source">${parts.source}${parts.id ? ` <a class="fig-link" href="#${parts.id}"${parts.title ? ` aria-label="Link to this chart: ${escapeHtml(parts.title)}"` : ''}>Link to this chart</a>` : ''}${parts.more ? ` <a class="fig-more" href="${escapeHtml(parts.more.href)}">${escapeHtml(parts.more.text)}</a>` : ''}${detail ? `<details class="rel-details" data-keep="method"><summary>The numbers and how they were worked out</summary><div class="rel-details-body">${detail}</div></details>` : ''}${parts.id && document.querySelector('[data-site-url]') ? '<details class="rel-details fig-share" data-keep="share"><summary>Cite or export</summary><div class="rel-details-body"></div></details>' : ''}</figcaption></figure>`;
  }

  /* ── data: the build writes each file as a script, so a page works over http and straight from disk ── */
  const loading = {};
  function load(names) {
    const build = (document.querySelector('meta[name="build"]') || {}).content || '';
    return Promise.all(names.map(name => loading[name] || (loading[name] = new Promise((resolve, reject) => {
      const script = Object.assign(document.createElement('script'), { src: `data/${name}.js?v=${build}` });
      script.onload = () => resolve(window.SITE_DATA[name]);
      script.onerror = () => reject(new Error(`data/${name}.js did not load`));
      document.head.append(script);
    }))));
  }
  function loadFailed(where, error) {
    console.error(error);   // scripts/check_site.py fails the build on a console error
    where.insertAdjacentHTML('afterbegin', '<div role="alert" class="load-failed">The data did not load. Check your connection and reload the page.</div>');
  }

  /* ── one tooltip per page: any element with data-tip shows it on hover or keyboard focus, and charts drawn on a canvas call showTip ── */
  let tip = null, fromAttribute = false;
  function showTip(html, x, y) {
    if (!tip) { tip = Object.assign(document.createElement('div'), { id: 'tooltip' }); tip.setAttribute('role', 'tooltip'); document.body.append(tip); }
    tip.innerHTML = html;
    tip.classList.add('visible');
    const box = tip.getBoundingClientRect();
    tip.style.left = Math.max(8, Math.min(x + 14, innerWidth - box.width - 8)) + 'px';
    tip.style.top = (y + 14 + box.height > innerHeight ? y - box.height - 10 : y + 14) + 'px';
  }
  const hideTip = () => { if (tip) tip.classList.remove('visible'); };
  const tipTarget = event => event.target.closest && event.target.closest('[data-tip]');
  document.addEventListener('pointermove', event => {
    const target = tipTarget(event);
    if (target) { fromAttribute = true; showTip(target.dataset.tip, event.clientX, event.clientY); } else if (fromAttribute) { fromAttribute = false; hideTip(); }
  });
  document.addEventListener('focusin', event => {
    const target = tipTarget(event);
    if (target) { const box = target.getBoundingClientRect(); fromAttribute = true; showTip(target.dataset.tip, box.left + box.width / 2, box.bottom); } else if (fromAttribute) { fromAttribute = false; hideTip(); }
  });
  document.addEventListener('scroll', hideTip, { passive: true });
  document.addEventListener('keydown', event => { if (event.key === 'Escape') hideTip(); });

  /* ── page turns: Left and Right turn anywhere; Down, Page Down, Space and the wheel turn only once the reader is at the end ── */
  const OWN_KEYS = 'input, select, textarea, [contenteditable], [role="tablist"], .sv-heatwrap, .company-list';   // places whose arrow keys already do something
  const reachedEnd = () => window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
  const scrollBehaviour = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');
  function pageTurns({ next, previous, atEnd = reachedEnd, atStart }) {
    let restUntil = 0, lastWheel = 0, armed = false, push = 0;
    const turn = step => {
      if (Date.now() < restUntil || !step()) return false;
      restUntil = Date.now() + 700;
      return true;
    };
    document.addEventListener('keydown', event => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.target.closest(OWN_KEYS)) return;
      const onControl = event.target.closest('button, a, summary');   // Space on a control presses it
      const down = event.key === 'ArrowDown' || event.key === 'PageDown' || (event.key === ' ' && !event.shiftKey && !onControl);
      const up = event.key === 'ArrowUp' || event.key === 'PageUp' || (event.key === ' ' && event.shiftKey && !onControl);
      const moved = event.key === 'ArrowRight' ? turn(next) : event.key === 'ArrowLeft' ? turn(previous)
        : down && atEnd() ? turn(next) : up && atStart() ? turn(previous) : false;
      if (moved) event.preventDefault();
    });
    window.addEventListener('wheel', event => {   // a fresh push past the end turns, but the glide of a scroll that reaches the end does not
      if (event.ctrlKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      const now = Date.now(), fresh = now - lastWheel > 250, down = event.deltaY > 0;
      lastWheel = now;
      if (!(down ? atEnd() : atStart())) { armed = false; push = 0; return; }
      if (fresh) { armed = true; push = 0; }
      if (!armed) return;
      push += Math.abs(event.deltaY);
      if (push > 240 && turn(down ? next : previous)) { armed = false; push = 0; }
    }, { passive: true });
  }

  return {
    COLOUR, EUROPE_REGIONS, REGION_NAME, ROUGH_AGREEMENT, setConsistency, roughNote, sourceFields, fieldsLine, DEFINITIONS, FIELDS, field, regionGroup,
    isTrue, percent, percentWhere, formatCount, median,
    chiSquareTail, chiSquare, wilsonRange, formatP, significanceLine,
    escapeHtml, tipAttribute, textColourOn, legend, stackedBars, shareBars, focusSplit, panelContent, storyFigure, moreLink, load, loadFailed,
    pageTurns, scrollBehaviour,
    showTip: (html, x, y) => { fromAttribute = false; showTip(html, x, y); }, hideTip,
  };
})();
