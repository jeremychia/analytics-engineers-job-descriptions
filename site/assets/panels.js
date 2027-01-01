/* The relationship panels and the patterns that did not hold: two classifications of each ad crossed, with the test behind each.
   Shared by the story page (a few, drawn short) and the data page (all of them, by theme). Every figure in the copy is computed from the data passed in. */
window.Panels = (function () {
  'use strict';

  /* ── the duty themes (analysis/responsibility_taxonomy.py) as yes/no fields on each ad ── */
  const RT_THEME_FIELDS = {
    'Stakeholder Collaboration & Requirements': 'rt_stakeholder',
    'Data Quality & Testing': 'rt_quality',
    'BI & Reporting/Dashboards': 'rt_bi',
    'Data Modeling & Transformation': 'rt_modeling',
    'Governance & Documentation': 'rt_governance',
    'Architecture & Platform Strategy': 'rt_architecture',
    'Pipeline Engineering & Orchestration': 'rt_pipeline',
    'Data Infrastructure & Warehouse Ops': 'rt_infra',
    'Business Analysis & Insight Generation': 'rt_bizanalysis',
    'Performance & Cost Optimization': 'rt_perfcost',
    'Data Ownership (end-to-end)': 'rt_ownership',
    'Self-Service Enablement & Data Literacy': 'rt_selfservice',
    'AI & Agentic Workflows': 'rt_ai',
    'Mentorship & Leadership': 'rt_mentorship',
    'Security, Privacy & Risk': 'rt_security',
    'Vendor & Tooling Evaluation': 'rt_vendor',
  };
  // Display order for the taxonomy section — ranked by corpus-wide prevalence
  // (analysis/responsibility_taxonomy.md), recomputed live per active filter below.
  const RT_THEME_ORDER = [
    'Stakeholder Collaboration & Requirements','Data Quality & Testing','BI & Reporting/Dashboards',
    'Data Modeling & Transformation','Governance & Documentation','Architecture & Platform Strategy',
    'Pipeline Engineering & Orchestration','Data Infrastructure & Warehouse Ops',
    'Business Analysis & Insight Generation','Performance & Cost Optimization',
    'Data Ownership (end-to-end)','Self-Service Enablement & Data Literacy','AI & Agentic Workflows',
    'Mentorship & Leadership','Security, Privacy & Risk','Vendor & Tooling Evaluation',
  ];

  /* adds the fields the panels group by; a field an ad cannot have stays unset, so the tests leave that ad out rather than count it as "no" */
  function prepare(ads, themeSets) {
    ads.forEach(d => {
      d.dbt_named = Site.isTrue(d.has_dbt) ? 'named' : 'not_named';
      const group = Site.regionGroup(d);
      d.geo_macro = group === 'other' ? undefined : group;   // global-remote and unclear ads stay out of the region panels
      d.salary_stated = (d.salary_min && d.salary_max) ? 'stated' : 'not_stated';
      d.interview_stated = d.interview_stages != null ? 'stated' : 'not_stated';
      d.ad_language = d.jd_language ? (d.jd_language === 'en' ? 'english' : 'other') : undefined;
      const themes = themeSets && themeSets[d.jd_id];
      if (themes === undefined) return;
      Object.entries(RT_THEME_FIELDS).forEach(([themeName, name]) => { d[name] = themes.includes(themeName) ? 'yes' : 'no'; });
    });
    return ads;
  }

  /* ── tests and charts the panels share ── */
  // every value pair the records hold; a record missing either field is left out
  function chiSquareFor(data, keyA, keyB) {
    const pairs = data.filter(d => d[keyA] && d[keyB]);
    const valuesA = [...new Set(pairs.map(d => d[keyA]))], valuesB = [...new Set(pairs.map(d => d[keyB]))];
    return Site.chiSquare(valuesA.map(a => valuesB.map(b => pairs.filter(d => d[keyA] === a && d[keyB] === b).length)));
  }
  const chiBadge = (data, keyA, keyB) => Site.significanceLine(chiSquareFor(data, keyA, keyB));
  // the numbers in one field, one list per value of a grouping field
  const numberGroups = (data, groupKey, numberKey) => Site.FIELDS[groupKey].order
    .map(value => data.filter(d => d[groupKey] === value).map(d => parseFloat(d[numberKey])).filter(number => !isNaN(number)));
  function kruskalWallis(groups) { // do the groups' numbers differ more than chance allows, ranks only
    const filled = groups.filter(g => g.length);
    const all = [];
    filled.forEach((g, i) => g.forEach(v => all.push([v, i])));
    const N = all.length;
    if (N < 20 || filled.length < 2) return null;
    all.sort((a, b) => a[0] - b[0]);
    const ranks = new Array(N);
    let i = 0;
    while (i < N) {
      let j = i;
      while (j < N && all[j][0] === all[i][0]) j++;
      const r = (i + j + 1) / 2;
      for (let k = i; k < j; k++) ranks[k] = r;
      i = j;
    }
    const sums = filled.map(() => 0), cnt = filled.map(() => 0);
    all.forEach(([, g], k) => { sums[g] += ranks[k]; cnt[g]++; });
    let H = 0;
    filled.forEach((_, gi) => { H += sums[gi] * sums[gi] / cnt[gi]; });
    H = 12 / (N * (N + 1)) * H - 3 * (N + 1);
    const df = filled.length - 1, p = Site.chiSquareTail(H, df);
    return { n: N, statistic: H, freedom: df, p, summary: `Kruskal–Wallis H=${H.toFixed(1)}, df=${df}, ${Site.formatP(p)}` };
  }
  function crossBars(data, rowKey, colKey, focus) {   // one bar per value of the row field, split by the column field
    const rows = Site.FIELDS[rowKey];
    const groups = rows.order.map(value => ({ label: rows.name[value], items: data.filter(d => d[rowKey] === value && d[colKey]) }));
    return Site.stackedBars(groups, focus ? Site.focusSplit(Site.FIELDS[colKey], focus) : Site.FIELDS[colKey], d => d[colKey]).html;
  }
  function shareFor(panel, data) {   // the story version: one share of the focus value per row group
    const rows = Site.FIELDS[panel.rowKey];
    return Site.shareBars(rows.order.map(value => ({ key: value, label: rows.name[value], items: data.filter(d => d[panel.rowKey] === value && d[panel.colKey]) })), d => d[panel.colKey] === panel.focus, panel.share).html;
  }
  function numberBars(data, groupKey, numberKey) {   // the median per value of the group field
    const field = Site.FIELDS[groupKey], groups = numberGroups(data, groupKey, numberKey);
    const shown = field.order.map((value, i) => ({ label: field.name[value], numbers: groups[i], median: Site.median(groups[i]) })).filter(group => group.numbers.length);
    const longest = Math.max(...shown.map(group => group.median), 1);
    return shown.map(group => `<div class="numbar-row">
        <div class="numbar-label">${group.label}</div>
        <div class="numbar-track"><div class="numbar-fill" style="width:${Math.min(100, Math.round(group.median / longest * 100))}%"><span class="numbar-fill-val">${group.median.toFixed(1)}</span></div></div>
        <div class="numbar-n">n=${group.numbers.length}</div>
      </div>`).join('');
  }

  function grpPct(data, rowKey, rowVal, colKey, colVal) {
    const sub = data.filter(d => d[rowKey] === rowVal && d[colKey]);
    if (!sub.length) return 0;
    return Math.round(sub.filter(d => d[colKey] === colVal).length / sub.length * 100);
  }
  // Same as grpPct, but inside one stratum (e.g. seniority === 'senior') - so
  // stratified claims in the panel copy recompute against the live corpus instead
  // of being frozen as literal percentages that silently rot between regenerations.
  function grpPctIn(data, stratKey, stratVal, rowKey, rowVal, colKey, colVal) {
    return grpPct(data.filter(d => d[stratKey] === stratVal), rowKey, rowVal, colKey, colVal);
  }
  function grpPctExcl(data, rowKey, rowVal, colKey, colVal, exclVal) {
    const sub = data.filter(d => d[rowKey] === rowVal && d[colKey] && d[colKey] !== exclVal);
    if (!sub.length) return 0;
    return Math.round(sub.filter(d => d[colKey] === colVal).length / sub.length * 100);
  }
  // Figures quoted in the panel copy, computed from the live data so the text cannot drift from it
  function vOf(data, a, b) { const s = chiSquareFor(data, a, b); return s ? s.effect.toFixed(2) : '–'; }
  function testLine(data, a, b) {
    const s = chiSquareFor(data, a, b);
    return s ? `χ²=${s.statistic.toFixed(2)}, ${Site.formatP(s.p)}, Cramér's V≈${s.effect.toFixed(2)}, n=${Site.formatCount(s.n)}` : 'too few records to test';
  }
  function pText(data, a, b) { const s = chiSquareFor(data, a, b); return s ? Site.formatP(s.p) : 'p n/a'; }
  function meanBy(data, groupKey, groupVal, numKey) {
    const vals = data.filter(d => d[groupKey] === groupVal).map(d => parseFloat(d[numKey])).filter(v => !isNaN(v));
    return vals.length ? +(vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1) : 0;
  }
  function notStatedShares(data) {
    const per = ['early', 'mid', 'mature'].map(m => grpPct(data, 'data_team_maturity', m, 'work_arrangement', 'not_stated'));
    const stated = data.filter(d => d.work_arrangement && d.work_arrangement !== 'not_stated');
    const withField = data.filter(d => d.work_arrangement);
    return {
      lo: Math.min(...per), hi: Math.max(...per),
      all: withField.length ? Math.round(100 * (withField.length - stated.length) / withField.length) : 0,
      remote: stated.length ? Math.round(100 * stated.filter(d => d.work_arrangement === 'remote').length / stated.length) : 0,
    };
  }
  function medianBy(data, groupKey, groupVal, numKey) {
    return Site.median(data.filter(d => d[groupKey] === groupVal).map(d => parseFloat(d[numKey])));
  }

  /* ── the panels; each carries the theme it belongs to on the data page ── */
  function relationships(data) {

    const ns = notStatedShares(data);
    const stated = data.filter(d => d.work_arrangement && d.work_arrangement !== 'not_stated');
    const wa = (m, k) => grpPctExcl(data, 'data_team_maturity', m, 'work_arrangement', k, 'not_stated');
    const ratio = (a, b) => (a / Math.max(1, b)).toFixed(1);
    const nIn = r => data.filter(d => d.geo_macro === r).length;
    const salIn = r => data.filter(d => d.geo_macro === r && d.salary_min && d.salary_max).length;
    const cnt = (k, v) => data.filter(d => d[k] === v).length;
    const share = (rows, test) => Site.percentWhere(rows, test);
    const span = window.JDViz ? JDViz.savedSpan(data) : 'over a few months';
    /* "stronger than", "about as strong as" or "weaker than", so a comparison in the text follows the data */
    const strength = (a, b) => { const gap = parseFloat(a) - parseFloat(b); return Math.abs(gap) < 0.03 ? 'about as strong as' : gap > 0 ? 'stronger than' : 'weaker than'; };
    const gapOf = (k, a, b, colKey, colVal) => grpPct(data, k, a, colKey, colVal) - grpPct(data, k, b, colKey, colVal);
    const nycSpeed = data.filter(d => d.geo_macro === 'nyc_metro' && d.velocity_vs_rigour === 'velocity');
    const fearNoOwner = data.filter(d => ['high', 'moderate'].includes(d.loss_aversion_framing) && d.testing_framing && d.testing_framing !== 'responsibility');
    const fearAds = data.filter(d => ['high', 'moderate'].includes(d.loss_aversion_framing));
    const panels = [
      {
        id: 'rel-maturity-mission', rowKey: 'data_team_maturity', colKey: 'greenfield_vs_fix', focus: 'greenfield', share: { lead: 'early', base: 'mature', measure: 'Ads that ask you to build from scratch, by team stage' },
        storyTitle: () => (grpPct(data,'data_team_maturity','early','greenfield_vs_fix','greenfield') >= 3 * grpPct(data,'data_team_maturity','mature','greenfield_vs_fix','greenfield') ? 'Building from scratch is an early-stage job' : undefined),
        headline: () => `${grpPct(data,'data_team_maturity','early','greenfield_vs_fix','greenfield')}% of early-stage ads ask you to build from scratch, against ${grpPct(data,'data_team_maturity','mature','greenfield_vs_fix','greenfield')}% at mature teams. Mature teams mostly hire to fix and scale what exists.`,
       
        takeaway: 'Building from scratch happens almost only at early-stage teams. Mature teams mostly hire to fix and scale what they have.',
        q: 'Where is the "build from scratch" work, really?',
        statFn: () => `${grpPct(data,'data_team_maturity','early','greenfield_vs_fix','greenfield')}% of early-stage ads ask you to build from scratch. At mature teams it is ${grpPct(data,'data_team_maturity','mature','greenfield_vs_fix','greenfield')}%. Mature teams most often describe a mix (${grpPct(data,'data_team_maturity','mature','greenfield_vs_fix','mixed')}%), and ${grpPct(data,'data_team_maturity','mature','greenfield_vs_fix','fix_scale')}% ask you to fix and scale what exists.`,
        read: `The common advice is to join an early-stage team if you want to build from scratch. The data backs it more firmly than almost anything else here (Cramér's V≈${vOf(data,'data_team_maturity','greenfield_vs_fix')}, where 0 is no link and 1 is total). Mature teams have the largest share of fix-and-scale roles, at ${grpPct(data,'data_team_maturity','mature','greenfield_vs_fix','fix_scale')}%. They are the most likely to hire someone to repair or replace a system that isn't working. Mid-stage teams mostly describe a mix (${grpPct(data,'data_team_maturity','mid','greenfield_vs_fix','mixed')}%). That is the least clearly scoped kind of role, and mid-stage teams post most of the ads.`,
        tip: {
          seeker: `If you want to build something from scratch for your portfolio, look at early-stage teams. A mid-stage ad that says "modernise our stack" will rarely give you that. If you like fixing broken systems, mature teams that say "fix and scale" may suit you better than their senior-heavy titles suggest.`,
          manager: `Candidates guess the work from your stage before they read the ad. Early stage reads as building, mature as fixing. If your mid-stage "modernise our stack" role is mostly upkeep, say so. A mismatch shows within three months, and it costs you the candidate you worked hardest to hire.`,
        },
      },
      {
        id: 'rel-domain-stakeholder', rowKey: 'domain_risk', colKey: 'stakeholder_orientation',
        headline: () => `${grpPct(data,'domain_risk','high','stakeholder_orientation','finance')}% of high-risk ads serve finance, against ${grpPct(data,'domain_risk','moderate','stakeholder_orientation','finance')}% of moderate-risk ads. In ads, "high stakes" mostly means finance.`,
       
        takeaway: `"High stakes" in an ad mostly means finance. ${grpPct(data,'stakeholder_orientation','finance','domain_risk','high')}% of finance-facing ads are high-risk, against ${grpPct(data,'stakeholder_orientation','product','domain_risk','high')}% of product-facing ones.`,
        q: 'Where does "high stakes" actually concentrate?',
        statFn: () => `${grpPct(data,'domain_risk','high','stakeholder_orientation','finance')}% of high-risk roles serve finance, against ${grpPct(data,'domain_risk','moderate','stakeholder_orientation','finance')}% of moderate-risk roles. Seen the other way, ${grpPct(data,'stakeholder_orientation','finance','domain_risk','high')}% of finance-facing ads are high-risk, against ${grpPct(data,'stakeholder_orientation','product','domain_risk','high')}% of product-facing ads (${data.filter(d=>d.domain_risk==='high'&&d.stakeholder_orientation==='product').length} high-risk product ads).`,
        read: `Risk is not spread evenly across the people the work serves. It gathers in finance, where rules from outside define what "high stakes" means: accounting standards, audits and financial controls. Product analytics is far less often called high-risk, even though a wrong experiment result can cost real revenue. No regulator sets a risk bar for A/B tests the way one does for financial reporting, so employers default to "moderate". This is one of the strongest links in the data (Cramér's V≈${vOf(data,'domain_risk','stakeholder_orientation')}).`,
        tip: {
          seeker: `Calling your work "high-stakes" on a CV is most credible when it points at finance or compliance work. Used for product analytics, it will read as inflated against how this market labels risk.`,
          manager: `Candidates have learned that "high stakes" means finance. If mistakes in your area carry a real cost, such as safety, medical, marketplace trust or experiment revenue, say what can go wrong and what it costs. The sector name alone won't say it.`,
        },
      },
      {
        id: 'rel-testing-rigour', rowKey: 'testing_framing', colKey: 'velocity_vs_rigour',
       
        takeaway: '"Rigour" language tells you the team values getting things right. It doesn\'t tell you whether quality is your own job. Check how the ad talks about testing.',
        q: 'Is "quality" a team value, or your own job?',
        statFn: () => `${grpPct(data,'testing_framing','responsibility','velocity_vs_rigour','rigour')}% of ads that make quality the hire's job also stress rigour over speed. Among ads that don't mention testing, it is ${grpPct(data,'testing_framing','absent','velocity_vs_rigour','rigour')}%. Based on ${Site.formatCount(data.filter(d=>d.testing_framing).length)} ads.`,
        read: `An ad that stresses getting things right over moving fast is not the same as one that makes you answer for data quality. "Owns quality" marks the ads where testing is written into the job as the hire's own duty, not left to "the team" or a tool. That tells you more about how your first three months will go. ${share(data.filter(d=>d.testing_framing), d=>d.testing_framing==='responsibility')}% of ads do this, so it is common, and the link to rigour language is one of the clearer ones in the data (Cramér's V≈${vOf(data,'testing_framing','velocity_vs_rigour')}).`,
        tip: {
          seeker: `For ads that make quality your job, lead with what you owned: "owned the data contract framework", "cut production incidents by X%". For ads that don't mention testing, don't stack your CV with quality points. Lead with what you delivered.`,
          manager: `"Data quality mindset" is in almost every ad, so it filters for nobody. Most ads here go further and make quality the hire's job, so that alone won't stand out either. Name the part they own: "you own the data contract framework", "you set the testing standards". If quality is team culture rather than this hire's job, don't call it ownership. Candidates will notice in the interview.`,
        },
      },
      {
        id: 'rel-seniority-autonomy', rowKey: 'seniority', colKey: 'autonomy_level',
       
        takeaway: `A senior title lifts the share of roles that set direction from ${grpPct(data,'seniority','mid','autonomy_level','strategic')}% at mid level to ${grpPct(data,'seniority','senior','autonomy_level','strategic')}%. Within senior titles, most roles still don't.`,
        q: 'Does a "Senior" title tell you who sets direction?',
        statFn: () => `${grpPct(data,'seniority','senior','autonomy_level','strategic')}% of senior roles set direction (${Site.formatCount(cnt('seniority','senior'))} ads), against ${grpPct(data,'seniority','mid','autonomy_level','strategic')}% of mid-level roles (${Site.formatCount(cnt('seniority','mid'))} ads). ${grpPct(data,'seniority','staff','autonomy_level','strategic')}% of staff roles do, but there are only ${cnt('seniority','staff')} of them.`,
        read: `<strong>Partly.</strong> A senior title lifts the share of roles that set direction from ${grpPct(data,'seniority','mid','autonomy_level','strategic')}% to ${grpPct(data,'seniority','senior','autonomy_level','strategic')}%. But within the title, fewer than half do. Staff and lead titles look strongly direction-setting, but those groups are small. Part of the test's result comes from groups too small to trust one by one. The gap between senior and mid is the part that holds.`,
        tip: {
          seeker: `The step from mid to senior is worth filtering on. Within senior roles, read the verbs: "define", "own" and "shape" against "support", "assist" and "deliver". Ask in the interview which decisions the role makes alone in year one. Don't pay extra for a staff title on the strength of this data; there are too few of those ads.`,
          manager: `Within senior roles, candidates can't tell a direction-setting role from one that works through tickets. Name the decisions the role owns in year one: "you choose the modelling design", "you set the testing roadmap". It costs nothing, and without it strong candidates will ask about scope in your first screen.`,
        },
      },
      {
        id: 'rel-mission-autonomy', rowKey: 'greenfield_vs_fix', colKey: 'autonomy_level',
       
        takeaway: `What you would build is a sign of your say over direction. As a sign, it is ${strength(vOf(data,'greenfield_vs_fix','autonomy_level'), vOf(data,'data_team_maturity','autonomy_level'))} the team's stage. Read the line about the work, not only "About us".`,
        q: 'What tells you more about your say over direction: company stage, or the work itself?',
        statFn: () => `${grpPct(data,'greenfield_vs_fix','greenfield','autonomy_level','strategic')}% of build-from-scratch roles set direction, against ${grpPct(data,'greenfield_vs_fix','fix_scale','autonomy_level','strategic')}% of fix-and-scale roles. Those mostly carry out plans (${grpPct(data,'greenfield_vs_fix','fix_scale','autonomy_level','execution')}%). This link (Cramér's V≈${vOf(data,'greenfield_vs_fix','autonomy_level')}) is ${strength(vOf(data,'greenfield_vs_fix','autonomy_level'), vOf(data,'data_team_maturity','autonomy_level'))} the link between team stage and direction (V≈${vOf(data,'data_team_maturity','autonomy_level')}).`,
        read: `Team stage and the work both relate to how much say you get, and the two overlap. Early-stage teams hand out most of the build-from-scratch work, and that work carries the most say. So the work itself is the more direct thing to read. A mature company running a real new build, such as a new platform or a first machine-learning pipeline, looks like the build-from-scratch group here, not like the mature group in the team-stage panel. Roles with a mix of building and fixing fall between the two (${grpPct(data,'greenfield_vs_fix','mixed','autonomy_level','strategic')}% set direction), as you would expect from a real blend.`,
        tip: {
          seeker: `A mature or mid-stage ad can still describe a real new build: not "modernise everything", but "build the first X". Treat that as a stronger sign of say over direction than the company's stage. Read what the work is, not only the "About us" section.`,
          manager: `If part of your team's work is a real new build, name the project. That says more than "early-stage energy" or other talk about your stage. It reads as a firmer promise.`,
        },
      },
      {
        id: 'rel-authorship-autonomy', rowKey: 'jd_authorship', colKey: 'autonomy_level',
        headline: () => `${grpPct(data,'jd_authorship','hiring_manager','autonomy_level','strategic')}% of ads written by the hiring manager ask you to set direction, against ${grpPct(data,'jd_authorship','recruiter','autonomy_level','strategic')}% of ads from a recruiter's template.`,
       
        takeaway: 'An ad from a recruiter\'s template doesn\'t just leave out tools. It also undersells how much say the role has.',
        q: 'Does who wrote the ad tell you about the job itself, not only the tool list?',
        statFn: () => `${grpPct(data,'jd_authorship','hiring_manager','autonomy_level','strategic')}% of ads written by the hiring manager set direction, against ${grpPct(data,'jd_authorship','recruiter','autonomy_level','strategic')}% of recruiter-written ads. ${grpPct(data,'jd_authorship','recruiter','autonomy_level','execution')}% of recruiter-written ads describe carrying out plans instead. That is a ${gapOf('jd_authorship','hiring_manager','recruiter','autonomy_level','strategic')}-point gap, against ${gapOf('jd_authorship','hiring_manager','recruiter','dbt_named','named')} points for whether the ad names dbt.`,
        read: `This follows the same logic as the dbt panel. An engineer writing their own ad tends to describe the decisions the role really makes. A template built to be found in searches falls back on safe duties such as "deliver", "support" and "assist", whatever the role really is. This link (Cramér's V≈${vOf(data,'jd_authorship','autonomy_level')}) is ${strength(vOf(data,'jd_authorship','autonomy_level'), vOf(data,'jd_authorship','dbt_named'))} the link to naming dbt (V≈${vOf(data,'jd_authorship','dbt_named')}). If you are trying to read the scope of a role rather than its tools, this is the more useful of the two.`,
        tip: {
          seeker: `Weigh who wrote the ad when you judge what it promises. An engineer-written ad that says "you'll own X" is more likely to mean it. A recruiter template that says the same is worth checking in the first call. That phrasing from a template turns into real say over direction much less often.`,
          manager: `An ad that starts from a recruiter's template is more likely to undersell the role's scope, not just its tools. Candidates who care about ownership read this sign and drop out. If the role makes real decisions, have the hiring manager write or review that section. It is the cheapest fix for a role that is better than its ad.`,
        },
      },
      {
        id: 'rel-authorship-dbt', rowKey: 'jd_authorship', colKey: 'dbt_named',
       
        takeaway: 'An engineer-written ad that leaves out dbt tells you something. A recruiter\'s template that leaves it out tells you very little.',
        q: 'An ad doesn\'t mention dbt. Does that mean the team doesn\'t use it?',
        statFn: () => `${grpPct(data,'jd_authorship','hiring_manager','dbt_named','named')}% of ads written by the hiring manager name dbt, against ${grpPct(data,'jd_authorship','recruiter','dbt_named','named')}% of recruiter-written ads.`,
        read: `A hiring manager writes in the tools they actually screen for. A recruiter often works from a template. So a missing dbt means different things depending on who wrote the ad. In an engineer-written ad it says something about the tools. In a recruiter-written one it is close to noise. One caveat: who wrote the ad is the least consistent reading in the method. When the same ad was read three times, the three readings matched least often for this one. See the methodology page.`,
        tip: {
          seeker: `Don't drop a recruiter-written ad because your main tool isn't listed, and don't skip preparing for it either. In a clearly engineer-written ad, treat every named tool as something you will be screened on. For that writer, it probably is.`,
          manager: `Recruiter templates name dbt in ${grpPct(data,'jd_authorship','recruiter','dbt_named','named')}% of ads, against ${grpPct(data,'jd_authorship','hiring_manager','dbt_named','named')}% for engineer-written ones. Candidates discount generic ads, and the strongest drop out before you see them. Write the tools and duties yourself, or at least review them. Every named tool reads as a real screening point, and every missing one leaves candidates guessing about your team.`,
        },
      },
      {
        id: 'rel-maturity-autonomy', rowKey: 'data_team_maturity', colKey: 'autonomy_level',
       
        takeaway: 'Roles that set direction gather at early-stage teams. Most ads come from mid-stage teams, where the roadmap is already set.',
        q: 'Where does "own the data model" actually mean something?',
        statFn: () => `${grpPct(data,'data_team_maturity','early','autonomy_level','strategic')}% of early-stage roles set direction, against ${grpPct(data,'data_team_maturity','mid','autonomy_level','strategic')}% at mid-stage teams. Mid-stage teams post ${Math.round(data.filter(d=>d.data_team_maturity==='mid').length/(data.filter(d=>d.data_team_maturity).length||1)*100)}% of the ads.`,
        read: `Early-stage teams are the clearest source of real say over direction. The advice to go early holds up, but the link is moderate: about ${(parseFloat(vOf(data,'data_team_maturity','autonomy_level')) / parseFloat(vOf(data,'data_team_maturity','greenfield_vs_fix')) * 100).toFixed(0)}% of the strength of team stage's link to building or fixing (Cramér's V≈${vOf(data,'data_team_maturity','autonomy_level')} against ${vOf(data,'data_team_maturity','greenfield_vs_fix')}). Most ads come from mid-stage teams, where the roadmap is already set and the role extends it. Mid-stage roles carry out plans most often of the three stages (${grpPct(data,'data_team_maturity','mid','autonomy_level','execution')}%). Mature teams sit between mid and early stage (${grpPct(data,'data_team_maturity','mature','autonomy_level','strategic')}% set direction). Their platforms usually already have people setting direction.`,
        tip: {
          seeker: `If setting direction is what you want, look at early-stage teams first. Don't rely on the title at a mid-stage company to tell you. If you want structure and mentoring more than direction-setting, mid stage is an honest choice, not a second best.`,
          manager: `Candidates have learned that mid-stage roadmaps are already set, so ownership language from a mid-stage team gets discounted. If your role really does set direction, prove it: name a decision the last person in the seat made. If it doesn't, sell the structure, mentoring and scale instead. That is what your stage can credibly offer, and the people it attracts will stay.`,
        },
      },
      {
        id: 'rel-maturity-workarr', rowKey: 'data_team_maturity', colKey: 'work_arrangement',
       
        takeaway: `Between ${ns.lo}% and ${ns.hi}% of ads at every stage don't say where you will work. Among those that do, mature teams have settled on hybrid, and early-stage teams are still split.`,
        q: 'Is remote work still on offer, and who is just not saying?',
        statFn: () => `${grpPct(data,'data_team_maturity','mature','work_arrangement','not_stated')}% of mature-team ads don't say where you will work, against ${grpPct(data,'data_team_maturity','early','work_arrangement','not_stated')}% at early-stage teams. Silence is common at every stage (${ns.all}% of all ads). Among ads that do say, mature teams offer hybrid ${grpPctExcl(data,'data_team_maturity','mature','work_arrangement','hybrid','not_stated')}% of the time, against ${grpPctExcl(data,'data_team_maturity','early','work_arrangement','hybrid','not_stated')}% at early-stage teams.`,
        read: `Count the ads that say nothing and the picture changes. Between ${ns.lo}% and ${ns.hi}% of ads at every stage don't say where you will work. So any split into hybrid, remote and office describes only the ${100 - ns.all}% of ads that say. Among those, mature teams have mostly settled on hybrid (${wa('mature','hybrid')}%). Fully remote is uncommon, at about ${ns.remote}% of the ads that say. Early-stage teams are more split: ${wa('early','hybrid')}% hybrid, ${wa('early','onsite')}% office and ${wa('early','remote')}% remote. Small teams are likely still choosing their own default rather than following a company office policy. Mid-stage teams sit between (${wa('mid','hybrid')}% / ${wa('mid','onsite')}% / ${wa('mid','remote')}%), closer to mature teams. The share that says nothing is ${grpPct(data,'data_team_maturity','early','work_arrangement','not_stated')}% at early stage, ${grpPct(data,'data_team_maturity','mid','work_arrangement','not_stated')}% at mid stage and ${grpPct(data,'data_team_maturity','mature','work_arrangement','not_stated')}% at mature teams. Both versions of the test find a link, but a weak one. Among the three stated options: ${testLine(stated,'data_team_maturity','work_arrangement')}. With "not stated" as a fourth option: ${testLine(data,'data_team_maturity','work_arrangement')}. A strength near or below 0.10 is under this site's bar for a finding, so read this as a description of the ads. The ads were saved ${span}, too short a time to claim a trend either way.`,
        tip: {
          seeker: `If fully remote is a must, early-stage and smaller companies are your better bet. Mature-team ads that still offer it are the exception. But ${ns.lo}% to ${ns.hi}% of ads at every stage say nothing at all, so don't read silence as "office by default". Ask in the first call, whatever the company's stage. For mature-team ads that do say, expect two to three office days a week.`,
          manager: `If you are a mature team with real remote flexibility, say so clearly and early. It is rare enough that candidates may take it for boilerplate unless you are specific: days, places, exceptions. If your ad says nothing, you are among the ${ns.all}% that don't, which is common, but it isn't neutral. Strong candidates ask about it, and others skip the ad. Stating a policy, even a firm office default, does better than saying nothing.`,
        },
      },
      {
        id: 'rel-fear-collab', rowKey: 'loss_aversion_framing', colKey: 'collaboration_width', numeric: true,
       
        takeaway: `Ads that name a compliance or trust fear name ${medianBy(data,'loss_aversion_framing','high','collaboration_width').toFixed(0)} partner teams at the median, against ${medianBy(data,'loss_aversion_framing','none','collaboration_width').toFixed(0)} for ads with no fear. The count itself is rough, so treat it as something to ask about.`,
        q: 'Do fearful employers ask you to work with more teams?',
        statFn: () => `The median number of partner teams named is ${medianBy(data,'loss_aversion_framing','high','collaboration_width').toFixed(1)} for ads with a compliance or trust fear, ${medianBy(data,'loss_aversion_framing','moderate','collaboration_width').toFixed(1)} for ads with an operational fear and ${medianBy(data,'loss_aversion_framing','none','collaboration_width').toFixed(1)} for ads with no fear. Ads with any fear name more partner teams than ads with none.`,
        read: `Employers who write about compliance or trust failures, such as "regulatory exposure", "auditability" or "data reaching decision-makers", also name more partner teams in the duties. The median is ${+medianBy(data,'loss_aversion_framing','high','collaboration_width').toFixed(1)} teams against ${+medianBy(data,'loss_aversion_framing','none','collaboration_width').toFixed(1)}, and the means ${meanBy(data,'loss_aversion_framing','high','collaboration_width')} against ${meanBy(data,'loss_aversion_framing','none','collaboration_width')}. One reading: an employer that fears a specific failure gives the role more of the organisation to watch, so problems are caught before they spread. The compliance-or-trust group is ${data.filter(d => d.loss_aversion_framing === 'high').length} ads, and the difference is far beyond chance (Kruskal–Wallis p<0.0001). The partner-team count is the rougher of the two readings. Ads often say "cross-functional" without naming teams, and in a hand check it matched the hand count least often of all the readings. So treat the count as approximate, even though the difference between fear levels is solid. Team stage shows no clear rise in partner teams; see the patterns that did not hold.`,
        tip: {
          seeker: `If an ad reads as fearful, with compliance, trust or "single source of truth" language, expect wide contact with other teams, but check it. Ask in the interview: "how many teams does this role work with in a normal month?" Experience working across teams is still worth putting first for these ads.`,
          manager: `If your ad leans on trust or compliance language, candidates will expect to work with many teams. So tell them the real number. Name the partner teams and how much time they take. "Cross-functional" is boilerplate nobody reads, a number is useful, and a gap between fearful wording and the real scope shows up awkwardly in the first month.`,
        },
      },
      {
        id: 'rel-fear-domainrisk', rowKey: 'loss_aversion_framing', colKey: 'domain_risk',
       
        takeaway: 'Fear language in an ad can be trusted. Ads that name a compliance, audit or trust risk mostly sit in domains that were judged high-risk on separate evidence.',
        q: 'Does the fear in an ad track real stakes?',
        statFn: () => `${grpPct(data,'loss_aversion_framing','high','domain_risk','high')}% of ads with a compliance or trust fear are in high-risk domains, against ${grpPct(data,'loss_aversion_framing','none','domain_risk','high')}% of ads with no fear.`,
        read: `Ads that name a compliance, audit or trust risk mostly sit in domains judged high-risk, such as finance and regulated sectors (Cramér's V≈${vOf(data,'loss_aversion_framing','domain_risk')}). That is a useful check on the method. The two readings come from different quotes in the ad, and they land in the same place. So the fear language tracks something real about the role, not loose anxious wording. Fear framing is linked ${strength(vOf(data,'testing_framing','loss_aversion_framing'), vOf(data,'loss_aversion_framing','domain_risk'))} this to how the ad talks about testing (V≈${vOf(data,'testing_framing','loss_aversion_framing')}); see that panel.`,
        tip: {
          seeker: `The fear in an ad is one of the more trustworthy signs here. If it names compliance, audit or trust risk, take it as evidence of real stakes, not corporate boilerplate.`,
          manager: `If your risk language is honest, candidates and their tools can read real stakes from it, because in this market that language does go with real risk. The flip side: borrowing "audit-proof" or "compliance-first" for a role that isn't high-stakes reads as inflated, because this pairing holds so consistently elsewhere.`,
        },
      },
      {
        id: 'rel-testing-fear', rowKey: 'testing_framing', colKey: 'loss_aversion_framing',
       
        takeaway: '"You own quality" almost always comes with a named fear. Ownership with no stated risk is the unusual combination, and worth asking about.',
        q: 'Does "you own quality" come with "we are afraid of something"?',
        statFn: () => `Only ${grpPct(data,'testing_framing','responsibility','loss_aversion_framing','none')}% of ads that make quality the hire's job name no fear at all, against ${grpPct(data,'testing_framing','absent','loss_aversion_framing','none')}% of ads that never mention testing.`,
        read: `Two separate readings move together closely (Cramér's V≈${vOf(data,'testing_framing','loss_aversion_framing')}, among the strongest links in the data). Ads that make quality the hire's job almost always name a fear too. It is usually about things breaking, and sometimes about compliance or trust. The combination "just deliver, no stated risk, but you own quality" is rare. This is more a consistency check than a surprise. An employer who writes quality ownership into the role usually says what it is protecting against. The more telling group is the reverse: ${fearNoOwner.length} of the ${fearAds.length} ads that name a fear (${share(fearAds, d => fearNoOwner.includes(d))}%) don't make anyone own quality. The risk is named, but nobody is clearly responsible for it.`,
        tip: {
          seeker: `If an ad makes quality your job but names no specific fear, such as incidents, compliance or trust, ask what "quality" is protecting against. It is an unusual combination, and worth clearing up before you accept.`,
          manager: `If your ad asks the hire to own data quality, name what you are protecting against: past incidents, compliance exposure or stakeholder trust. That is the usual, more credible pairing. Ownership with no stated risk reads as vaguer than most ads that use it.`,
        },
      },
      {
        id: 'rel-ai-autonomy', rowKey: 'ai_role', colKey: 'autonomy_level',
       
        takeaway: 'Ads that expect you to use AI tools lean towards setting direction, not towards junior work. This may come from the kind of company rather than the AI ask itself.',
        q: 'Is "use AI coding tools" a junior ask, or a senior one?',
        statFn: () => `${grpPct(data,'ai_role','ai_user','autonomy_level','strategic')}% of roles that ask you to use AI coding tools set direction. That is close to roles that build for AI (${grpPct(data,'ai_role','ai_enabler','autonomy_level','strategic')}%), and well above roles with no AI ask (${grpPct(data,'ai_role','none','autonomy_level','strategic')}%).`,
        read: `You might guess that "use Copilot or Claude Code" is a junior ask, to get scoped work done faster, and that building for AI is the senior one. The data runs the other way. Ads that expect AI-tool fluency set direction far more often than ads with no AI ask, and come close to the roles that build for AI. One reading: naming a specific AI habit, such as "use Claude Code in your daily work", marks an employer confident enough in its engineering culture to be specific. It reads more as "work at a higher level" than as a junior skill to tick off. This finding came from exploring the data, not from a test planned in advance. It also overlaps with another pattern: ads with an AI ask describe building from scratch a little more often (${grpPct(data,'ai_role','ai_user','greenfield_vs_fix','greenfield')}% of AI-tool ads and ${grpPct(data,'ai_role','ai_enabler','greenfield_vs_fix','greenfield')}% of build-for-AI ads, against ${grpPct(data,'ai_role','none','greenfield_vs_fix','greenfield')}% with no AI ask), and that work carries more say on its own. So part of this may come from the kind of company, not the AI ask.`,
        tip: {
          seeker: `Don't read "must be comfortable with AI coding tools" as a sign of a junior or narrow role. In this market it goes with more say over direction, not less. Take it as a sign the employer is being specific about how it works, which is a good sign in itself.`,
          manager: `Naming an AI-tool expectation doesn't lower your role's bar. If anything, it goes with the ads that give more say over direction. If part of the job really is working faster with AI tools, saying so won't undersell the role's seniority.`,
        },
      },
      {
        id: 'rel-mentorship-autonomy', rowKey: 'autonomy_level', colKey: 'rt_mentorship',
       
        takeaway: 'Among senior titles, an ad that sets direction is much more likely to list mentoring. At mid level, mentoring is rare either way.',
        q: 'Does an ad\'s say over direction tell you about people work, beyond what the title says?',
        statFn: () => `${grpPct(data,'autonomy_level','strategic','rt_mentorship','yes')}% of ads that set direction list mentoring or leading people in their duties, against ${grpPct(data,'autonomy_level','execution','rt_mentorship','yes')}% of ads that carry out plans. The pattern sits in senior titles. Within senior ads it runs ${grpPctIn(data,'seniority','senior','autonomy_level','execution','rt_mentorship','yes')}% → ${grpPctIn(data,'seniority','senior','autonomy_level','mixed','rt_mentorship','yes')}% → ${grpPctIn(data,'seniority','senior','autonomy_level','strategic','rt_mentorship','yes')}% (carries out plans → mixed → sets direction). Within mid-level ads it stays low: ${grpPctIn(data,'seniority','mid','autonomy_level','execution','rt_mentorship','yes')}% → ${grpPctIn(data,'seniority','mid','autonomy_level','mixed','rt_mentorship','yes')}% → ${grpPctIn(data,'seniority','mid','autonomy_level','strategic','rt_mentorship','yes')}%.`,
        read: `The two sides of this pairing come from different methods on purpose. Who sets direction is a reading of the whole ad, from verbs like "define", "own" and "shape". Mentoring is a keyword match on the duty lines, such as "mentor", "coach", "grow the team" and "line manage". The two don't look for the same words, so this is a real link, not one text measured twice. It is one of the stronger findings here (Cramér's V≈${vOf(data,'autonomy_level','rt_mentorship')}, ${pText(data,'autonomy_level','rt_mentorship')}). Splitting by title shows where it sits. Among senior ads, one that sets direction lists mentoring about ${ratio(grpPctIn(data,'seniority','senior','autonomy_level','strategic','rt_mentorship','yes'), grpPctIn(data,'seniority','senior','autonomy_level','execution','rt_mentorship','yes'))} times as often as one that carries out plans, with the same title. Among mid-level ads mentoring is uncommon at every level of say, and the direction-setting group there is too small to support a claim alone. So once an ad is pitched at senior level, its say over direction, not the title, tells you whether developing people is part of the job.`,
        tip: {
          seeker: `At senior level, don't let the title tell you whether you'll mentor anyone. Look for "own", "define", "shape" or "drive" in the duties. They predict people work better than the title does. At mid level the sign is weak both ways: most mid-level ads don't mention mentoring, so its absence tells you little.`,
          manager: `If part of the role is developing junior colleagues, write the duties so the role clearly sets direction ("own this area", "define the approach"). Candidates read the people side from that more than from the title. A mid-level ad that only describes carrying out plans reads as solo work, even if you expect some informal mentoring. Say so if you want it read that way.`,
        },
      },
      {
        id: 'rel-infra-authorship', rowKey: 'jd_authorship', colKey: 'rt_infra',
       
        takeaway: 'Real warehouse work in the duties, not just tool names in a skills list, is a second, separate sign that the hiring manager wrote the ad.',
        q: 'Does who wrote the ad tell you how much real infrastructure detail you\'ll get?',
        statFn: () => `${grpPct(data,'jd_authorship','hiring_manager','rt_infra','yes')}% of ads written by the hiring manager list warehouse and infrastructure duties (Snowflake, BigQuery, Databricks, Terraform, CI/CD), against ${grpPct(data,'jd_authorship','recruiter','rt_infra','yes')}% of recruiter-written ads. That is a ${gapOf('jd_authorship','hiring_manager','recruiter','rt_infra','yes')}-point gap, against ${gapOf('jd_authorship','hiring_manager','recruiter','dbt_named','named')} points for whether the ad names dbt.`,
        read: `A recruiter working from a template can drop a tool name into a skills list. Naming platform work in the duties, such as "own Unity Catalog governance" or "manage the Snowflake warehouse costs", takes knowing what the team's infrastructure problem is. This link (Cramér's V≈${vOf(data,'jd_authorship','rt_infra')}) is ${strength(vOf(data,'jd_authorship','rt_infra'), vOf(data,'jd_authorship','dbt_named'))} the link to naming dbt (V≈${vOf(data,'jd_authorship','dbt_named')}). It is a separate check on who wrote the ad, because it uses none of the words the authorship reading looks for.`,
        tip: {
          seeker: `Infrastructure detail in the duties, not just a list of tools under "requirements", is another sign that the hiring manager wrote the ad. Weigh it when you judge how closely the ad reflects what the team needs.`,
          manager: `If you want your ad to read as written by someone who knows the stack, put the infrastructure work in the duties, not just tool names in the requirements. Candidates can tell the difference, and so can this analysis.`,
        },
      },
      {
        id: 'rel-domainrisk-rigour', rowKey: 'domain_risk', colKey: 'velocity_vs_rigour',
       
        takeaway: `Most high- and moderate-risk ads stress rigour over speed. Low-risk ads split about evenly (${grpPct(data,'domain_risk','low','velocity_vs_rigour','rigour')}%). Rigour language mainly tells you a role is not low-risk.`,
        q: 'Do high-stakes domains write more about rigour?',
        statFn: () => `${grpPct(data,'domain_risk','high','velocity_vs_rigour','rigour')}% of high-risk ads stress rigour over speed, against ${grpPct(data,'domain_risk','moderate','velocity_vs_rigour','rigour')}% of moderate-risk ads and ${grpPct(data,'domain_risk','low','velocity_vs_rigour','rigour')}% of low-risk ads.`,
        read: `Rigour is the usual framing for high- and moderate-risk roles, and the gap between those two is small. The real drop is at low risk, where only ${grpPct(data,'domain_risk','low','velocity_vs_rigour','rigour')}% of ads stress rigour. Low-risk ads are few (${cnt('domain_risk','low')}), so the link overall is modest (Cramér's V≈${vOf(data,'domain_risk','velocity_vs_rigour')}). Read rigour language as a weak sign on its own: it separates low-risk roles from the rest, but not high-risk roles from moderate ones.`,
        tip: {
          seeker: `Rigour language is expected almost everywhere. It tells you a role is probably not low-stakes, but not much more. What separates roles is whether quality is <em>your named job</em> (see the testing panel), not whether the ad says "data quality".`,
          manager: `"Data quality", "single source of truth" and "reliability" appear in most ads, so they hardly select anyone. They do go with real stakes, so keep them honest to your actual risk. What sets an ad apart is named duties and the decisions the role owns, not how much quality wording it carries.`,
        },
      },
      {
        id: 'rel-region-langgate', rowKey: 'geo_macro', colKey: 'language_gate_type',
       
        takeaway: `Requiring a language other than English is almost only a European pattern: ${grpPct(data,'geo_macro','europe','language_gate_type','hard')}% of European ads, ${grpPct(data,'geo_macro','apac','language_gate_type','hard')}% in APAC and ${grpPct(data,'geo_macro','nyc_metro','language_gate_type','hard')}% around New York.`,
        q: 'Which regions require another language, and how firmly?',
        statFn: () => `Another language is required in ${grpPct(data,'geo_macro','europe','language_gate_type','hard')}% of European ads (${Site.formatCount(cnt('geo_macro','europe'))} ads), against ${grpPct(data,'geo_macro','apac','language_gate_type','hard')}% in APAC (${cnt('geo_macro','apac')} ads) and ${grpPct(data,'geo_macro','nyc_metro','language_gate_type','hard')}% around New York (${cnt('geo_macro','nyc_metro')} ads). Counting ads where it is only a plus, Europe reaches ${100-grpPct(data,'geo_macro','europe','language_gate_type','none')}%.`,
        read: `This is a clear regional difference (Cramér's V≈${vOf(data,'geo_macro','language_gate_type')}, against ${vOf(data,'geo_macro','velocity_vs_rigour')} for rigour language by region). It was checked against the obvious other explanation, the mix of risk. Risk does differ between the three regions (${testLine(data,'geo_macro','domain_risk')}). But Europe has <em>fewer</em> high-risk ads (${grpPct(data,'geo_macro','europe','domain_risk','high')}%) than APAC (${grpPct(data,'geo_macro','apac','domain_risk','high')}%) or New York (${grpPct(data,'geo_macro','nyc_metro','domain_risk','high')}%). So risk works against this finding rather than causing it. Client-facing analytics roles in German-speaking countries, the Benelux and France often require the local language. English-first hiring in APAC and the US has no real equivalent. The New York group is small (${nIn('nyc_metro')} ads), so read its figure as a direction, not a precise number. Its pattern, almost no language requirements, fits the region's English-first hiring.`,
        tip: {
          seeker: `If you're applying in Europe, check the requirements for a language before you spend time on an application. It is the most common reason a European ad isn't open to you if you don't speak the local language. In APAC or around New York it matters much less.`,
          manager: `If your role needs a local language, for clients or regulators, say so clearly and early. Language requirements are common enough in Europe that candidates expect them stated, not implied. In APAC or New York a language requirement is unusual, so flag it clearly if you have one; candidates won't expect it.`,
        },
      },
      {
        id: 'rel-region-rigour', rowKey: 'geo_macro', colKey: 'velocity_vs_rigour',
       
        takeaway: 'Rigour language is about as common in APAC as in Europe, and less common around New York, even though New York has the most high-risk ads of the three.',
        q: 'Does "rigour" language mean the same thing everywhere?',
        statFn: () => `${grpPct(data,'geo_macro','europe','velocity_vs_rigour','rigour')}% of European ads stress rigour (${Site.formatCount(cnt('geo_macro','europe'))} ads), against ${grpPct(data,'geo_macro','apac','velocity_vs_rigour','rigour')}% in APAC (${cnt('geo_macro','apac')} ads) and ${grpPct(data,'geo_macro','nyc_metro','velocity_vs_rigour','rigour')}% around New York (${cnt('geo_macro','nyc_metro')} ads). New York is the outlier, though it has the most high-risk ads (${grpPct(data,'geo_macro','nyc_metro','domain_risk','high')}%).`,
        read: `The mix of risk differs only a little by region (Cramér's V≈${vOf(data,'geo_macro','domain_risk')}, checked before trusting this). So the gap reads as a difference in how similar roles are written, not a difference in stakes. European ads use governance, compliance and correctness wording even at moderate-risk, unregulated companies. Around New York, the few ads that stress speed are mostly early-stage teams (${nycSpeed.filter(d => d.data_team_maturity === 'early').length} of ${nycSpeed.length}). The link itself is weak (V≈${vOf(data,'geo_macro','velocity_vs_rigour')}), near this site's 0.10 bar for a finding. In practice, rigour language in a European ad is weaker evidence of high stakes than the same language in a US ad, because European ads reach for that wording more often whatever the risk.`,
        tip: {
          seeker: `Don't take rigour language in a European ad as strong evidence of high stakes. It is closer to the normal wording there. Around New York it is used more sparingly, so it is a slightly stronger sign. Either way, ask what a mistake would actually cost, rather than reading the wording literally.`,
          manager: `If you're hiring in Europe, rigour and compliance wording won't set you apart; most ads already use it. It won't separate a truly high-stakes role from a moderate one. If you're hiring in the US and your role has real compliance or trust stakes, naming them carries more weight, because fewer ads there use that wording.`,
        },
      },
      {
        id: 'rel-region-salary', rowKey: 'geo_macro', colKey: 'salary_stated',
       
        takeaway: `${Math.round(100 * salIn('nyc_metro') / Math.max(1, nIn('nyc_metro')))}% of ads around New York state a pay range, almost certainly because the law requires it. In APAC it is ${Math.round(100 * salIn('apac') / Math.max(1, nIn('apac')))}%.`,
        q: 'Where can I expect the ad to state the pay?',
        statFn: () => `${grpPct(data,'geo_macro','nyc_metro','salary_stated','stated')}% of ads around New York state a pay range (${cnt('geo_macro','nyc_metro')} ads), against ${grpPct(data,'geo_macro','europe','salary_stated','stated')}% in Europe (${Site.formatCount(cnt('geo_macro','europe'))} ads) and ${grpPct(data,'geo_macro','apac','salary_stated','stated')}% in APAC (${data.filter(d=>d.geo_macro==='apac'&&d.salary_stated==='stated').length} of ${cnt('geo_macro','apac')} ads).`,
        read: `The New York figure is very likely an effect of the law, not of employer culture. New York's pay-transparency law requires a posted range, so this number shows the law working, not unusually open employers. Don't expect the same rate in US cities without such a law. The APAC figure (${salIn('apac')} of ${nIn('apac')} ads) is close to none. Plan to ask, every time, whatever the company's size or reputation.`,
        tip: {
          seeker: `Around New York, expect a pay range as the norm, because the law requires it. An ad without one is more unusual there than elsewhere. In Europe, a missing range is normal, not a warning about one employer. In APAC, expect almost no ranges, and ask early if pay matters to you.`,
          manager: `If you're hiring in New York or another place with a pay-transparency law, check that you comply; it isn't optional there. If you're hiring in Europe or APAC, stating a real range still sets you apart. Candidates there don't expect it, so it stands out.`,
        },
      },
    ];
    return panels.map(panel => Object.assign(panel, THEME_OF[panel.id]));
  }

  /* ── the patterns we expected and the data did not support ── */
  function nulls(data) {
    const cnt = (k, v) => data.filter(d => d[k] === v).length;
    const remoteIn = stage => data.filter(d => d.data_team_maturity === stage && d.work_arrangement === 'remote').length;
    const noAiShare = data.filter(d => d.ai_role).length ? Math.round(data.filter(d => d.ai_role === 'none').length / data.filter(d => d.ai_role).length * 100) : 0;
    const dbtSurvey = '<a href="https://www.getdbt.com/resources/state-of-analytics-engineering-2026" target="_blank" rel="noopener">dbt Labs\' 2026 State of Analytics Engineering report</a>';
    const cards = [
      {
        id: 'null-remote-architecture', expect: 'Looked real at first: an example of why every pattern here is checked within groups',
        title: 'Remote ads don\'t carry less architecture and platform work',
        takeaway: 'It looked as if remote roles get less design work. The gap is not significant, and within each team stage no one work arrangement is always lowest.',
        resultFn: () => {
          const hy = grpPct(data,'work_arrangement','hybrid','rt_architecture','yes');
          const rm = grpPct(data,'work_arrangement','remote','rt_architecture','yes');
          const ns = grpPct(data,'work_arrangement','not_stated','rt_architecture','yes');
          return `The raw numbers: <strong>${hy}%</strong> of hybrid ads list architecture or platform-strategy duties, against <strong>${rm}%</strong> of remote ads and ${ns}% of ads that don't say where you work. The test across all ads is not significant (see below). "Remote roles get less design work" would be an easy headline, and it also fails the obvious check. Where you work and team stage are linked to each other, because mature teams lean hybrid. Split by team stage, no one arrangement is always lowest. At mid-stage teams, for example, it is hybrid ${grpPctIn(data,'data_team_maturity','mid','work_arrangement','hybrid','rt_architecture','yes')}%, remote ${grpPctIn(data,'data_team_maturity','mid','work_arrangement','remote','rt_architecture','yes')}% and not stated ${grpPctIn(data,'data_team_maturity','mid','work_arrangement','not_stated','rt_architecture','yes')}%. There are only ${remoteIn('early')} remote ads at early-stage teams and ${remoteIn('mature')} at mature teams, so the remote comparison in those groups is mostly noise.`;
        },
        testFn: () => chiBadge(data, 'work_arrangement', 'rt_architecture'),
        apply: {
          seeker: `Don't read "remote" as a sign you'll get less design work. The pattern that looked like that came from team stage and small groups, not from a real difference in the work. If design ownership matters to you, look at the company's stage, not where you work.`,
          manager: `Nothing to change in your ad. The story "remote means less strategic work" doesn't hold once tested properly. It is here as a caution: don't read any single comparison, on this page or anywhere, as cause and effect without checking whether a third factor explains it.`,
        },
      },
      {
        id: 'null-authorship-rigour', fields: ['jd_authorship'], expect: 'Expected: engineers should write like engineers',
        title: 'Engineer-written ads stress rigour more than recruiter ones',
        takeaway: 'Only a slight lean. Most ads stress rigour whoever wrote them, and the gap stays below this site\'s bar for the strength of a finding.',
        resultFn: () => {
          const hm = grpPct(data,'jd_authorship','hiring_manager','velocity_vs_rigour','rigour');
          const mx = grpPct(data,'jd_authorship','mixed','velocity_vs_rigour','rigour');
          const rc = grpPct(data,'jd_authorship','recruiter','velocity_vs_rigour','rigour');
          return `<strong>${hm}% / ${mx}% / ${rc}%</strong> of ads stress rigour when written by the hiring manager / by both / by a recruiter. Engineer-written ads lean slightly more towards rigour, but recruiter templates still stress it in most ads. With this many ads the test can pass p&lt;0.05 while the strength of the link (Cramér's V≈${vOf(data,'jd_authorship','velocity_vs_rigour')}) stays below the 0.10 bar used across this site. So it counts as a lean, not a finding. The recruiter group is also small (${cnt('jd_authorship','recruiter')} ads).`;
        },
        testFn: () => chiBadge(data, 'jd_authorship', 'velocity_vs_rigour'),
        apply: {
          seeker: 'Rigour language tells you little about who wrote the ad or how the team works. Who wrote it shows in how specific the tools are (see the dbt panel). Read the nouns, not the virtues.',
          manager: 'Sounding rigorous won\'t make the ad credible. Recruiter templates stress rigour in most ads too. What candidates read as "an engineer wrote this" is detail: named tools, real data volumes, concrete systems.',
        },
      },
      {
        id: 'null-maturity-partners', expect: 'Expected: large, spread-out data platforms should need more coordination',
        title: 'Mature teams name the most partner teams',
        takeaway: 'Partner teams named don\'t rise steadily with team stage. The difference between stages is small and not in stage order, so stage doesn\'t tell you how many teams you\'ll work with.',
        resultFn: () => {
          const early = medianBy(data,'data_team_maturity','early','collaboration_width');
          const mid = medianBy(data,'data_team_maturity','mid','collaboration_width');
          const mature = medianBy(data,'data_team_maturity','mature','collaboration_width');
          const means = ['early','mid','mature'].map(stage => meanBy(data,'data_team_maturity',stage,'collaboration_width'));
          const groups = numberGroups(data, 'data_team_maturity', 'collaboration_width');
          const kw = kruskalWallis(groups);
          const total = groups.reduce((sum, group) => sum + group.length, 0);
          const eps = kw && total > 1 ? (kw.statistic / (total - 1)).toFixed(2) : '–';
          const rises = early <= mid && mid <= mature;
          return `If large, spread-out platforms needed more coordination, mature teams would name the most partner teams. The medians are <strong>${early.toFixed(1)} / ${mid.toFixed(1)} / ${mature.toFixed(1)}</strong> and the means ${means.join(' / ')} for early / mid / mature teams. They ${rises ? 'rise with stage, but' : 'don\'t rise with stage, and'} the difference is small (ε²=${eps}, a measure of strength from 0 to 1).`;
        },
        testFn: () => Site.significanceLine(kruskalWallis(numberGroups(data, 'data_team_maturity', 'collaboration_width'))),
        apply: {
          seeker: 'Don\'t guess how many teams you\'ll work with from the team\'s stage. If it matters to you, count the teams named in the ad. That number is in the data; the shortcut isn\'t.',
          manager: 'Whatever your stage, "cross-functional collaboration" is boilerplate nobody reads. Name the partner teams. Candidates count them, and the count is one of the few honest signs of workload an ad can give.',
        },
      },
      {
        id: 'null-ai-platform', expect: 'Expected: people who build for AI should sit closest to platform teams',
        title: 'Roles that build for AI gather in platform teams',
        takeaway: 'It doesn\'t hold for roles that build for AI. They serve internal data teams at about the same rate as roles with no AI ask. The overall test can still flag, because roles that use AI tools lean towards product teams.',
        resultFn: () => {
          const builders = data.filter(d => d.ai_role === 'ai_enabler');
          const inPlatform = builders.filter(d => d.stakeholder_orientation === 'internal_data').length;
          return `Roles that ask you to <em>build</em> for AI, rather than use AI tools, don't gather in internal platform teams. <strong>${inPlatform} of ${builders.length} build-for-AI roles serve internal data users</strong> (${grpPct(data,'ai_role','ai_enabler','stakeholder_orientation','internal_data')}%), against ${grpPct(data,'ai_role','none','stakeholder_orientation','internal_data')}% of roles with no AI ask. The test below covers all three kinds of AI ask at once. Where it flags, the difference comes from roles that expect you to use AI tools: ${grpPct(data,'ai_role','ai_user','stakeholder_orientation','product')}% of them serve product teams, against ${grpPct(data,'ai_role','none','stakeholder_orientation','product')}% of roles with no AI ask.`;
        },
        testFn: () => chiBadge(data, 'ai_role', 'stakeholder_orientation'),
        apply: {
          seeker: `Internal platform roles are still a sensible place to pitch experience building for AI, but check it against live ads rather than treating it as fact. This data doesn't show one audience that sets these roles apart. Note also that ${noAiShare}% of ads here ask for no AI at all, while ${dbtSurvey} says 72% of its respondents use AI for coding every day. What employers screen for and how people say they work are different things.`,
          manager: `${noAiShare}% of ads still ask for no AI at all, while ${dbtSurvey} says 72% of its respondents use AI for coding every day. If AI fluency matters for your role, naming it still stands out. Just don't expect a particular team audience to be what sets the role apart.`,
        },
      },
      {
        id: 'null-urgency-pay', expect: 'Expected: an employer in a hurry should state the pay, to fill the role faster',
        title: 'Urgent ads state the pay more often',
        takeaway: 'They don\'t. Ads that say the hire is urgent state the pay about as often as the rest.',
        resultFn: () => `<strong>${grpPct(data,'urgency','urgent','salary_stated','stated')}%</strong> of the ${cnt('urgency','urgent')} ads that say the hire is urgent state a salary range, against <strong>${grpPct(data,'urgency','standard','salary_stated','stated')}%</strong> of the other ads.`,
        testFn: () => chiBadge(data, 'urgency', 'salary_stated'),
        apply: {
          seeker: 'Don\'t read "urgent" as a sign the pay will be stated or open to talks. Ask for the range on the first call, as you would with any ad.',
          manager: 'Most urgent ads leave the pay out too. If you need to hire fast, stating the range sets your ad apart from the others in a hurry.',
        },
      },
      {
        id: 'null-authorship-interview', fields: ['jd_authorship'], expect: 'Expected: the person who runs the interview should describe it',
        title: 'Hiring managers describe the interview',
        takeaway: 'Only a little more often, and few ads do it either way. The gap passes the chance test but stays below this site\'s bar for the strength of a finding.',
        resultFn: () => `<strong>${grpPct(data,'jd_authorship','hiring_manager','interview_stated','stated')}% / ${grpPct(data,'jd_authorship','mixed','interview_stated','stated')}% / ${grpPct(data,'jd_authorship','recruiter','interview_stated','stated')}%</strong> of ads describe the interview stages when written by the hiring manager / by both / by a recruiter. With this many ads the test can pass p&lt;0.05 while the strength of the link stays small.`,
        testFn: () => chiBadge(data, 'jd_authorship', 'interview_stated'),
        apply: {
          seeker: 'Expect to ask how the interview runs, whoever wrote the ad. Few ads say.',
          manager: 'Even ads written by hiring managers rarely describe the stages. One line on the process, such as the number of stages and how long they take, sets your ad apart.',
        },
      },
      {
        id: 'null-language-pay', expect: 'Looked real at first: an example of why every pattern here is checked within groups',
        title: 'Ads in other languages state the pay less often',
        takeaway: 'Only because most of them are European, where few ads state the pay. Within Europe, ads in English and ads in other languages state the pay about equally.',
        resultFn: () => {
          const europe = data.filter(d => d.geo_macro === 'europe');
          return `Across all ads, <strong>${grpPct(data,'ad_language','english','salary_stated','stated')}%</strong> of ads in English state a salary range, against <strong>${grpPct(data,'ad_language','other','salary_stated','stated')}%</strong> of ads in other languages. Within Europe it is <strong>${grpPct(europe,'ad_language','english','salary_stated','stated')}%</strong> against <strong>${grpPct(europe,'ad_language','other','salary_stated','stated')}%</strong>. The test below compares European ads only.`;
        },
        testFn: () => chiBadge(data.filter(d => d.geo_macro === 'europe'), 'ad_language', 'salary_stated'),
        apply: {
          seeker: 'The language of the ad tells you nothing about whether it states the pay. Where you would work does.',
          manager: 'Writing the ad in the local language doesn\'t make leaving out the pay more normal. Candidates judge it against the other ads in the region.',
        },
      },
    ];
    return cards.map(card => Object.assign(card, THEME_OF[card.id]));
  }

  /* theme and sub-heading on the data page, for every panel and every null result */
  const THEME_OF = {
    'rel-authorship-dbt': { theme: 'tools', group: 'Who wrote the ad' },
    'rel-infra-authorship': { theme: 'tools', group: 'Who wrote the ad' },
    'rel-mission-autonomy': { theme: 'signals', group: 'Who sets direction' },
    'rel-maturity-autonomy': { theme: 'signals', group: 'Who sets direction' },
    'rel-authorship-autonomy': { theme: 'signals', group: 'Who sets direction' },
    'rel-maturity-mission': { theme: 'signals', group: 'Building or fixing' },
    'rel-maturity-workarr': { theme: 'signals', group: 'Building or fixing' },
    'rel-domain-stakeholder': { theme: 'signals', group: 'What is at stake' },
    'rel-testing-rigour': { theme: 'signals', group: 'What is at stake' },
    'rel-fear-domainrisk': { theme: 'signals', group: 'What is at stake' },
    'rel-testing-fear': { theme: 'signals', group: 'What is at stake' },
    'rel-domainrisk-rigour': { theme: 'signals', group: 'What is at stake' },
    'rel-fear-collab': { theme: 'signals', group: 'What is at stake' },
    'rel-ai-autonomy': { theme: 'ai', group: 'Who asks for AI' },
    'rel-region-langgate': { theme: 'unsaid', group: 'By region' },
    'rel-region-rigour': { theme: 'unsaid', group: 'By region' },
    'rel-region-salary': { theme: 'unsaid', group: 'By region' },
    'rel-seniority-autonomy': { theme: 'ladder', group: 'What a title promises' },
    'rel-mentorship-autonomy': { theme: 'ladder', group: 'What a title promises' },
    'null-remote-architecture': { theme: 'signals' },
    'null-authorship-rigour': { theme: 'signals' },
    'null-maturity-partners': { theme: 'signals' },
    'null-ai-platform': { theme: 'ai' },
    'null-urgency-pay': { theme: 'unsaid' },
    'null-authorship-interview': { theme: 'unsaid' },
    'null-language-pay': { theme: 'unsaid' },
  };

  /* ── drawing ── */
  function testFor(panel, data) {
    const rows = panel.excl ? data.filter(d => d[panel.colKey] !== panel.excl) : data;
    return { rows, test: panel.numeric ? kruskalWallis(numberGroups(rows, panel.rowKey, panel.colKey)) : chiSquareFor(rows, panel.rowKey, panel.colKey) };
  }
  function fieldsFor(panel, data, rows) {   // the two fields a panel crosses, and the ads it counts once an ad missing either, or holding the value the panel sets aside, is excluded
    const counted = rows.filter(d => d[panel.rowKey] && (panel.numeric ? !isNaN(parseFloat(d[panel.colKey])) : d[panel.colKey])).length;
    return { fields: [panel.rowKey, panel.colKey], rows: counted, of: data.length, missing: data.length - counted };
  }
  const chartFor = (panel, rows) => (panel.numeric ? numberBars(rows, panel.rowKey, panel.colKey) : crossBars(rows, panel.rowKey, panel.colKey));
    function renderFull(panel, data) {
    const { rows, test } = testFor(panel, data);
    return `<div class="rel-panel" id="${panel.id}">${Site.panelContent({ question: panel.q, stat: panel.statFn(), test: Site.significanceLine(test),
      takeaway: panel.takeaway, method: panel.read, tips: panel.tip, viz: chartFor(panel, rows), rough: [panel.rowKey, panel.colKey], fields: fieldsFor(panel, data, rows) })}</div>`;
  }
  function renderStory(panel, data, source, more) {
    const { rows, test } = testFor(panel, data);
    return `<div class="rel-panel" id="story-${panel.id}">${Site.storyFigure({ id: `chart-${panel.id.replace(/^rel-/, '')}`, title: panel.storyTitle && panel.storyTitle(), headline: panel.headline ? panel.headline() : panel.takeaway, chart: panel.share ? shareFor(panel, rows) : panel.focus && !panel.numeric ? crossBars(rows, panel.rowKey, panel.colKey, panel.focus) : chartFor(panel, rows), stat: panel.statFn(),
      test: Site.significanceLine(test), method: panel.read, source, more, rough: [panel.rowKey, panel.colKey], fields: fieldsFor(panel, data, rows) })}</div>`;
  }
  function renderNull(card) {
    return `<div class="null-card" id="${card.id}"><div class="null-expect">${card.expect}</div><div class="null-title">${card.title}</div>
      <div class="null-result"><p class="null-takeaway">${card.takeaway}</p>${Site.roughNote(card.fields)}<details class="rel-details"><summary>The full breakdown</summary><div class="rel-details-body">${card.resultFn()}</div></details></div>
      <div class="null-test">${card.testFn()}</div>${Site.tipsHtml(card.apply)}</div>`;
  }
  /* why some pairings of a duty theme with a classification are left out: they would measure one signal twice */
  function overlapNote(data) {
    return `Some pairings of a duty theme with a classification are left out on purpose. The theme's keywords and the classification's own coding rules look for the same words, so crossing them would only show two methods agreeing with each other. The clearest case is data quality and testing against how an ad frames testing (Cramér's V=${vOf(data, 'testing_framing', 'rt_quality')}, the strongest pairing found). Security and privacy against domain risk or fear framing, owning data end to end against who sets direction, and any tool theme against a tool flag whose name is one of the theme's keywords are left out for the same reason. The duty panels shown passed that screen. They also held within the groups most likely to explain them away. The patterns that did not hold include one that looked real before that check.`;
  }

  return { RT_THEME_FIELDS, RT_THEME_ORDER, prepare, relationships, nulls, renderFull, renderStory, renderNull, overlapNote, chiSquareFor, numberGroups, kruskalWallis, vOf };
})();
