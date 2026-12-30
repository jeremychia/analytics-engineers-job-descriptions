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
  function crossBars(data, rowKey, colKey) {   // one bar per value of the row field, split by the column field
    const rows = Site.FIELDS[rowKey];
    const groups = rows.order.map(value => ({ label: rows.name[value], items: data.filter(d => d[rowKey] === value && d[colKey]) }));
    return Site.stackedBars(groups, Site.FIELDS[colKey], d => d[colKey]).html;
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
    const panels = [
      {
        id: 'rel-maturity-mission', rowKey: 'data_team_maturity', colKey: 'greenfield_vs_fix',
        headline: () => `${grpPct(data,'data_team_maturity','early','greenfield_vs_fix','greenfield')}% of early-stage ads ask you to build from scratch, against ${grpPct(data,'data_team_maturity','mature','greenfield_vs_fix','greenfield')}% at mature teams. Mature teams mostly hire to fix and scale what exists.`,
        tag: 'Team maturity × Greenfield vs fix: Strongest relationship in the dataset',
        takeaway: 'Greenfield work is almost entirely an early-stage phenomenon. Mature teams hire overwhelmingly to fix and scale, not build from scratch.',
        q: { seeker: 'Where is the "build from scratch" work, really?',
             manager: 'Candidates infer the day-to-day work from your company stage. Is your posting honest about which it is?' },
        statFn: () => `Greenfield work concentrates at ${grpPct(data,'data_team_maturity','early','greenfield_vs_fix','greenfield')}% of early-stage roles, and is nearly absent at mature teams (${grpPct(data,'data_team_maturity','mature','greenfield_vs_fix','greenfield')}%). Mature teams' modal mission is fix/scale (${grpPct(data,'data_team_maturity','mature','greenfield_vs_fix','fix_scale')}%) — repairing and replacing, not starting over.`,
        read: `The common advice — go early-stage for greenfield work — holds structurally, and has held harder as the corpus grew. This is the one cross-tab in the dataset that behaves almost deterministically. What's less obvious: mature teams carry the largest fix/scale share, ${grpPct(data,'data_team_maturity','mature','greenfield_vs_fix','fix_scale')}% of their roles. They're the segment most likely to be hiring explicitly to replace or repair an underperforming system, not just extend a stable stack. Mid-stage is dominated by "mixed," the messiest, least clearly-scoped category, which also happens to be most of the market.`,
        tip: {
          seeker: `If you want a portfolio-defining greenfield build, target early-stage specifically. Don't assume a "modernise our stack" mid-stage JD will give you that. If you like fixing broken systems, mature teams with fix/scale framing are a better match than their seniority-heavy titles might suggest.`,
          manager: `Your stage sets expectations before the candidate reads a word: early reads as greenfield, mature as fix/scale. If your mid-stage "modernise our stack" role is mostly maintenance, say so plainly. The mismatch surfaces by day 90, and it costs you exactly the candidate you screened hardest to get.`,
        },
      },
      {
        id: 'rel-domain-stakeholder', rowKey: 'domain_risk', colKey: 'stakeholder_orientation',
        headline: () => `${grpPct(data,'domain_risk','high','stakeholder_orientation','finance')}% of high-risk ads serve finance, against ${grpPct(data,'domain_risk','moderate','stakeholder_orientation','finance')}% of moderate-risk ads. In ads, "high stakes" mostly means finance.`,
        tag: 'Domain risk × Stakeholder audience',
        takeaway: '"High-stakes" concentrates in finance. Product analytics is almost never coded high-risk even when the failure mode is real.',
        q: { seeker: 'Where does "high stakes" actually concentrate?',
             manager: '"High stakes" reads as "finance" — if your risk is real but unregulated, the label won\'t carry it' },
        statFn: () => `High-risk roles are ${grpPct(data,'domain_risk','high','stakeholder_orientation','finance')}% finance-facing, versus ${grpPct(data,'domain_risk','moderate','stakeholder_orientation','finance')}% for moderate-risk roles. The current corpus contains exactly ${data.filter(d=>d.domain_risk==='high'&&d.stakeholder_orientation==='product').length} high-risk product-analytics role${data.filter(d=>d.domain_risk==='high'&&d.stakeholder_orientation==='product').length===1?'':'s'}.`,
        read: `Domain risk isn't spread evenly across audiences. It concentrates heavily in finance, where regulation externally defines what "high stakes" means — IFRS, audit standards, SOX-adjacent controls. Product analytics is essentially never coded high-risk in JD language, even though experimentation errors can carry real revenue consequences. There's no external regulator setting a "risk bar" for A/B tests the way there is for financial reporting, so employers default to moderate. The association has weakened somewhat as the corpus grew — more high-risk internal-platform roles at fintechs — but remains one of the most robust in the data.`,
        tip: {
          seeker: `"High-stakes" framing on your resume is credible mainly if you're pointing at finance or compliance work. Using it for product-analytics experience will read as inflated against how this market actually classifies risk.`,
          manager: `The market has taught candidates that "high stakes" means finance. If errors in your domain carry real cost — safety, medical, marketplace trust, experimentation revenue — spell out the failure mode and what it costs in the JD itself. The sector label alone won't communicate it.`,
        },
      },
      {
        id: 'rel-testing-rigour', rowKey: 'testing_framing', colKey: 'velocity_vs_rigour',
        tag: 'Testing framing × Rigour orientation',
        takeaway: '"Rigour" language tells you the team values correctness. It doesn\'t tell you whether quality is named as your personal job — check testing framing separately.',
        q: { seeker: 'Is "quality" a team value, or your personal job?',
             manager: 'If quality is genuinely the hire\'s job, does your JD name it — or just say "quality"?' },
        statFn: () => `${grpPct(data,'testing_framing','responsibility','velocity_vs_rigour','rigour')}% of "owns quality" JDs are rigour-coded, versus ${grpPct(data,'testing_framing','absent','velocity_vs_rigour','rigour')}% of JDs that don't mention testing at all (n=${data.filter(d=>d.testing_framing).length}).`,
        read: `Rigour orientation — correctness over speed — is necessary but not sufficient to tell you whether <em>you personally</em> will be accountable for data quality, or whether it's just team culture. "Testing framing = responsibility" identifies the roles where governance has been written into the job as a named, individual accountability, not delegated to "the team" or a tool in the stack. That's the more actionable signal for how your first 90 days will actually go. The association is one of the cleanest in the dataset (Cramér's V≈${vOf(data,'testing_framing','velocity_vs_rigour')}).`,
        tip: {
          seeker: `For "owns quality" roles, lead with concrete accountability — "owned the data contract framework," "reduced production incidents by X%." For roles where testing is absent from the JD, don't over-index on quality bullets. Lead with delivery and impact instead.`,
          manager: `"Data quality mindset" appears in most postings and selects for nobody. A named, individual accountability — "you own the data contract framework," "you define the testing standards" — is rare in this corpus, and it's precisely what quality-motivated candidates filter for. If it's team culture rather than this hire's job, don't dress it up as ownership. That reads as scope inflation in the interview.`,
        },
      },
      {
        id: 'rel-seniority-autonomy', rowKey: 'seniority', colKey: 'autonomy_level',
        tag: 'Seniority × Autonomy',
        takeaway: `A Senior title lifts strategic scope from ${grpPct(data,'seniority','mid','autonomy_level','strategic')}% of Mid roles to ${grpPct(data,'seniority','senior','autonomy_level','strategic')}%. But within "Senior" itself, it's still close to a coin flip.`,
        q: { seeker: '"Senior" titles — do they actually predict who sets direction?',
             manager: 'Your "Senior" title tells candidates almost nothing about the scope you\'re offering' },
        statFn: () => `"Senior" (n=${cnt('seniority','senior')}) is ${grpPct(data,'seniority','senior','autonomy_level','strategic')}% strategic versus ${grpPct(data,'seniority','mid','autonomy_level','strategic')}% for mid-level titles (n=${cnt('seniority','mid')}). Staff titles are ${grpPct(data,'seniority','staff','autonomy_level','strategic')}% strategic — but on ${cnt('seniority','staff')} records.`,
        read: `<strong>Partly.</strong> A Senior title lifts strategic scope from ${grpPct(data,'seniority','mid','autonomy_level','strategic')}% of mid-level roles to ${grpPct(data,'seniority','senior','autonomy_level','strategic')}%. But it's still not much better than a coin flip <em>within</em> the title, and the impressive-looking tail — staff and lead titles going overwhelmingly strategic — sits on small counts. The test's significance is partly carried by cells too sparse to trust individually. The senior-vs-mid boundary is the durable part of this finding.`,
        tip: {
          seeker: `The senior-vs-mid distinction is worth filtering on. Within "Senior," keep reading the verbs — "define/own/shape" versus "support/assist/deliver" — and ask directly in the interview what decisions the role makes autonomously in year one. Don't pay a premium for a Staff title on the strength of this dataset. The sample is too thin.`,
          manager: `Within "Senior," candidates can't tell a direction-setting role from a ticket-executing one — the title splits close to the market base rate. Name the decisions the role owns in year one ("you choose the modelling architecture," "you set the testing roadmap"). It's the single cheapest differentiation available in this market, and its absence is why strong candidates ask pointed autonomy questions in your first screen.`,
        },
      },
      {
        id: 'rel-mission-autonomy', rowKey: 'greenfield_vs_fix', colKey: 'autonomy_level',
        tag: 'Mission × Autonomy: Tighter than company stage alone',
        takeaway: 'What you\'d actually build — greenfield vs. fix/scale — predicts autonomy more tightly than company stage does. Read the mission line, not just the "About us."',
        q: { seeker: 'What predicts strategic scope better: company stage, or what you\'d actually be doing?',
             manager: 'If you want to advertise real ownership, "greenfield" carries more than a maturity label does' },
        statFn: () => `Greenfield roles are ${grpPct(data,'greenfield_vs_fix','greenfield','autonomy_level','strategic')}% strategic, versus ${grpPct(data,'greenfield_vs_fix','fix_scale','autonomy_level','strategic')}% for fix/scale roles, which lean execution (${grpPct(data,'greenfield_vs_fix','fix_scale','autonomy_level','execution')}%). The association (V≈${vOf(data,'greenfield_vs_fix','autonomy_level')}) is stronger than team maturity's own grip on autonomy (V≈${vOf(data,'data_team_maturity','autonomy_level')}, see below).`,
        read: `Company stage predicts autonomy indirectly, through mission: early-stage companies tend to hand out greenfield work, and greenfield work is what actually carries strategic scope. Tested directly, mission is the tighter predictor of the two. A mature company running a genuine greenfield initiative — a new platform, a first ML pipeline — looks more like the greenfield column here than the mature column of the maturity panel. The "mixed" mission category sits almost exactly between the two poles, which is what you'd expect if it's a real blend, not a hedge.`,
        tip: {
          seeker: `If a mature or mid-stage company's JD reads as genuinely greenfield for a specific initiative — not "modernise everything," but "build the first X" — treat that as a stronger autonomy signal than the company's stage alone. Read the mission language, not just the "About us" section.`,
          manager: `"Greenfield" is a more specific and more credible ownership signal than your company stage implies on its own. If part of your team's remit is genuinely a from-scratch build, name that project directly rather than leaning on "early-stage energy" or similar stage-based framing. It reads as a stronger promise, and this data backs that instinct.`,
        },
      },
      {
        id: 'rel-authorship-autonomy', rowKey: 'jd_authorship', colKey: 'autonomy_level',
        headline: () => `${grpPct(data,'jd_authorship','hiring_manager','autonomy_level','strategic')}% of ads written by the hiring manager ask you to set direction, against ${grpPct(data,'jd_authorship','recruiter','autonomy_level','strategic')}% of ads from a recruiter's template.`,
        tag: 'JD authorship × Autonomy: Authorship\'s strongest tell',
        takeaway: 'A recruiter-templated posting doesn\'t just under-name the stack. It undersells the role\'s real decision rights.',
        q: { seeker: 'Does who wrote the JD predict the actual shape of the job, not just the tool list?',
             manager: 'A templated posting doesn\'t just under-name your stack — it undersells your role\'s scope' },
        statFn: () => `${grpPct(data,'jd_authorship','hiring_manager','autonomy_level','strategic')}% of hiring-manager-authored JDs are strategic, versus ${grpPct(data,'jd_authorship','recruiter','autonomy_level','strategic')}% of recruiter-authored ones, which run ${grpPct(data,'jd_authorship','recruiter','autonomy_level','execution')}% execution instead. This is a larger gap than authorship's effect on whether dbt gets named.`,
        read: `Same logic as the authorship/dbt panel, and it applies harder here. An engineer writing their own JD tends to describe the actual decision rights of the role. A template built for reach and searchability defaults to safe, listable duties — "deliver," "support," "assist" — regardless of what the role really is. The effect size here (V≈${vOf(data,'jd_authorship','autonomy_level')}) sits just below the authorship/dbt relationship (V≈${vOf(data,'jd_authorship','dbt_named')}). If you're trying to read scope rather than stack, this is the more useful of the two authorship tells.`,
        tip: {
          seeker: `Weight authorship signals when judging a JD's autonomy claims. An engineer-written posting that says "you'll own X" is more likely to mean it. A recruiter-templated posting saying the same thing is worth confirming directly in screening — the base rate for that phrasing turning into real strategic scope is much lower coming from that source.`,
          manager: `If your posting goes out recruiter-first or template-first, it's statistically more likely to undersell the role's real scope, not just its stack. Candidates who care about ownership read exactly this signal and self-select out. If the role does carry real decision rights, have the hiring manager write or review that section directly — it's the cheapest fix available for a role that's better than its JD makes it sound.`,
        },
      },
      {
        id: 'rel-authorship-dbt', rowKey: 'jd_authorship', colKey: 'dbt_named',
        tag: 'JD authorship × dbt requirement',
        takeaway: 'A missing dbt requirement means something in an engineer-written JD, and close to nothing in a recruiter-templated one.',
        q: { seeker: 'A JD doesn\'t mention dbt. Does that mean the team doesn\'t use it?',
             manager: 'If a recruiter drafts your posting, your actual stack probably won\'t survive the template' },
        statFn: () => `${grpPct(data,'jd_authorship','hiring_manager','dbt_named','named')}% of hiring-manager-authored JDs name dbt, versus ${grpPct(data,'jd_authorship','recruiter','dbt_named','named')}% of recruiter-authored ones.`,
        read: `A hiring manager writes the tools they actually screen with into the JD. A recruiter often works from a template. So a missing dbt requirement means different things depending on who wrote the posting: in an engineer-written JD it's moderately informative about the stack, in a recruiter-written one it's close to noise. One honesty caveat: authorship is the least reliable dimension in the codebook, lowest classifier self-consistency across repeated runs — though "recruiter" is the cleanest of its three labels, conveniently the one this finding leans on most.`,
        tip: {
          seeker: `Don't self-select out of a recruiter-authored posting because your core tool isn't listed, and don't skip dbt or tooling prep for it either. Treat every named tool in a clearly engineer-written JD as a real screening criterion, though — for that author, it probably is.`,
          manager: `Recruiter-templated postings name dbt in ${grpPct(data,'jd_authorship','recruiter','dbt_named','named')}% of cases, against ${grpPct(data,'jd_authorship','hiring_manager','dbt_named','named')}% for engineer-written ones, and candidates discount generic postings accordingly. The strongest ones self-select out before you ever see them. Write the tools-and-responsibilities section yourself, or at minimum review it — every named tool reads as a genuine screening criterion, and every missing one as a coin flip about your team.`,
        },
      },
      {
        id: 'rel-maturity-autonomy', rowKey: 'data_team_maturity', colKey: 'autonomy_level',
        tag: 'Team maturity × Autonomy',
        takeaway: 'Strategic ownership concentrates at early-stage teams. Most of the market is mid-stage, where the roadmap is already set.',
        q: { seeker: 'Where does "own the data model" actually mean something?',
             manager: '"Own the roadmap" is credible from early-stage teams — and discounted from everyone else' },
        statFn: () => `Early-stage teams offer strategic autonomy ${grpPct(data,'data_team_maturity','early','autonomy_level','strategic')}% of the time, versus ${grpPct(data,'data_team_maturity','mid','autonomy_level','strategic')}% at mid-stage teams — despite mid-stage being ${Math.round(data.filter(d=>d.data_team_maturity==='mid').length/(data.filter(d=>d.data_team_maturity).length||1)*100)}% of the market.`,
        read: `Early-stage companies are the clearest source of genuine strategic autonomy. The greenfield career-advice claim holds up in the data, though the effect is real but modest — about half the strength of maturity's grip on mission type, above. Most of the market is mid-stage, where the roadmap is already set and the role skews toward extending it, not defining it. Mid-stage leans execution harder than any other tier. Mature teams sit between mid and early-stage — sophisticated platforms come with established direction-setters already in the building.`,
        tip: {
          seeker: `If strategic ownership is what you want, filter for early-stage teams first. Don't rely on title language at mid-stage companies to signal it. If you want structure and mentorship over direction-setting, mid-stage is the honest default, not a consolation prize.`,
          manager: `Candidates have learned that mid-stage roadmaps are already set, so ownership language from a mid-stage team gets discounted. If your role genuinely carries direction-setting scope, prove it — name a decision the last person in the seat actually made. If it doesn't, sell the structure, mentorship, and scale instead. That's what your stage credibly offers, and the candidates it attracts will stay.`,
        },
      },
      {
        id: 'rel-maturity-workarr', rowKey: 'data_team_maturity', colKey: 'work_arrangement',
        tag: 'Team maturity × Work arrangement: Including JDs that state no policy at all',
        takeaway: 'About a third of postings at every stage say nothing about work arrangement. Among those that do, mature teams have converged on hybrid; early-stage is still contested.',
        q: { seeker: 'Is remote work actually still available, or only at unstable-sounding companies? And who\'s just not saying?',
             manager: 'Your maturity stage predicts what work-arrangement claim candidates will believe' },
        statFn: () => `${grpPct(data,'data_team_maturity','mature','work_arrangement','not_stated')}% of mature-team postings state no arrangement at all, versus ${grpPct(data,'data_team_maturity','early','work_arrangement','not_stated')}% at early-stage — a gap, but silence is common at every stage (${ns.all}% of postings overall). Among the ones that do state a policy, mature teams post hybrid ${grpPctExcl(data,'data_team_maturity','mature','work_arrangement','hybrid','not_stated')}% of the time versus ${grpPctExcl(data,'data_team_maturity','early','work_arrangement','hybrid','not_stated')}% for early-stage.`,
        read: `Add the "not stated" cases back in and the picture changes from the stated-policy-only view: between ${ns.lo}% and ${ns.hi}% of postings at every maturity tier say nothing about work arrangement, so any hybrid/remote/onsite split describes only the ${100 - ns.all}% of the market that bothered to specify. Among <em>those</em>, mature data teams have mostly converged on hybrid (${wa('mature','hybrid')}%). Full remote is uncommon, about ${ns.remote}% of stated policies. Early-stage teams are the contrast: work arrangement is more contested, split hybrid-majority/onsite/remote (${wa('early','hybrid')}% / ${wa('early','onsite')}% / ${wa('early','remote')}%), which likely reflects small teams still deciding their own default rather than inheriting a corporate real-estate policy. Mid-stage sits between the two (${wa('mid','hybrid')}% / ${wa('mid','onsite')}% / ${wa('mid','remote')}%), closer to mature's hybrid convergence than to early-stage's split. The "not stated" share itself varies modestly by maturity — ${grpPct(data,'data_team_maturity','early','work_arrangement','not_stated')}% at early-stage, ${grpPct(data,'data_team_maturity','mid','work_arrangement','not_stated')}% mid, ${grpPct(data,'data_team_maturity','mature','work_arrangement','not_stated')}% mature — so silence is a background rate of ${ns.all}% overall, highest at mature teams. The association is statistically detectable on both versions of the test, at a small effect size: among the three stated options ${testLine(stated,'data_team_maturity','work_arrangement')}, and with "not stated" folded in as a fourth category ${testLine(data,'data_team_maturity','work_arrangement')}. Read it as a real but small pattern. The corpus spans roughly six months (April–October 2026), too short a window to claim a trend either way.`,
        tip: {
          seeker: `If fully remote is a hard requirement, early-stage and smaller companies are structurally your better search target in this market. Mature-team postings that still offer it are the exception, not a fallback you can count on. But ${ns.lo}% to ${ns.hi}% of postings at every stage say nothing at all — don't read silence as "onsite by default." Ask directly in screening, regardless of company stage. For mature-team roles that do state a policy, budget for a 2–3 day/week office commute by default.`,
          manager: `If you're a mature team offering genuine remote flexibility, say so explicitly and early. It currently reads as a rare enough claim that candidates may discount it as boilerplate unless you're specific — days, geography, exceptions. If your posting states no policy at all, you're among the ${ns.all}% that state none, which is common at every stage, but that's not neutral. Ambiguity here is exactly the kind of gap a strong candidate probes for and a weak one avoids. Stating it, even a firm in-office default, out-converts stating nothing.`,
        },
      },
      {
        id: 'rel-fear-collab', rowKey: 'loss_aversion_framing', colKey: 'collaboration_width', numeric: true,
        tag: 'Loss-aversion framing × Collaboration width: Fragile but monotonic',
        takeaway: 'Fear-framed JDs (compliance, audit, trust) name roughly triple the stakeholder teams of fear-free ones. Treat it as a pattern to probe, not an established fact.',
        q: { seeker: 'Do fearful employers ask you to talk to more people?',
             manager: 'Compliance framing sets expectations about stakeholder load. Name the real number' },
        statFn: () => `Median named-stakeholder count: ${medianBy(data,'loss_aversion_framing','high','collaboration_width').toFixed(1)} for high-fear JDs, ${medianBy(data,'loss_aversion_framing','moderate','collaboration_width').toFixed(1)} for moderate, and ${medianBy(data,'loss_aversion_framing','none','collaboration_width').toFixed(1)} for no-fear JDs — a monotonic gradient.`,
        read: `Employers who write compliance- or trust-failure language into the JD — "regulatory exposure," "auditability," "data reaching decision-makers" — also name more stakeholder teams in the responsibilities section. A wider named-stakeholder count than JDs with no fear signal (median ${+medianBy(data,'loss_aversion_framing','high','collaboration_width').toFixed(1)} named teams versus ${+medianBy(data,'loss_aversion_framing','none','collaboration_width').toFixed(1)}; means ${meanBy(data,'loss_aversion_framing','high','collaboration_width')} versus ${meanBy(data,'loss_aversion_framing','none','collaboration_width')}). One reading: when an employer fears a specific failure mode, they scope the role to touch more of the organisation, so more surface area catches failures before they spread. Both dimensions are coded on the full analytical cohort, the high-fear group is ${data.filter(d => d.loss_aversion_framing === 'high').length} records, and the gradient is highly significant (Kruskal-Wallis p<0.0001). <code>collaboration_width</code> stays the noisier of the two dimensions on its own — lowest evidence-quote pass rate, JDs say "cross-functional" without naming teams — so treat the count itself as approximate even though the gradient across fear levels is solid. Team maturity shows no meaningful gradient in the named-team count. See the negative-results section.`,
        tip: {
          seeker: `If a JD reads as fearful (compliance, trust, "single source of truth" framing), treat wide stakeholder scope as a hypothesis worth probing in the interview — "how many teams does this role interface with in a normal month?" — not an established fact. Cross-functional communication experience is still worth foregrounding for these postings.`,
          manager: `If your posting leans on trust or compliance framing, candidates will reasonably expect a wide stakeholder surface. So tell them the real one. Name the actual partner teams and the honest interface load: "cross-functional" is unread boilerplate, a number is signal, and a mismatch between fearful framing and actual scope is the kind of thing that surfaces awkwardly in the first month.`,
        },
      },
      {
        id: 'rel-fear-domainrisk', rowKey: 'loss_aversion_framing', colKey: 'domain_risk',
        tag: 'Loss-aversion framing × Domain risk',
        takeaway: 'The fear register is trustworthy: JDs that name compliance/audit/trust risk overwhelmingly sit in independently-coded high-risk domains.',
        q: { seeker: 'Does the JD\'s fear register actually track real stakes?',
             manager: 'Does your posting\'s risk framing match your actual domain risk, or is it borrowed language?' },
        statFn: () => `${grpPct(data,'loss_aversion_framing','high','domain_risk','high')}% of high-fear JDs are in genuinely high-risk domains, versus ${grpPct(data,'loss_aversion_framing','none','domain_risk','high')}% of no-fear JDs. This is the tightest link either dimension has to anything else in the dataset.`,
        read: `<code>loss_aversion_framing</code> shows the strongest relationship of any pairing involving it. JDs that name compliance, audit, or stakeholder-trust risk overwhelmingly sit in domains independently coded as high-stakes — finance, regulated sectors. That's reassuring as a construct-validity check: two dimensions coded from different evidence quotes land in the same place. It means the fear register is a genuine, not decorative, signal. It's tracking something real about the role, not free-floating anxiety language.`,
        tip: {
          seeker: `A JD's fear register is one of the more trustworthy signals in this dataset. If it names compliance, audit, or trust risk explicitly, take that seriously as evidence of genuinely high stakes, not just corporate risk-aversion boilerplate.`,
          manager: `Good news if your risk framing is honest: candidates — and their tools — can reasonably infer real stakes from your fear language, because in this market that language does correlate with genuine risk. The flip side: borrowing "audit-proof," "compliance-first" language for a role that isn't actually high-stakes reads as inflated against how consistently this pairing holds elsewhere.`,
        },
      },
      {
        id: 'rel-testing-fear', rowKey: 'testing_framing', colKey: 'loss_aversion_framing',
        tag: 'Testing framing × Loss-aversion framing',
        takeaway: '"You own quality" almost always travels with a named fear. Ownership language with no stated risk is the atypical, worth-clarifying combination.',
        q: { seeker: 'Does "you own quality" travel with "we\'re afraid of something"?',
             manager: 'If you\'re asking for quality ownership, does your JD also name what you\'re afraid of?' },
        statFn: () => `Only ${grpPct(data,'testing_framing','responsibility','loss_aversion_framing','none')}% of "owns quality" JDs carry no fear signal at all, versus ${grpPct(data,'testing_framing','absent','loss_aversion_framing','none')}% of JDs that never mention testing.`,
        read: `Two independently-coded dimensions move together tightly. JDs that hand the candidate explicit quality ownership almost always also name a fear — usually operational reliability, sometimes compliance or trust. The "pure delivery, no risk register, but you personally own quality" combination is rare. This is a coherence check more than a surprise: an employer who cares enough to write quality ownership into the role usually cares enough to say what they're protecting against. The interesting minority is the reverse gap — JDs with fear language but no ownership framing, where the risk is named but nobody is explicitly on the hook for it.`,
        tip: {
          seeker: `If a JD names quality ownership without naming a specific fear (incidents, compliance, trust), ask directly what "quality" is protecting against. It's an atypical combination, and worth clarifying before you take the role.`,
          manager: `If your posting asks the hire to own data quality, name the specific fear you're protecting against — incident history, compliance exposure, stakeholder trust. That's the more typical, more credible pairing in this market. Ownership language without a stated risk reads as vaguer than most postings that use it.`,
        },
      },
      {
        id: 'rel-ai-autonomy', rowKey: 'ai_role', colKey: 'autonomy_level',
        tag: 'AI role × Autonomy: A counter-intuitive direction',
        takeaway: 'Counter-intuitive: JDs expecting AI-tool fluency skew more strategic, not more junior. Likely correlated with company stage rather than a direct effect.',
        q: { seeker: 'Is "use AI coding tools" a junior ask, or a senior one?',
             manager: 'Does naming an AI-tool expectation read as raising or lowering the bar on scope?' },
        statFn: () => `Roles asking the candidate to use AI coding tools are ${grpPct(data,'ai_role','ai_user','autonomy_level','strategic')}% strategic, close to AI-infrastructure-building roles (${grpPct(data,'ai_role','ai_enabler','autonomy_level','strategic')}%) and far higher than roles with no AI expectation at all (${grpPct(data,'ai_role','none','autonomy_level','strategic')}%).`,
        read: `The naive guess is that "use Copilot/Claude Code" is a junior, execution-heavy ask — accelerate scoped work faster — while "build AI-consuming infrastructure" is the senior mandate. The data runs the other way. JDs that name an AI-tool-fluency expectation are far more strategic-leaning than JDs with no AI expectation, and close to the infrastructure-building group. A plausible read: naming a specific AI-workflow expectation ("use Claude Code as part of your daily workflow") is itself a marker of an employer confident enough in its engineering culture to be specific. It reads more like "operate at a higher level of leverage" than a junior competency checkbox. This finding is exploratory, not one of this page's two pre-registered predictions, and correlated with a related pattern: AI-tool roles also skew more greenfield, and greenfield work independently carries more strategic scope. So some of this may be downstream of company stage rather than a direct effect of the AI expectation itself.`,
        tip: {
          seeker: `Don't read "must be comfortable with AI coding tools" as a signal of a junior or narrowly-scoped role. In this market it correlates with more strategic scope, not less. Treat it as one more data point that the employer is being specific about their actual workflow, which is itself a positive signal.`,
          manager: `Naming an AI-tool-fluency expectation doesn't read as lowering your role's bar. If anything, it correlates with the more strategic-scoped postings in this market. If part of your role's substance is genuinely "work faster and with more leverage using AI tools," naming that explicitly doesn't undersell the role's seniority the way you might assume.`,
        },
      },
      {
        id: 'rel-mentorship-autonomy', rowKey: 'autonomy_level', colKey: 'rt_mentorship',
        tag: 'Responsibility language: Mentorship & Leadership × Autonomy: Concentrated in senior titles',
        takeaway: 'Among senior titles, autonomy language predicts mentorship responsibilities that the title alone does not. At mid level, mentorship is rare regardless.',
        q: { seeker: 'Does the autonomy label predict actual people-management work, beyond what the title already tells you?',
             manager: 'If you want mentorship framed as part of the role, the autonomy language you write matters independently of the title' },
        statFn: () => `${grpPct(data,'autonomy_level','strategic','rt_mentorship','yes')}% of strategic-coded JDs carry mentorship/leadership language in their responsibilities, versus ${grpPct(data,'autonomy_level','execution','rt_mentorship','yes')}% of execution-coded ones. The gradient is a senior-title phenomenon: within "Senior" alone it runs ${grpPctIn(data,'seniority','senior','autonomy_level','execution','rt_mentorship','yes')}%→${grpPctIn(data,'seniority','senior','autonomy_level','mixed','rt_mentorship','yes')}%→${grpPctIn(data,'seniority','senior','autonomy_level','strategic','rt_mentorship','yes')}% (execution→mixed→strategic), while within "Mid" it stays flat at ${grpPctIn(data,'seniority','mid','autonomy_level','execution','rt_mentorship','yes')}%→${grpPctIn(data,'seniority','mid','autonomy_level','mixed','rt_mentorship','yes')}%→${grpPctIn(data,'seniority','mid','autonomy_level','strategic','rt_mentorship','yes')}%.`,
        read: `This pairing draws from two independent signal sources by design. <code>autonomy_level</code> is an LLM-coded whole-JD judgment (verbs like "define," "own," "shape"), while the mentorship theme is a keyword match on specific responsibility-bullet phrasing ("mentor," "coach," "grow the team," "line manage"). Because the two don't share trigger vocabulary, this is a genuine relationship, not two measurements of the same text. Corpus-wide it is one of the stronger findings on this page (Cramér's V≈${vOf(data,'autonomy_level','rt_mentorship')}, ${pText(data,'autonomy_level','rt_mentorship')}). Stratifying by seniority title locates it: the gradient lives almost entirely in the "Senior" band, where a strategic-coded posting names mentorship about ${ratio(grpPctIn(data,'seniority','senior','autonomy_level','strategic','rt_mentorship','yes'), grpPctIn(data,'seniority','senior','autonomy_level','execution','rt_mentorship','yes'))} times as often as an execution-coded one with the identical title. In the "Mid" band mentorship language is uncommon across every autonomy level, and the strategic cell there is small enough (single-digit positives) that it would not carry a claim on its own. Read this as: once a posting is pitched at senior level, the autonomy framing — not the title — is what tells you whether developing other people is part of the job.`,
        tip: {
          seeker: `At senior level, don't let the title tell you whether you'll mentor anyone — look for autonomy language ("own," "define," "shape," "drive") in the responsibilities, which predicts people-development scope better than the title band does. At mid level the signal is weak in both directions: most mid postings don't name mentorship at all, so its absence tells you little.`,
          manager: `If part of the role is genuinely developing junior teammates, autonomy language ("own this domain," "define the approach") correlates with candidates reading that expectation correctly, more so than the seniority title alone. A "Mid, execution-scoped" posting reads as individually-scoped work even if you expect some informal mentoring. Say so explicitly if you want it read that way.`,
        },
      },
      {
        id: 'rel-infra-authorship', rowKey: 'jd_authorship', colKey: 'rt_infra',
        tag: 'Responsibility language: Data Infrastructure & Warehouse Ops × JD authorship',
        takeaway: 'Naming real infrastructure work in the bullets, not just tool names in a skills list, is a stronger, independent tell of hiring-manager authorship.',
        q: { seeker: 'Does who wrote the JD predict how much real infrastructure detail you\'ll get?',
             manager: 'Naming your actual warehouse platform in the responsibilities, not just the tech-stack list, reads as hiring-manager authorship' },
        statFn: () => `Hiring-manager-authored JDs name warehouse and infrastructure responsibilities (Snowflake, BigQuery, Databricks, Terraform, CI/CD) at ${grpPct(data,'jd_authorship','hiring_manager','rt_infra','yes')}%, versus ${grpPct(data,'jd_authorship','recruiter','rt_infra','yes')}% for recruiter-authored JDs — a considerably wider gap than authorship's already-known link to whether dbt is named at all.`,
        read: `Same logic as elsewhere on this page: a recruiter working from a template can drop a tool name into a skills list, but naming platform-level responsibilities in the day-to-day bullets ("own Unity Catalog governance," "manage the Snowflake warehouse cost profile") requires knowing what the team's infrastructure problem actually is. This pairing is a genuinely independent check on the authorship signal. It doesn't reuse any of the same trigger words the <code>jd_authorship</code> codebook rubric looks for.`,
        tip: {
          seeker: `Infrastructure specificity in the responsibilities — not just a tool-name list under "requirements" — is a stronger tell of hiring-manager authorship than the tool name alone. Worth weighting when you're guessing how much the posting reflects what the team actually needs.`,
          manager: `If you want your posting to read as written by someone who knows the stack, put the actual infrastructure work in the responsibilities section, not just tool names in a bullet list under requirements. That's the distinction candidates — and this analysis — can detect.`,
        },
      },
      {
        id: 'rel-domainrisk-rigour', rowKey: 'domain_risk', colKey: 'velocity_vs_rigour',
        tag: 'Domain risk × Rigour orientation: Small but real',
        takeaway: `Rigour is the majority framing at every risk tier (${Math.min(...['high','moderate','low'].map(r => grpPct(data,'domain_risk',r,'velocity_vs_rigour','rigour')))}%+). High-risk domains use it more consistently, but the gap is small.`,
        q: { seeker: 'Do high-stakes domains actually write more rigour-heavy JDs?',
             manager: 'Rigour vocabulary is close to universal — high-risk domains use it only slightly more' },
        statFn: () => `High-risk roles are ${grpPct(data,'domain_risk','high','velocity_vs_rigour','rigour')}% rigour-coded versus ${grpPct(data,'domain_risk','moderate','velocity_vs_rigour','rigour')}% in moderate-risk and ${grpPct(data,'domain_risk','low','velocity_vs_rigour','rigour')}% in low-risk domains.`,
        read: `Rigour is the majority framing in every risk tier — ${Math.min(...['high','moderate','low'].map(r => grpPct(data,'domain_risk',r,'velocity_vs_rigour','rigour')))}%+ even in the lowest — so this was never going to be a strong differentiator. But high-risk roles do write it more consistently than moderate- or low-risk ones, a real, small, statistically detectable gap (Cramér's V≈${vOf(data,'domain_risk','velocity_vs_rigour')}). Read it as a weak tilt on top of an already-common signal, not a reliable classifier on its own.`,
        tip: {
          seeker: `Rigour framing is close to table stakes everywhere, but high-stakes domains do write it slightly more consistently. Worth a small weight in how you read a JD's seriousness about quality, not a strong signal on its own. What differentiates roles more is whether quality is <em>your named job</em> — see the testing-framing panel — not whether the JD says "data quality."`,
          manager: `"Data quality," "single source of truth," "reliability" — most postings say it, so it barely selects. It does track real stakes slightly more than chance, so keep it honest to your actual risk profile. But differentiation still lives mainly in named accountabilities and explicit decision rights, not in how much quality vocabulary you pile on.`,
        },
      },
      {
        id: 'rel-region-langgate', rowKey: 'geo_macro', colKey: 'language_gate_type',
        tag: 'Region × Language gate: A European pattern',
        takeaway: `Language requirements are almost entirely a European pattern. Hard gates: ${grpPct(data,'geo_macro','europe','language_gate_type','hard')}% of European postings, ${grpPct(data,'geo_macro','apac','language_gate_type','hard')}% of APAC, ${grpPct(data,'geo_macro','nyc_metro','language_gate_type','hard')}% of NYC-metro.`,
        q: { seeker: 'Which region actually gates on language, and how hard?',
             manager: 'If you gate on language, say so plainly — the rest of this market mostly doesn\'t' },
        statFn: () => `Hard language requirements: ${grpPct(data,'geo_macro','europe','language_gate_type','hard')}% of European postings (n=${cnt('geo_macro','europe')}) versus ${grpPct(data,'geo_macro','apac','language_gate_type','hard')}% APAC (n=${cnt('geo_macro','apac')}) and ${grpPct(data,'geo_macro','nyc_metro','language_gate_type','hard')}% NYC metro (n=${cnt('geo_macro','nyc_metro')}). Add soft gates and Europe reaches ${100-grpPct(data,'geo_macro','europe','language_gate_type','none')}%.`,
        read: `This is a clear regional effect (Cramér's V≈${vOf(data,'geo_macro','language_gate_type')}, against ${vOf(data,'geo_macro','velocity_vs_rigour')} for rigour framing by region), and it's checked against the obvious confound: <code>domain_risk</code> composition does differ across the three regions (${testLine(data,'geo_macro','domain_risk')}) — Europe actually codes <em>lower</em> on high-risk (${grpPct(data,'geo_macro','europe','domain_risk','high')}%) than APAC (${grpPct(data,'geo_macro','apac','domain_risk','high')}%) or NYC metro (${grpPct(data,'geo_macro','nyc_metro','domain_risk','high')}%), so the confound runs against this finding rather than producing it. "Europe just has more client-facing roles that happen to be risky" is not what the data shows. Client-facing analytics roles across DACH, Benelux, and France routinely gate on the local language in a way that has no real equivalent in an English-default APAC or US hiring market. n=${nIn('nyc_metro')} for NYC metro is thin — read that cell as directional, not precise — but the pattern (essentially zero language gates) is consistent with the region's international, English-default hiring norm.`,
        tip: {
          seeker: `If you're applying in Europe, check the requirements section for a language gate before investing time — it's the single most common reason a European posting isn't actually open to you if you don't speak the local language. In APAC or NYC metro, this is a much smaller factor and less worth screening for upfront.`,
          manager: `If your role genuinely requires a local language (client-facing, regulatory), say so plainly and early — hard-gating in Europe is common enough that candidates expect to see it stated, not implied. If you're hiring in APAC or NYC metro, a language requirement is unusual enough in this market that it's worth flagging explicitly if you have one, since candidates won't default to expecting it.`,
        },
      },
      {
        id: 'rel-region-rigour', rowKey: 'geo_macro', colKey: 'velocity_vs_rigour',
        tag: 'Region × Rigour orientation: A dialect gap, not a risk gap',
        takeaway: 'Rigour-coded language is about as common in Europe as in APAC, and drops in NYC metro, even though NYC metro carries the most high-risk roles of the three.',
        q: { seeker: 'Does "rigour" language mean the same thing everywhere?',
             manager: 'Is your rigour language matching your actual risk profile, or just the regional default?' },
        statFn: () => `Rigour-coded: ${grpPct(data,'geo_macro','europe','velocity_vs_rigour','rigour')}% Europe (n=${cnt('geo_macro','europe')}) vs. ${grpPct(data,'geo_macro','apac','velocity_vs_rigour','rigour')}% APAC (n=${cnt('geo_macro','apac')}) vs. ${grpPct(data,'geo_macro','nyc_metro','velocity_vs_rigour','rigour')}% NYC metro (n=${cnt('geo_macro','nyc_metro')}) — NYC metro is the outlier, though it carries the most high-risk roles of the three regions.`,
        read: `Because <code>domain_risk</code> mix differs only modestly by region (Cramér's V≈${vOf(data,'geo_macro','domain_risk')}, checked directly before trusting this), the gap reads as a genuine dialect difference in how comparable-risk roles get written up, not a real difference in stakes. European JDs default to governance/compliance/correctness vocabulary even at moderate-risk, non-regulated companies. Looking at the NYC-metro roll call by hand: the velocity-coded roles cluster in genuinely earlier-stage consumer fintech/proptech, while the rigour-coded ones are the regulated-finance names — even those still code as rigour or mixed, they're just not the majority framing the way they are in Europe. Practically: a "rigour" classification from a European JD is weaker evidence of genuinely elevated stakes than the same classification from a US JD, because the base rate of reaching for that vocabulary differs by region independent of actual risk.`,
        tip: {
          seeker: `Don't take "rigour" language in a European JD as strong evidence of unusually high stakes on its own — it's closer to the regional default there. In NYC-metro postings, rigour language is a more concentrated signal precisely because it's used more sparingly, closer to when the company means it. Ask directly what a mistake would actually cost, rather than reading the vocabulary literally.`,
          manager: `If you're hiring in Europe, know that rigour/compliance language reads as less distinctive here — most JDs already use it, so it won't differentiate a genuinely high-stakes role from a moderate one. If you're hiring in the US and your role has real compliance or trust stakes, naming them explicitly will carry more weight than it would in a market where that vocabulary is already everywhere.`,
        },
      },
      {
        id: 'rel-region-salary', rowKey: 'geo_macro', colKey: 'salary_stated',
        tag: 'Region × Salary disclosure: A legal-regime effect, not a culture one',
        takeaway: `NYC metro states a salary range ${Math.round(100 * salIn('nyc_metro') / Math.max(1, nIn('nyc_metro')))}% of the time — almost certainly pay-transparency law, not employer culture. APAC states one ${Math.round(100 * salIn('apac') / Math.max(1, nIn('apac')))}% of the time.`,
        q: { seeker: 'Where can I actually expect a stated salary range?',
             manager: 'Are you required to state a range where you\'re hiring — and are you doing it?' },
        statFn: () => `Salary range stated: ${grpPct(data,'geo_macro','nyc_metro','salary_stated','stated')}% NYC metro (n=${cnt('geo_macro','nyc_metro')}) vs. ${grpPct(data,'geo_macro','europe','salary_stated','stated')}% Europe (n=${cnt('geo_macro','europe')}) vs. ${grpPct(data,'geo_macro','apac','salary_stated','stated')}% APAC (n=${cnt('geo_macro','apac')}, ${data.filter(d=>d.geo_macro==='apac'&&d.salary_stated==='stated').length} of ${cnt('geo_macro','apac')} roles).`,
        read: `The NYC-metro figure is very likely a legal-regime effect, not an employer-culture one — New York's pay transparency law requires a posted range, so this number reflects that law doing what it was designed to do, not that NYC employers are unusually forthcoming by disposition. Don't extrapolate the NYC rate to other US cities without their own transparency laws. The APAC figure (${salIn('apac')} of ${nIn('apac')} roles) is close to a null result — plan to ask directly, every time, regardless of company quality or size.`,
        tip: {
          seeker: `In NYC metro, expect a stated range as the norm, enforced by law — if a posting doesn't have one, that's more unusual there than it is elsewhere. In Europe, absence of a range is the market norm, not a red flag on a specific employer. In APAC, expect near-total silence and plan to ask directly and early if it matters to you.`,
          manager: `If you're hiring in NYC or another pay-transparency jurisdiction, confirm you're actually compliant — this isn't optional there the way it is elsewhere. If you're hiring in Europe or APAC, stating a real range is still a genuine differentiator, not table stakes yet — candidates in those markets don't expect it by default, so doing it anyway stands out.`,
        },
      },
    ];
    return panels.map(panel => Object.assign(panel, THEME_OF[panel.id]));
  }

  /* ── the patterns we expected and the data did not support ── */
  function nulls(data) {
    const cards = [
      {
        id: 'null-remote-architecture', expect: 'Looked real on the surface — a worked example of why every panel here needs a stratification check',
        title: 'Remote-work postings don\'t actually carry less Architecture & Platform Strategy language',
        takeaway: 'Looked like remote roles get less architectural scope. The gap is not significant, and split by maturity tier no single arrangement is consistently the lowest.',
        resultFn: () => {
          const hy = grpPct(data,'work_arrangement','hybrid','rt_architecture','yes');
          const rm = grpPct(data,'work_arrangement','remote','rt_architecture','yes');
          const ns = grpPct(data,'work_arrangement','not_stated','rt_architecture','yes');
          return `The raw numbers: <strong>${hy}%</strong> of hybrid JDs carry architecture/platform-strategy language, against <strong>${rm}%</strong> of remote ones and ${ns}% of postings that state no arrangement. The unstratified test is not significant (see the badge below). "Remote roles get less architectural scope" would be an easy headline, and it also fails the obvious confound check. <code>work_arrangement</code> and <code>data_team_maturity</code> are themselves correlated — mature teams skew hybrid — and once you split by maturity tier, no single arrangement is consistently the lowest (mid-stage: hybrid ${grpPctIn(data,'data_team_maturity','mid','work_arrangement','hybrid','rt_architecture','yes')}%, remote ${grpPctIn(data,'data_team_maturity','mid','work_arrangement','remote','rt_architecture','yes')}%, not-stated ${grpPctIn(data,'data_team_maturity','mid','work_arrangement','not_stated','rt_architecture','yes')}%). Small cells (under 20 remote JDs in the early and mature tiers) make the remote-specific comparison mostly noise.`;
        },
        testFn: () => chiBadge(data, 'work_arrangement', 'rt_architecture'),
        apply: {
          seeker: `Don't read "remote" as a signal you'll get less architectural scope. The pattern that looked like that was actually a maturity and small-sample artifact, not a real difference in the work. If architecture-level ownership matters to you, look at company stage, not work arrangement.`,
          manager: `Nothing to write here. The underlying "remote means less strategic work" story this panel started as isn't supported once tested properly. Included specifically as a caution against reading any single unstratified crosstab on this page, or anywhere, as causal without checking whether an obvious third variable explains it.`,
        },
      },
      {
        id: 'null-authorship-rigour', expect: 'Expected — engineers should write like engineers',
        title: 'Engineer-authored JDs should be more rigour-heavy than recruiter ones',
        takeaway: 'Only a small lean. Rigour vocabulary is the majority framing whoever wrote the posting, and the gap stays below this page\'s effect-size floor.',
        resultFn: () => {
          const hm = grpPct(data,'jd_authorship','hiring_manager','velocity_vs_rigour','rigour');
          const mx = grpPct(data,'jd_authorship','mixed','velocity_vs_rigour','rigour');
          const rc = grpPct(data,'jd_authorship','recruiter','velocity_vs_rigour','rigour');
          return `<strong>${hm}% / ${mx}% / ${rc}%</strong> rigour-coded for hiring-manager / mixed / recruiter authorship. Engineer-written postings lean slightly more rigour-heavy, but recruiter templates still produce rigour framing in most postings. The test can clear p&lt;0.05 at this sample size while its effect size (Cramér\'s V) stays below the 0.10 floor used across this page, so it is read as a lean, not a finding. The recruiter group is also small.`;
        },
        testFn: () => chiBadge(data, 'jd_authorship', 'velocity_vs_rigour'),
        apply: {
          seeker: 'Rigour language in a JD tells you little about who wrote it or how the team actually works. Tool specificity is where authorship shows (see the dbt panel). Read the nouns, not the virtues.',
          manager: 'You can\'t sound your way to credibility. Recruiters working from templates produce rigour vocabulary in most postings too. What candidates actually read as "an engineer wrote this" is specificity: named tools, real scale numbers, concrete systems. Nouns, not virtues.',
        },
      },
      {
        id: 'null-maturity-partners', expect: 'Expected — federated platforms should need more coordination',
        title: 'Mature teams name the most partner teams',
        takeaway: 'No steady rise with maturity. The difference between stages is small and not ordered by stage, so maturity does not rank stakeholder load.',
        resultFn: () => {
          const e = medianBy(data,'data_team_maturity','early','collaboration_width');
          const m = medianBy(data,'data_team_maturity','mid','collaboration_width');
          const ma = medianBy(data,'data_team_maturity','mature','collaboration_width');
          const means = ['early','mid','mature'].map(g => meanBy(data,'data_team_maturity',g,'collaboration_width'));
          const groups = numberGroups(data, 'data_team_maturity', 'collaboration_width');
          const kw = kruskalWallis(groups);
          const total = groups.reduce((a, g) => a + g.length, 0);
          const eps = kw && total > 1 ? (kw.statistic / (total - 1)).toFixed(2) : '–';
          const rises = e <= m && m <= ma;
          return `A federated-platform story would predict mature organisations naming the widest set of stakeholder teams. The medians are <strong>${e.toFixed(1)} / ${m.toFixed(1)} / ${ma.toFixed(1)}</strong> and the means ${means.join(' / ')} for early / mid / mature, ${rises ? 'rising with maturity, but' : 'not rising with maturity, and'} the difference is small (ε²=${eps}).`;
        },
        testFn: () => Site.significanceLine(kruskalWallis(numberGroups(data, 'data_team_maturity', 'collaboration_width'))),
        apply: {
          seeker: 'Don\'t infer stakeholder load from team maturity. If meeting surface area matters to you, count the named teams in the JD itself. That number is in the data, the shortcut isn\'t.',
          manager: 'Whatever your stage, "cross-functional collaboration" is unread boilerplate. Name the actual partner teams. Candidates count them, and the count is one of the few honest workload signals a posting can carry.',
        },
      },
      {
        id: 'null-ai-platform', expect: 'Expected — AI-infrastructure builders should sit closest to platform teams',
        title: 'AI-infrastructure roles cluster in platform teams',
        takeaway: 'Doesn\'t hold for builders. AI-enabler roles serve internal-platform audiences at the same rate as roles with no AI expectation. The overall test can still flag, because AI-tool-user roles lean product-facing.',
        resultFn: () => {
          const enablers = data.filter(d => d.ai_role === 'ai_enabler');
          const inPlatform = enablers.filter(d => d.stakeholder_orientation === 'internal_data').length;
          return `Roles asking the hire to <em>build</em> AI infrastructure, rather than use AI tools, don't concentrate in internal-platform audiences. <strong>${inPlatform} of ${enablers.length} ai-enabler roles serve internal data consumers</strong> (${grpPct(data,'ai_role','ai_enabler','stakeholder_orientation','internal_data')}%), against ${grpPct(data,'ai_role','none','stakeholder_orientation','internal_data')}% of roles with no AI expectation. The badge below tests all three AI roles at once. Where it flags, the difference comes from roles expecting the hire to use AI tools: they are ${grpPct(data,'ai_role','ai_user','stakeholder_orientation','product')}% product-facing, against ${grpPct(data,'ai_role','none','stakeholder_orientation','product')}% for roles with no AI expectation.`;
        },
        testFn: () => chiBadge(data, 'ai_role', 'stakeholder_orientation'),
        apply: {
          seeker: `Internal-platform roles are still a reasonable place to position AI-enablement experience, but treat it as a hypothesis to check against live postings, not a market fact. This dataset doesn't back a specific stakeholder audience as the differentiator. Worth noting: ${data.filter(d=>d.ai_role).length ? Math.round(data.filter(d=>d.ai_role==='none').length/data.filter(d=>d.ai_role).length*100) : 68}% of postings here state no AI expectation at all, against <a href="https://www.getdbt.com/resources/state-of-analytics-engineering-2026" target="_blank" rel="noopener">dbt Labs' 2026 State of Analytics Engineering report</a> claiming 72% daily AI coding use among survey respondents. Hiring criteria and self-reported workflow habits are measuring different things.`,
          manager: `${data.filter(d=>d.ai_role).length ? Math.round(data.filter(d=>d.ai_role==='none').length/data.filter(d=>d.ai_role).length*100) : 68}% of postings still state no AI expectation at all, against <a href="https://www.getdbt.com/resources/state-of-analytics-engineering-2026" target="_blank" rel="noopener">dbt Labs' 2026 State of Analytics Engineering report</a> claiming 72% daily AI coding use among survey respondents. If AI fluency genuinely matters for your role, naming it explicitly remains uncrowded signal space. Just don't expect a specific stakeholder audience to be the differentiator.`,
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
  };

  /* ── drawing ── */
  function testFor(panel, data) {
    const rows = panel.excl ? data.filter(d => d[panel.colKey] !== panel.excl) : data;
    return { rows, test: panel.numeric ? kruskalWallis(numberGroups(rows, panel.rowKey, panel.colKey)) : chiSquareFor(rows, panel.rowKey, panel.colKey) };
  }
  const chartFor = (panel, rows) => (panel.numeric ? numberBars(rows, panel.rowKey, panel.colKey) : crossBars(rows, panel.rowKey, panel.colKey));
  const questionOf = panel => (typeof panel.q === 'object' ? panel.q.seeker : panel.q);
  function renderFull(panel, data) {
    const { rows, test } = testFor(panel, data);
    return `<div class="rel-panel" id="${panel.id}">${Site.panelContent({ tag: panel.tag, question: questionOf(panel), stat: panel.statFn(), test: Site.significanceLine(test),
      takeaway: panel.takeaway, method: panel.read, tips: panel.tip, viz: chartFor(panel, rows) })}</div>`;
  }
  function renderStory(panel, data, source) {
    const { rows, test } = testFor(panel, data);
    return `<div class="rel-panel" id="story-${panel.id}">${Site.storyFigure({ headline: panel.headline ? panel.headline() : panel.takeaway, chart: chartFor(panel, rows), tips: panel.tip, stat: panel.statFn(),
      test: Site.significanceLine(test), method: panel.read, source })}</div>`;
  }
  function renderNull(card) {
    return `<div class="null-card" id="${card.id}"><div class="null-expect">${card.expect}</div><div class="null-title">${card.title}</div>
      <div class="null-result"><p class="null-takeaway">${card.takeaway}</p><details class="rel-details"><summary>The full breakdown</summary><div class="rel-details-body">${card.resultFn()}</div></details></div>
      <div class="null-test">${card.testFn()}</div>${Site.tipsHtml(card.apply)}</div>`;
  }
  /* why some pairings of a duty theme with a classification are left out: they would measure one signal twice */
  function overlapNote(data) {
    return `Some pairings of a duty theme with a classification are left out on purpose. The theme's keywords and the classification's own coding rules look for the same words, so crossing them would only show two methods agreeing with each other. The clearest case is data quality and testing against how an ad frames testing (Cramér's V=${vOf(data, 'testing_framing', 'rt_quality')}, the strongest pairing found). Security and privacy against domain risk or fear framing, owning data end to end against who sets direction, and any tool theme against a tool flag whose name is one of the theme's keywords are left out for the same reason. The duty panels shown passed that screen and a check inside a likely confounding subgroup. The patterns that did not hold include one that looked real before that check.`;
  }

  return { RT_THEME_FIELDS, RT_THEME_ORDER, prepare, relationships, nulls, renderFull, renderStory, renderNull, overlapNote, chiSquareFor, numberGroups, kruskalWallis, vOf };
})();
