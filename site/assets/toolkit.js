/* The toolkit page: checklists for reading an ad, and questions for writing one. The six basics are worked out live for the region picked. */
let ALL_DATA = [];
let DATA = [];
let region = 'all';

// ── Figures quoted in the copy, computed from the data so the text cannot drift from it ──
let FACTS = {};
function computeFacts() {
  const inRegion = r => ALL_DATA.filter(d => (d.geo_region || 'other') === r);
  const gated = d => d.language_gate_type === 'hard' || d.language_gate_type === 'soft';
  const isDbt = d => Site.isTrue(d.has_dbt);
  const collab = rows => Site.median(rows.map(d => parseFloat(d.collaboration_width)));
  const apac = inRegion('apac');
  FACTS = {
    n: ALL_DATA.length.toLocaleString('en-GB'),
    gateEurope: Site.percentWhere(ALL_DATA.filter(d => Site.EUROPE_REGIONS.has(d.geo_region)), gated),
    gateApac: Site.percentWhere(apac, gated),
    gateNyc: Site.percentWhere(inRegion('nyc_metro'), gated),
    apacOnsite: apac.filter(d => d.work_arrangement === 'onsite').length,
    apacRemote: apac.filter(d => d.work_arrangement === 'remote').length,
    collabHigh: collab(ALL_DATA.filter(d => d.loss_aversion_framing === 'high')).toFixed(1),
    collabOther: collab(ALL_DATA.filter(d => d.loss_aversion_framing !== 'high')).toFixed(1),
    dbtPct: Site.percentWhere(ALL_DATA, isDbt),
    dbtRecruiter: Site.percentWhere(ALL_DATA.filter(d => d.jd_authorship === 'recruiter'), isDbt),
    dbtEngineer: Site.percentWhere(ALL_DATA.filter(d => d.jd_authorship === 'hiring_manager'), isDbt),
    noAiPct: Site.percentWhere(ALL_DATA, d => d.ai_role === 'none'),
    rigourHigh: Site.percentWhere(ALL_DATA.filter(d => d.domain_risk === 'high'), d => d.velocity_vs_rigour === 'rigour'),
    rigourModerate: Site.percentWhere(ALL_DATA.filter(d => d.domain_risk === 'moderate'), d => d.velocity_vs_rigour === 'rigour'),
    rigourLow: Site.percentWhere(ALL_DATA.filter(d => d.domain_risk === 'low'), d => d.velocity_vs_rigour === 'rigour'),
    strategicSenior: Site.percentWhere(ALL_DATA.filter(d => d.seniority === 'senior'), d => d.autonomy_level === 'strategic'),
    strategicMid: Site.percentWhere(ALL_DATA.filter(d => d.seniority === 'mid'), d => d.autonomy_level === 'strategic'),
    earlyGreen: Site.percentWhere(ALL_DATA.filter(d => d.data_team_maturity === 'early'), d => d.greenfield_vs_fix === 'greenfield'),
    matureGreen: Site.percentWhere(ALL_DATA.filter(d => d.data_team_maturity === 'mature'), d => d.greenfield_vs_fix === 'greenfield'),
    matureFix: Site.percentWhere(ALL_DATA.filter(d => d.data_team_maturity === 'mature'), d => d.greenfield_vs_fix === 'fix_scale'),
    matureMixed: Site.percentWhere(ALL_DATA.filter(d => d.data_team_maturity === 'mature'), d => d.greenfield_vs_fix === 'mixed'),
    financeHighRisk: Site.percentWhere(ALL_DATA.filter(d => d.stakeholder_orientation === 'finance'), d => d.domain_risk === 'high'),
    productHighRisk: Site.percentWhere(ALL_DATA.filter(d => d.stakeholder_orientation === 'product'), d => d.domain_risk === 'high'),
    mixedDirection: Site.percentWhere(ALL_DATA.filter(d => d.autonomy_level), d => d.autonomy_level === 'mixed'),
    ownsQuality: Site.percentWhere(ALL_DATA.filter(d => d.testing_framing), d => d.testing_framing === 'responsibility'),
  };
}
// static copy marks a computed figure as {{name}}
function fill(text) { return text.replace(/\{\{(\w+)\}\}/g, (_, k) => (k in FACTS ? FACTS[k] : '')); }

// ── Hygiene factors: real stats from the dataset ──
const pct = test => Site.percentWhere(DATA, test);

function buildHygiene() {
  const smallN = document.getElementById('hygieneSmallN');
  if (DATA.length < 20) {
    smallN.style.display = 'block';
    smallN.textContent = `Only ${DATA.length} ads in this region, so one ad can swing the percentages below a lot. Treat them as examples, not a pattern.`;
  } else {
    smallN.style.display = 'none';
  }
  const salaryPct = pct(d => d.salary_min && d.salary_max);
  const workStatedPct = pct(d => d.work_arrangement && d.work_arrangement !== 'not_stated');
  const hardLangPct = pct(d => d.language_gate_type === 'hard');
  const earlyPct = pct(d => d.data_team_maturity === 'early');
  const highFearPct = pct(d => d.loss_aversion_framing === 'high');
  const n = DATA.length || 1;
  const medCollab = Site.median(DATA.map(d => parseFloat(d.collaboration_width)));

  const maxCollab = 6;
  const collabBarPct = Math.min(100, Math.round(medCollab / maxCollab * 100));

  const salaryNote = region === 'nyc_metro'
    ? `${salaryPct}% state a range here — high because NYC and NY State pay-transparency law requires it, not because employers are unusually forthcoming. Don't expect the same rate elsewhere.`
    : region === 'apac'
    ? `Just ${salaryPct}% state a range in APAC. Almost none do, so silence says nothing about one employer. Expect to ask directly.`
    : `Only ${salaryPct}% of postings state a range at all. That's the market norm, not a red flag specific to that employer — but ask early if it matters to you.`;
  const workNote = region === 'apac'
    ? `${workStatedPct}% state a policy — the lowest of any named region. Where APAC postings do state one, ${FACTS.apacOnsite} say onsite and ${FACTS.apacRemote} say remote. Ask directly.`
    : `${workStatedPct}% state a policy. The rest say nothing. Don't read silence as "onsite by default" — ask directly, regardless of company stage.`;
  const langNote = region === 'nyc_metro' || region === 'apac'
    ? `${hardLangPct}% require a specific language here. Language requirements in this data are mostly European: ${FACTS.gateEurope}% of European ads require or prefer one, against ${FACTS.gateApac}% in APAC and ${FACTS.gateNyc}% in NYC metro.`
    : `${hardLangPct}% require fluency in a specific language, not just "a plus." It is a yes-or-no dealbreaker, and one of the clearest regional patterns in this data: far more common in Europe than in APAC or NYC metro. Check before you spend time on an application.`;

  const cards = [
    { label: 'Salary stated', stat: salaryPct + '%', bar: salaryPct, note: salaryNote },
    { label: 'Work arrangement clarity', stat: workStatedPct + '%', bar: workStatedPct, note: workNote },
    { label: 'Hard language requirement', stat: hardLangPct + '%', bar: hardLangPct, warn: true, note: langNote },
    { label: 'Early-stage share', stat: earlyPct + '%', bar: earlyPct, note: `${earlyPct}% of roles are in early-stage teams. They give you the most freedom to decide, and the least stability. Know which trade-off you're making.` },
    { label: 'Risk and compliance language', stat: highFearPct + '%', bar: highFearPct, warn: true, note: `${highFearPct}% of ads stress compliance, trust or audit risk. The typical one names ${FACTS.collabHigh} teams you'd work with, against ${FACTS.collabOther} for the rest. So expect more people to deal with, not just more paperwork.` },
    { label: 'Partner teams named, typical ad', stat: medCollab.toFixed(1), bar: collabBarPct, note: `Half of ads name ${medCollab.toFixed(1)} or fewer partner teams in the duties. If a wide meeting load is a dealbreaker, "cross-functional collaboration" with zero named teams deserves a direct question.` },
  ];
  document.getElementById('hygieneGrid').innerHTML = cards.map(c => `
    <div class="hygiene-card">
      <div class="hygiene-stat">${c.stat}</div>
      <div class="hygiene-label">${c.label}</div>
      <div class="stat-bar-track"><div class="stat-bar-fill${c.warn ? ' warn' : ''}" style="width:${c.bar}%"></div></div>
      <div class="hygiene-note" style="margin-top:0.6rem">${c.note}</div>
    </div>`).join('');
}

function buildManagerHygiene() {
  const salaryPct = pct(d => d.salary_min && d.salary_max);
  const workStatedPct = pct(d => d.work_arrangement && d.work_arrangement !== 'not_stated');
  const hardLangPct = pct(d => d.language_gate_type === 'hard');
  const salaryNote = region === 'nyc_metro'
    ? `${salaryPct}% of postings here state a range — high, because NYC and NY State pay-transparency law requires it. If you're hiring in this market, confirm you're actually compliant, not just competitive.`
    : region === 'apac'
    ? `Just ${salaryPct}% of postings in this market state a range at all. Stating one here makes you stand out far more than in NYC metro, where it is close to required.`
    : `Only ${salaryPct}% of postings in this market state one at all. Stating a real range still makes you stand out, because it isn't expected yet. Leaving it out reads as normal, not suspicious.`;
  const workNote = region === 'apac'
    ? `${workStatedPct}% state a policy here — the lowest of any named region, and where postings do state one, ${FACTS.apacOnsite} say onsite and ${FACTS.apacRemote} say remote. If you offer genuine remote flexibility in this market, say so explicitly. It will read as unusual, in a good way.`
    : `${workStatedPct}% of postings state a policy. If you offer genuine remote flexibility, say so explicitly — vague claims, or none, get ignored as stock phrases.`;
  const langNote = (region === 'nyc_metro' || region === 'apac')
    ? `${hardLangPct}% require a specific language here. Language requirements in this data are mostly European (${FACTS.gateEurope}% of European ads, against ${FACTS.gateApac}% in APAC and ${FACTS.gateNyc}% in NYC metro). If you have one in this market, it's unusual enough to flag explicitly, since candidates won't expect it by default.`
    : `Say it plainly. Being upfront about a required language or a long hiring process saves time on both sides. Required languages are common enough here (${hardLangPct}% of ads) that candidates check for them first.`;
  const items = [
    { label: 'Salary range', note: salaryNote,
      sample: `"€65,000–€78,000 gross, depending on experience. We're open about this from the first call, not just once you ask."` },
    { label: 'Work arrangement (remote / hybrid / onsite, with specifics)', note: workNote,
      sample: `"Hybrid, 2 days/week in our Berlin office. Fully remote within Germany is fine after month 3." — not "flexible working environment."` },
    { label: 'The actual partner teams this role works with', note: `"Cross-functional collaboration" with no named teams is a stock phrase nobody reads. A real number and real team names set honest workload expectations.`,
      sample: `"You'll work closely with Product, Finance, and the two backend squads — regular contact, not just occasional Slack pings." — not "strong cross-functional collaboration skills."` },
    { label: 'What stage your team is at, honestly', note: `Candidates read your stage as a clue to how much freedom and stability they'll have, whether you mean it or not. If the real day-to-day work doesn't match, they'll notice by day 90.`,
      sample: `"You'd be our first analytics hire, building the warehouse from zero." or "We're a 6-person data team with an established dbt project — you'd extend it, not start it."` },
    { label: 'The real tools and infrastructure, not just a skills list', note: `Ads written from a recruiter's template name dbt ${FACTS.dbtRecruiter}% of the time, against ${FACTS.dbtEngineer}% for ads the hiring manager wrote. Candidates who care about the work trust a generic tool list less.`,
      sample: `"We run dbt on Snowflake, orchestrated with Dagster, with Looker on top. About 400M rows across our core models." — not "modern data stack."` },
    { label: 'Interview process length / hard requirements upfront', note: langNote,
      sample: `"Fluent German is required for this role (client-facing). Process is 3 stages over ~2 weeks: screen, technical exercise, team interview."` },
  ];
  document.getElementById('managerHygieneList').innerHTML = `<div class="hygiene-grid">` + items.map(c => `
    <div class="hygiene-card">
              <div class="hygiene-label">${c.label}</div>
        <div class="hygiene-note">${c.note}</div>
        <div class="sample-text"><span class="sample-text-label">Sample text</span>${c.sample}</div>
    </div>`).join('') + `</div>`;
}

// ── Motivators: seeker checklist content ──
const MOTIVATORS = [
  {
    key: 'autonomy', name: 'Freedom to decide, not just carrying out plans',
    desc: 'You want to set direction, not just deliver against someone else\'s plan.',
    items: [
      { badge: 'look', text: `A "Senior" title raises the share of roles where you set direction from {{strategicMid}}% of Mid roles to {{strategicSenior}}%. But even among Senior roles, fewer than half do. Read the verbs: "define/own/shape" versus "support/assist/deliver."`, link: 'full-analysis.html#rel-seniority-autonomy' },
      { badge: 'look', text: `An ad where one specific project really starts from nothing ("first analytics hire," "from the ground up," "no existing pipeline") is a better sign of freedom than "modernise everything" or the company's stage.`, link: 'full-analysis.html#rel-mission-autonomy' },
      { badge: 'do', text: `Weight the claim by who wrote it. Engineer-written tells: specific tools and scale ("dbt," "Airflow," "1B rows," "multi-terabyte," named platforms). Recruiter-template tells: generic soft language with no specifics ("collaborate," "team player," "passionate," "dynamic," "stakeholder management"). If a templated ad says "you'll own X," confirm it directly — don't take it at face value.`, link: 'full-analysis.html#rel-authorship-autonomy' },
      { badge: 'look', text: `"Must be comfortable with AI coding tools" — look for named tools ("GitHub Copilot," "Cursor," "Claude Code," "AI-assisted coding") — goes with MORE room to set direction in this market, not less. Don't read it as a sign of a junior role.`, link: 'full-analysis.html#rel-ai-autonomy' },
    ],
  },
  {
    key: 'building', name: 'Building, not maintaining',
    desc: 'You want to build something from scratch, not patch an existing system.',
    items: [
      { badge: 'look', text: `Signs of building from scratch: "build," "establish," "define," "create from scratch," "design," "from the ground up." Signs of fixing and scaling: "improve," "maintain," "modernise," "inherited," "migrate," "refactor," "technical debt." {{earlyGreen}}% of early-stage roles build from scratch, against {{matureGreen}}% at mature teams. "Modernise our stack" at a growing company more likely means fixing and scaling than a true fresh start.`, link: 'full-analysis.html#rel-maturity-mission' },
      { badge: 'caution', text: `At mature teams, {{matureFix}}% of roles are fixing and scaling: repairing and replacing old systems. Another {{matureMixed}}% mix that with new work. Good if you like fixing broken things. Misleading if you assumed "mature = calm maintenance."`, link: 'full-analysis.html#rel-maturity-mission' },
      { badge: 'do', text: `Read the mission language directly, not the company's "About us" page. A mature company with one genuine from-scratch project reads more like an early-stage ad than its stage would suggest.`, link: 'full-analysis.html#rel-mission-autonomy' },
    ],
  },
  {
    key: 'growth', name: 'Growth & mentorship',
    desc: 'You want to develop other people, or be developed — not just execute solo.',
    items: [
      { badge: 'look', text: `Don't assume a "Mid" or "Senior" title tells you whether you'll mentor anyone. Words about freedom to decide ("own," "define," "shape," "drive") are a better clue, even between ads with the same title.`, link: 'full-analysis.html#rel-mentorship-autonomy' },
      { badge: 'look', text: `Teaching duties ("enable self-serve," "run training," "office hours") turn up a little more often at mature teams, but the gap is too small to count. Read the posting's own duties rather than assuming maturity means more teaching.` },
    ],
  },
  {
    key: 'quality', name: 'Quality ownership, not just "quality talk"',
    desc: 'You want data quality to be your named job, not a vibe everyone claims to share.',
    items: [
      { badge: 'caution', text: `Most high- and moderate-risk ads stress accuracy over speed ({{rigourHigh}}% and {{rigourModerate}}%). Low-risk ads split about evenly ({{rigourLow}}%). Either way it tells you the team values correctness, not whether YOU personally own it. Check how the ad talks about testing separately: <b>owns it</b> — "own the quality," "you will define testing standards," "data contracts" as a named responsibility — versus <b>tool listed</b> — "Great Expectations," "Soda," "dbt tests" in a skills list with no ownership verb — versus <b>absent</b> entirely.`, link: 'full-analysis.html#rel-testing-rigour' },
      { badge: 'flag', text: `"You own quality" almost always travels with a named fear — look for "regulatory," "compliance," "audit," "SLOs," "production reliability," "data accuracy has direct business impact." An ad that claims you own quality but names no risk is unusual. Ask directly what "quality" is protecting against.`, link: 'full-analysis.html#rel-testing-fear' },
    ],
  },
  {
    key: 'stakes', name: 'Work that matters to the people it reaches',
    desc: 'You care who your work actually reaches and affects — not just that it\'s "high stakes."',
    items: [
      { badge: 'caution', text: `"High-stakes" in these ads in practice means finance and compliance — look for "FP&A," "P&L," "financial reporting," "forecast," "audit," "controllership," "board." Product work ("experiment," "A/B," "funnel," "activation," "growth") is read as high-risk far less often: {{productHighRisk}}% of product-facing ads, against {{financeHighRisk}}% of finance-facing ones. That holds even when a mistake, such as a bad experiment or a bad growth call, is costly. If business or product impact matters more to you, don't expect the ad's wording to show the stakes.`, link: 'full-analysis.html#rel-domain-stakeholder' },
      { badge: 'look', text: `Who you serve barely tells you how much you'll decide. Product roles lean towards setting direction and internal data roles towards carrying out plans, but the link is weak, below this site's bar for a finding. Read the actual verbs, not the label for who you serve.` },
    ],
  },
  {
    key: 'tooling', name: 'Modern tools and AI',
    desc: 'You want current tools and real day-to-day use of AI, not old systems.',
    items: [
      { badge: 'look', text: `Look for named tools, not vague "AI-first mindset" language: "GitHub Copilot," "Cursor," "Claude Code," "AI-assisted coding," "coding agents." In this market they go with roles that have more room to set direction, not less. Treat a named tool as a good sign, not a box for juniors.`, link: 'full-analysis.html#rel-ai-autonomy' },
      { badge: 'caution', text: `dbt is strong but not universal — {{dbtPct}}% name it. An ad that doesn't name it doesn't mean the team skips it, especially if the ad reads like a recruiter's template (generic "collaborate," "team player") rather than an engineer's (specific tools, real data sizes).`, link: 'full-analysis.html#rel-authorship-dbt' },
    ],
  },
];

const BADGE_LABEL = { look: 'OK', caution: '!', flag: '✕', do: '→' };
const BADGE_NAME = { look: 'Look for', caution: 'Be careful', flag: 'Red flag', do: 'Do this' };

function buildChecklists() {
  document.querySelectorAll('.checklist[data-key]').forEach(slot => {
    const m = MOTIVATORS.find(x => x.key === slot.dataset.key);
    slot.innerHTML = `
    <div class="check-card">
      <div class="check-head">
        <div class="check-title">${m.name}</div>
        <div class="check-sub">${m.desc}</div>
      </div>
      <div class="check-body">
        ${m.items.map(it => `
          <div class="check-item">
            <div class="check-item-badge badge-${it.badge}" aria-hidden="true">${BADGE_LABEL[it.badge]}</div>
            <div class="check-item-text"><span class="sr-only">${BADGE_NAME[it.badge]}: </span>${fill(it.text)}${it.link ? ` <a href="${it.link}" target="_blank" rel="noopener">Read the evidence<span class="sr-only"> for ${m.name} (opens in a new tab)</span></a>` : ''}</div>
          </div>`).join('')}
      </div>
    </div>`;
  });
}

// ── Manager self-assessment: same 6 motivators, question + answer-triggered tip ──
const ASSESS = [
  {
    key: 'autonomy', name: 'Freedom to decide',
    question: 'Does this hire mostly decide the approach, or mostly execute a pre-set plan?',
    options: [
      { label: 'Decides the approach', result: `Say so explicitly. Name a real decision the role owns in year one ("you choose the modelling architecture," "you set the testing roadmap"). A bare "Senior" title doesn't say this. Among Senior ads alone, whether the role sets direction is close to a coin flip.`, link: 'full-analysis.html#rel-seniority-autonomy',
        sample: `"You'll decide how we structure the semantic layer — there's no existing convention to inherit, and we're relying on you to set it."`,
        why: `Candidates who want to decide things pick roles on exactly this. Naming a real decision costs you nothing and draws in the people who'd take the role for that reason.` },
      { label: 'Executes a set plan', result: `That's fine to say plainly. Don't dress it up with ownership language ("own," "define," "shape") if it isn't true. Candidates who care about autonomy read those verbs literally, and a mismatch surfaces fast once they're in the role.`, link: 'full-analysis.html#rel-authorship-autonomy',
        sample: `"You'll build against a roadmap the team has already agreed on — this is an execution-focused role, not a direction-setting one, at least for the first year."`,
        why: `Overselling freedom you can't give is how you lose a strong hire in month two, once they realise the roadmap was never theirs to change.` },
      { label: 'Genuinely mixed', result: `Say which parts are theirs to decide and which aren't. "Mixed" is the most common answer ({{mixedDirection}}% of ads) and tells candidates the least. Being specific stands out on its own.`, link: 'full-analysis.html#rel-mission-autonomy',
        sample: `"You'll own how we implement testing standards, but the overall data platform roadmap is set by the Head of Data — you're shaping execution, not the strategic direction."`,
        why: `"Mixed" is what many postings default to when nobody has thought it through. Splitting out the actual boundary reads as honesty, not hedging.` },
    ],
  },
  {
    key: 'building', name: 'Building vs. maintaining',
    question: 'Is this role building something new, or improving/fixing what already exists?',
    options: [
      { label: 'Building from scratch', result: `Name the specific project directly ("build the first X") rather than leaning on "early-stage energy" or generic stage framing. It is a more believable sign of ownership, even at a mature company with one genuine from-scratch project.`, link: 'full-analysis.html#rel-maturity-mission',
        sample: `"You'll build our analytics function from zero — no existing pipeline, no inherited dashboards. First hire on data, reporting directly to the CTO."`,
        why: `Candidates who want a portfolio-defining build are actively filtering for this — a vague "early-stage energy" line makes them ask in the interview instead of applying in the first place.` },
      { label: 'Fixing / scaling existing systems', result: `Say so plainly instead of "modernise our stack." The mismatch between that framing and real day-to-day maintenance work surfaces by day 90 — and costs you the candidate you screened hardest to get.`, link: 'full-analysis.html#rel-maturity-mission',
        sample: `"You'll take over an existing dbt project (3 years old, ~200 models) and lead a migration off legacy Redshift onto Snowflake — this is fixing and scaling, not building from scratch."`,
        why: `Someone who took the job expecting a from-scratch build and got a migration project instead is your most likely early leaver — this is cheap to prevent by being specific upfront.` },
    ],
  },
  {
    key: 'growth', name: 'Growth & mentorship',
    question: 'Will this person mentor or develop others as part of the role?',
    options: [
      { label: 'Yes, meaningfully', result: `Use words about ownership and deciding ("own this domain," "define the approach") rather than relying on the title alone. Candidates read those words as a sign of mentoring more reliably than they read the title.`, link: 'full-analysis.html#rel-mentorship-autonomy',
        sample: `"You'll own our data quality practice end to end, including coaching two junior analysts on testing standards and code review."`,
        why: `A title alone doesn't tell candidates whether they'll develop anyone — people who want that experience are reading the verbs, not the seniority band, so name it directly.` },
      { label: 'No, individual contributor', result: `That's a fine, common answer. No need to imply mentorship scope you don't intend.`, link: 'full-analysis.html#rel-mentorship-autonomy',
        sample: `"This is an individual-contributor role — you'll be deep in the modelling work, not managing or mentoring anyone directly."`,
        why: `Candidates hoping to move into people development will self-select out fast if you're clear about this — better before an offer than during their first 1:1.` },
    ],
  },
  {
    key: 'quality', name: 'Quality ownership',
    question: 'Does this person personally own data quality, or is it a shared team value?',
    options: [
      { label: 'Personally owns it', result: `Name something concrete they are answerable for ("you own the data contract framework," "you define the testing standards"). "Data quality mindset" appears in nearly every posting and selects for nobody. {{ownsQuality}}% of ads already make quality the hire's job, so name the part this hire owns. That detail is what candidates who care about quality look for.`, link: 'full-analysis.html#rel-testing-rigour',
        sample: `"You own our data contract framework — defining and enforcing the testing standards every model has to pass before it ships."`,
        why: `Nearly every posting claims a "quality mindset," so that phrase alone selects for nobody. A concrete thing they answer for is what catches the candidates who want that job.` },
      { label: 'Shared team culture', result: `Don't dress it up as personal ownership — that reads as scope inflation in the interview. Still name what you're protecting against (incidents, compliance, trust), even as a team-level concern.`, link: 'full-analysis.html#rel-testing-fear',
        sample: `"Data quality is a shared team responsibility, not one person's job — we care about it because a bad number reaching the board is expensive to walk back."`,
        why: `Candidates who probe for ownership in the interview will find out it's shared anyway — saying so upfront avoids a mismatch that reads as scope inflation once they're in the room.` },
    ],
  },
  {
    key: 'stakes', name: 'What is at stake',
    question: 'If this role gets something wrong, what actually breaks?',
    options: [
      { label: 'Compliance, financial or legal trouble', result: `Name it directly. In these ads, compliance and audit wording reliably goes with real high stakes, so candidates take it seriously rather than skimming it as a stock phrase.`, link: 'full-analysis.html#rel-fear-domainrisk',
        sample: `"Your numbers feed directly into regulatory reporting — errors here have real audit and compliance consequences, not just an awkward Slack message."`,
        why: `This is the one kind of risk wording candidates trust. Name it plainly and it's taken seriously, not skimmed as stock caution.` },
      { label: 'Real cost, but not about compliance (product, trust, revenue)', result: `Spell out what goes wrong and what it costs. This market has taught candidates that "high-stakes" language means finance — a sector label alone won't communicate risk that lives outside that pattern.`, link: 'full-analysis.html#rel-domain-stakeholder',
        sample: `"A bad experiment read here can send us building the wrong feature for a quarter — it's not regulated, but a mistake is expensive in lost roadmap time, not just embarrassment."`,
        why: `Candidates have learned "high stakes" means finance — if your real risk lives in product or trust instead, a sector label won't communicate it, so you have to spell out the failure mode yourself.` },
      { label: 'Low stakes, try it and fix it later', result: `Say so. It's an honest, attractive pitch to candidates who want speed over caution. Forcing risk wording onto a low-stakes role reads as inflated.`, link: 'full-analysis.html#rel-domainrisk-rigour',
        sample: `"We move fast here and fix things in the next sprint if they're wrong — this isn't a role where a mistake takes down anything critical."`,
        why: `Some candidates actively want low-stakes, fast-moving work over caution — saying so plainly attracts them, while forcing risk language onto a low-stakes role just reads as inflated to everyone else.` },
    ],
  },
  {
    key: 'tooling', name: 'Tools and AI',
    question: 'Is using AI-assisted coding tools genuinely part of how this role works day to day?',
    options: [
      { label: 'Yes, expected daily use', result: `Say so explicitly. Expecting people to use AI tools doesn't make your role sound junior. In these ads it goes with roles that set direction more often, not less.`, link: 'full-analysis.html#rel-ai-autonomy',
        sample: `"We use Claude Code and GitHub Copilot daily as part of our normal dbt workflow — comfort with AI-assisted coding is expected, not optional."`,
        why: `Managers often worry naming this makes a role sound junior — in this market it does the opposite, so leaving it out throws away a point in your favour.` },
      { label: 'Not really a factor', result: `No need to force it in. Most postings in this market ({{noAiPct}}%) state no AI expectation at all. Spend your specificity budget on the real stack instead.`, link: 'full-analysis.html#rel-authorship-dbt',
        sample: `Leave it out entirely — naming a real tool ("dbt, Airflow, Snowflake") does more work for you than a line about AI tools you don't actually use day to day.`,
        why: `Most postings already say nothing here, so forcing in an AI line you don't mean just wastes space you could spend on the real stack, which candidates actually screen against.` },
    ],
  },
];

function buildAssessCards() {
  document.querySelectorAll('.assess[data-key]').forEach(slot => { const a = ASSESS.find(x => x.key === slot.dataset.key); slot.innerHTML = `
    <div class="assess-card">
      <div class="assess-title">${a.name}</div>
      <div class="assess-question">${a.question}</div>
      <div class="assess-options" data-key="${a.key}">
        ${a.options.map((o, i) => `<button type="button" class="assess-opt" aria-pressed="false" data-idx="${i}">${o.label}</button>`).join('')}
      </div>
      <div class="assess-result" id="assess-result-${a.key}" aria-live="polite"></div>
    </div>`; });

  ASSESS.forEach(a => {
    document.querySelectorAll(`.assess-options[data-key="${a.key}"] .assess-opt`).forEach(btn => {
      btn.addEventListener('click', () => {
        const resultEl = document.getElementById(`assess-result-${a.key}`);
        const wasActive = btn.classList.contains('active');
        document.querySelectorAll(`.assess-options[data-key="${a.key}"] .assess-opt`).forEach(b => { b.classList.remove('active'); b.setAttribute('aria-pressed', 'false'); });
        if (wasActive) {
          resultEl.classList.remove('visible');
          resultEl.innerHTML = '';
          return;
        }
        btn.classList.add('active');
        btn.setAttribute('aria-pressed', 'true');
        const opt = a.options[parseInt(btn.dataset.idx, 10)];
        resultEl.innerHTML = `<b>What this means for your ad:</b> ${fill(opt.result)}` +
          (opt.sample ? `<div class="sample-text"><span class="sample-text-label">Sample text</span>${opt.sample}</div>` : '') +
          (opt.why ? `<div class="why-matters"><b>Why it matters:</b> ${opt.why}</div>` : '') +
          `<span class="find"><a href="${opt.link}" target="_blank" rel="noopener">Read the evidence<span class="sr-only"> for ${a.name} (opens in a new tab)</span></a></span>`;
        resultEl.classList.add('visible');
      });
    });
  });
}

function buildRegionFilter() {
  const counts = {};
  ALL_DATA.forEach(d => { const r = d.geo_region || 'other'; counts[r] = (counts[r] || 0) + 1; });
  const europe = ALL_DATA.filter(d => Site.EUROPE_REGIONS.has(d.geo_region)).length;
  const select = document.getElementById('toolkitRegion');
  select.innerHTML = [['all', `All regions (${ALL_DATA.length})`], ['europe', `Europe, all (${europe})`],
    ...Object.keys(counts).sort((a, b) => counts[b] - counts[a]).map(r => [r, `${Site.REGION_NAME[r] || r} (${counts[r]})`])]
    .map(([value, label]) => `<option value="${value}">${label}</option>`).join('');
  select.addEventListener('change', () => { region = select.value; applyRegionFilter(); });
}
function applyRegionFilter() {
  DATA = region === 'all' ? ALL_DATA
    : region === 'europe' ? ALL_DATA.filter(d => Site.EUROPE_REGIONS.has(d.geo_region))
    : ALL_DATA.filter(d => (d.geo_region || 'other') === region);
  buildHygiene();
  buildManagerHygiene();
}

Site.load(['ads']).then(([ads]) => {
  ALL_DATA = ads;
  DATA = ads;
  computeFacts();
  buildRegionFilter();
  buildHygiene();
  buildManagerHygiene();
  buildChecklists();
  buildAssessCards();
}).catch(error => Site.loadFailed(document.getElementById('main'), error));
