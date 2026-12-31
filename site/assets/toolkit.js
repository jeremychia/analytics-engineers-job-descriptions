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
    ? `${salaryPct}% state a range here. That is high because New York City and State law require it, not because employers here are more open. Don't expect the same rate elsewhere.`
    : region === 'apac'
    ? `Just ${salaryPct}% state a range in APAC. Almost none do, so silence says nothing about one employer. Expect to ask.`
    : `Only ${salaryPct}% of ads state a range at all. That is normal here, not a warning about one employer. Ask early if pay matters to you.`;
  const workNote = region === 'apac'
    ? `${workStatedPct}% state a policy, the lowest of any named region. Where APAC ads do state one, ${FACTS.apacOnsite} say office and ${FACTS.apacRemote} say remote. Ask.`
    : `${workStatedPct}% state a policy, and the rest say nothing. Don't read silence as "office by default". Ask, whatever the company's stage.`;
  const langNote = region === 'nyc_metro' || region === 'apac'
    ? `${hardLangPct}% require a specific language here. Language requirements in this data are mostly European: ${FACTS.gateEurope}% of European ads require or prefer one, against ${FACTS.gateApac}% in APAC and ${FACTS.gateNyc}% in NYC metro.`
    : `${hardLangPct}% require fluency in a specific language, not just "a plus". It decides whether you can apply at all. It is also one of the clearest regional patterns in this data, far more common in Europe than in APAC or NYC metro. Check for it before you spend time on an application.`;

  const cards = [
    { label: 'Salary stated', stat: salaryPct + '%', bar: salaryPct, note: salaryNote },
    { label: 'Says where you work', stat: workStatedPct + '%', bar: workStatedPct, note: workNote },
    { label: 'Language required', stat: hardLangPct + '%', bar: hardLangPct, warn: true, note: langNote },
    { label: 'Early-stage share', stat: earlyPct + '%', bar: earlyPct, note: `${earlyPct}% of roles are in early-stage teams. They give you the most freedom to decide and the least stability. Know which you are choosing.` },
    { label: 'Risk and compliance language', stat: highFearPct + '%', bar: highFearPct, warn: true, note: `${highFearPct}% of ads stress compliance, trust or audit risk. The typical one names ${FACTS.collabHigh} teams you would work with, against ${FACTS.collabOther} for the rest. So expect more people to deal with, not just more paperwork.` },
    { label: 'Partner teams named, typical ad', stat: medCollab.toFixed(1), bar: collabBarPct, note: `Half of ads name ${medCollab.toFixed(1)} or fewer partner teams in the duties. If many meetings would put you off, ask about any ad that says "cross-functional collaboration" but names no teams.` },
  ];
  document.getElementById('hygieneGrid').innerHTML = cards.map(c => `
    <div class="hygiene-card">
      <div class="hygiene-stat">${c.stat}${c.warn ? ' <span class="hygiene-flag">Check first</span>' : ''}</div>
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
    ? `${salaryPct}% of ads here state a range. That is high because New York City and State law require it. If you hire here, check that you comply, not only that you compete.`
    : region === 'apac'
    ? `Just ${salaryPct}% of ads here state a range at all. Stating one sets you apart far more than in NYC metro, where it is close to required.`
    : `Only ${salaryPct}% of ads here state a range at all. Stating a real one still sets you apart, because candidates don't expect it yet. Leaving it out reads as normal, not suspicious.`;
  const workNote = region === 'apac'
    ? `${workStatedPct}% of ads here state a policy, the lowest of any named region. Where ads do state one, ${FACTS.apacOnsite} say office and ${FACTS.apacRemote} say remote. If you offer real remote flexibility here, say so. It will stand out in a good way.`
    : `${workStatedPct}% of ads state a policy. If you offer real remote flexibility, say so clearly. Candidates ignore vague claims, and they ignore silence.`;
  const langNote = (region === 'nyc_metro' || region === 'apac')
    ? `${hardLangPct}% require a specific language here. Language requirements in this data are mostly European (${FACTS.gateEurope}% of European ads, against ${FACTS.gateApac}% in APAC and ${FACTS.gateNyc}% in NYC metro). If you have one here, flag it clearly, because candidates won't expect it.`
    : `Say it plainly. Stating a required language or a long hiring process up front saves time on both sides. Required languages are common here (${hardLangPct}% of ads), so candidates look for them first.`;
  const items = [
    { label: 'Salary range', note: salaryNote,
      sample: `"€65,000–€78,000 gross, depending on experience. We share this from the first call, not only when you ask."` },
    { label: 'Where the hire works (remote, hybrid or office, with details)', note: workNote,
      sample: `"Hybrid, 2 days a week in our Berlin office. Fully remote within Germany is fine after month 3." Not: "flexible working environment."` },
    { label: 'The partner teams this role works with', note: `"Cross-functional collaboration" with no named teams is a stock phrase nobody reads. A real number and real team names set honest expectations of the workload.`,
      sample: `"You'll work closely with Product, Finance and the two backend squads. That means regular contact, not occasional Slack messages." Not: "strong cross-functional collaboration skills."` },
    { label: 'Your team\'s stage, honestly', note: `Candidates read your stage as a clue to how much freedom and stability they will have, whether you mean it or not. If the day-to-day work doesn't match, they will notice within three months.`,
      sample: `"You'd be our first analytics hire, building the warehouse from zero." Or: "We're a 6-person data team with an established dbt project. You'd extend it, not start it."` },
    { label: 'The real tools and infrastructure, not just a skills list', note: `Ads written from a recruiter's template name dbt ${FACTS.dbtRecruiter}% of the time, against ${FACTS.dbtEngineer}% for ads the hiring manager wrote. Candidates who care about the work trust a generic tool list less.`,
      sample: `"We run dbt on Snowflake, orchestrated with Dagster, with Looker on top. About 400 million rows across our core models." Not: "modern data stack."` },
    { label: 'The interview process and firm requirements, up front', note: langNote,
      sample: `"Fluent German is required for this role, because it faces clients. The process is 3 stages over about 2 weeks: a screen, a technical exercise and a team interview."` },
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
    desc: 'You want to set direction, not only deliver someone else\'s plan.',
    items: [
      { badge: 'look', text: `A "Senior" title raises the share of roles where you set direction from {{strategicMid}}% of mid-level roles to {{strategicSenior}}%. But even among senior roles, fewer than half do. Read the verbs: "define", "own" and "shape" against "support", "assist" and "deliver".`, link: 'full-analysis.html#rel-seniority-autonomy' },
      { badge: 'look', text: `An ad where one specific project really starts from nothing ("first analytics hire", "from the ground up", "no existing pipeline") is a better sign of freedom than "modernise everything" or the company's stage.`, link: 'full-analysis.html#rel-mission-autonomy' },
      { badge: 'do', text: `Weigh the claim by who wrote it. An engineer writes specific tools and sizes: "dbt", "Airflow", "1B rows", "multi-terabyte", named platforms. A recruiter's template uses general soft words: "collaborate", "team player", "passionate", "dynamic", "stakeholder management". If a template says "you'll own X", check it in the first call. Don't take it at face value.`, link: 'full-analysis.html#rel-authorship-autonomy' },
      { badge: 'look', text: `"Must be comfortable with AI coding tools" goes with more room to set direction in this market, not less. Look for named tools: "GitHub Copilot", "Cursor", "Claude Code", "AI-assisted coding". Don't read the ask as a sign of a junior role.`, link: 'full-analysis.html#rel-ai-autonomy' },
    ],
  },
  {
    key: 'building', name: 'Building, not maintaining',
    desc: 'You want to build something from scratch, not patch an existing system.',
    items: [
      { badge: 'look', text: `Signs of building from scratch: "build", "establish", "define", "create from scratch", "design", "from the ground up". Signs of fixing and scaling: "improve", "maintain", "modernise", "inherited", "migrate", "refactor", "technical debt". {{earlyGreen}}% of early-stage roles build from scratch, against {{matureGreen}}% at mature teams. At a growing company, "modernise our stack" more likely means fixing and scaling than a true fresh start.`, link: 'full-analysis.html#rel-maturity-mission' },
      { badge: 'caution', text: `At mature teams, {{matureFix}}% of roles fix and scale: they repair and replace old systems. Another {{matureMixed}}% mix that with new work. That is good if you like fixing broken things. It is misleading if you expected a mature team to mean calm upkeep.`, link: 'full-analysis.html#rel-maturity-mission' },
      { badge: 'do', text: `Read what the ad says the work is, not the company's "About us" page. A mature company with one real from-scratch project reads more like an early-stage ad than its stage suggests.`, link: 'full-analysis.html#rel-mission-autonomy' },
    ],
  },
  {
    key: 'growth', name: 'Growth and mentoring',
    desc: 'You want to develop other people, or be developed, not only work alone.',
    items: [
      { badge: 'look', text: `Don't assume a "Mid" or "Senior" title tells you whether you will mentor anyone. Words about freedom to decide ("own", "define", "shape", "drive") are a better clue, even between ads with the same title.`, link: 'full-analysis.html#rel-mentorship-autonomy' },
      { badge: 'look', text: `Teaching duties ("enable self-serve", "run training", "office hours") turn up a little more often at mature teams, but the gap is too small to count. Read the ad's own duties rather than assuming a mature team means more teaching.` },
    ],
  },
  {
    key: 'quality', name: 'Owning quality, not just talking about it',
    desc: 'You want data quality to be your named job, not a value everyone claims to share.',
    items: [
      { badge: 'caution', text: `Most high- and moderate-risk ads stress accuracy over speed ({{rigourHigh}}% and {{rigourModerate}}%). Low-risk ads split about evenly ({{rigourLow}}%). Either way, it tells you the team values getting things right, not whether you own it. Check separately how the ad talks about testing. It may make you <b>own it</b>: "own the quality", "you will define testing standards", or "data contracts" as a named duty. It may only <b>list a tool</b>: "Great Expectations", "Soda" or "dbt tests" in a skills list with no ownership verb. Or testing may be <b>absent</b> altogether.`, link: 'full-analysis.html#rel-testing-rigour' },
      { badge: 'flag', text: `"You own quality" almost always comes with a named fear. Look for "regulatory", "compliance", "audit", "SLOs", "production reliability" or "data accuracy has direct business impact". An ad that says you own quality but names no risk is unusual. Ask what "quality" is protecting against.`, link: 'full-analysis.html#rel-testing-fear' },
    ],
  },
  {
    key: 'stakes', name: 'Work that matters to the people it reaches',
    desc: 'You care who your work reaches and affects, not just that it is "high stakes".',
    items: [
      { badge: 'caution', text: `In these ads, "high stakes" in practice means finance and compliance. Look for "FP&A", "P&L", "financial reporting", "forecast", "audit", "controllership" and "board". Product work ("experiment", "A/B", "funnel", "activation", "growth") is read as high-risk far less often: {{productHighRisk}}% of product-facing ads, against {{financeHighRisk}}% of finance-facing ones. That holds even when a mistake, such as a bad experiment or a bad growth call, is costly. If business or product impact matters more to you, don't expect the ad's wording to show the stakes.`, link: 'full-analysis.html#rel-domain-stakeholder' },
      { badge: 'look', text: `Who you serve barely tells you how much you will decide. Product roles lean towards setting direction, and internal data roles towards carrying out plans. But the link is weak, below this site's bar for a finding. Read the verbs, not the label for who you serve.` },
    ],
  },
  {
    key: 'tooling', name: 'Modern tools and AI',
    desc: 'You want current tools and real daily use of AI, not old systems.',
    items: [
      { badge: 'look', text: `Look for named tools, not vague "AI-first mindset" wording: "GitHub Copilot", "Cursor", "Claude Code", "AI-assisted coding", "coding agents". In this market they go with roles that have more room to set direction, not less. Treat a named tool as a good sign, not a box ticked for juniors.`, link: 'full-analysis.html#rel-ai-autonomy' },
      { badge: 'caution', text: `dbt is common but not universal: {{dbtPct}}% of ads name it. An ad that leaves it out doesn't mean the team skips it. That is especially true if the ad reads like a recruiter's template ("collaborate", "team player") rather than an engineer's (specific tools, real data sizes).`, link: 'full-analysis.html#rel-authorship-dbt' },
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
    question: 'Does this hire mostly decide the approach, or mostly carry out a set plan?',
    options: [
      { label: 'Decides the approach', result: `Say so clearly. Name a real decision the role owns in year one ("you choose the modelling design", "you set the testing roadmap"). A bare "Senior" title doesn't say this: even among senior ads, fewer than half set direction.`, link: 'full-analysis.html#rel-seniority-autonomy',
        sample: `"You'll decide how we structure the semantic layer. There's no existing convention to inherit, and we're relying on you to set it."`,
        why: `Candidates who want to decide things choose roles on exactly this. Naming a real decision costs you nothing, and it draws in the people who would take the role for that reason.` },
      { label: 'Carries out a set plan', result: `That is fine to say plainly. Don't dress it up with ownership words ("own", "define", "shape") if they aren't true. Candidates who care about freedom read those verbs literally, and a mismatch shows quickly once they start.`, link: 'full-analysis.html#rel-authorship-autonomy',
        sample: `"You'll build against a roadmap the team has already agreed. For the first year, this role delivers the plan rather than setting direction."`,
        why: `Overselling freedom you can't give is how you lose a strong hire in month two. That is when they realise the roadmap was never theirs to change.` },
      { label: 'Genuinely mixed', result: `Say which parts are theirs to decide and which aren't. "Mixed" is the most common answer ({{mixedDirection}}% of ads), and it tells candidates the least. Being specific stands out on its own.`, link: 'full-analysis.html#rel-mission-autonomy',
        sample: `"You'll own how we put testing standards in place. The Head of Data sets the overall platform roadmap, so you shape how the work is done, not where it goes."`,
        why: `"Mixed" is what many ads default to when nobody has thought it through. Spelling out the real boundary reads as honesty, not hedging.` },
    ],
  },
  {
    key: 'building', name: 'Building or maintaining',
    question: 'Is this role building something new, or improving and fixing what already exists?',
    options: [
      { label: 'Building from scratch', result: `Name the project ("build the first X") rather than leaning on "early-stage energy" or talk about your stage. It is a more believable sign of ownership, even at a mature company with one real from-scratch project.`, link: 'full-analysis.html#rel-maturity-mission',
        sample: `"You'll build our analytics function from zero: no existing pipeline, no inherited dashboards. You'll be the first data hire, reporting to the CTO."`,
        why: `Candidates who want a build to define their portfolio look for exactly this. A vague "early-stage energy" line makes them ask in the interview instead of applying straight away.` },
      { label: 'Fixing or scaling existing systems', result: `Say so plainly instead of "modernise our stack". A gap between that wording and daily upkeep shows within three months. It costs you the candidate you worked hardest to hire.`, link: 'full-analysis.html#rel-maturity-mission',
        sample: `"You'll take over an existing dbt project, 3 years old with about 200 models, and lead a move from Redshift to Snowflake. This is fixing and scaling, not building from scratch."`,
        why: `Someone who expected a new build and got a migration is your most likely early leaver. Being specific up front prevents it, and costs little.` },
    ],
  },
  {
    key: 'growth', name: 'Growth and mentoring',
    question: 'Will this person mentor or develop others as part of the role?',
    options: [
      { label: 'Yes, meaningfully', result: `Use words about ownership and deciding ("own this area", "define the approach") rather than relying on the title. Candidates read those words as a sign of mentoring more reliably than the title.`, link: 'full-analysis.html#rel-mentorship-autonomy',
        sample: `"You'll own our data quality practice end to end, including coaching two junior analysts on testing standards and code review."`,
        why: `A title alone doesn't tell candidates whether they will develop anyone. People who want that experience read the verbs, not the level, so name it.` },
      { label: 'No, works alone', result: `That is a fine, common answer. Don't imply mentoring you don't intend.`, link: 'full-analysis.html#rel-mentorship-autonomy',
        sample: `"This is an individual-contributor role. You'll be deep in the modelling work, not managing or mentoring anyone."`,
        why: `Candidates hoping to move into developing people will drop out quickly if you are clear. Better before an offer than in their first one-to-one.` },
    ],
  },
  {
    key: 'quality', name: 'Owning quality',
    question: 'Does this person own data quality, or is it a shared team value?',
    options: [
      { label: 'They own it', result: `Name something concrete they answer for ("you own the data contract framework", "you define the testing standards"). "Data quality mindset" appears in nearly every ad and selects for nobody. {{ownsQuality}}% of ads already make quality the hire's job, so name the part this hire owns. That detail is what candidates who care about quality look for.`, link: 'full-analysis.html#rel-testing-rigour',
        sample: `"You own our data contract framework. You define and enforce the testing standards every model must pass before it ships."`,
        why: `Nearly every ad claims a "quality mindset", so that phrase alone selects for nobody. A concrete thing they answer for is what catches the candidates who want that job.` },
      { label: 'Shared team value', result: `Don't dress it up as personal ownership; candidates will see through it in the interview. Still name what you are protecting against (incidents, compliance, trust), even as a team concern.`, link: 'full-analysis.html#rel-testing-fear',
        sample: `"Data quality is the whole team's job, not one person's. We care about it because a wrong number reaching the board is expensive to take back."`,
        why: `Candidates who ask about ownership will find out it is shared anyway. Saying so up front avoids a mismatch that looks like overselling once they are in the room.` },
    ],
  },
  {
    key: 'stakes', name: 'What is at stake',
    question: 'If this role gets something wrong, what actually breaks?',
    options: [
      { label: 'Compliance, financial or legal trouble', result: `Name it. In these ads, compliance and audit wording reliably goes with real high stakes. So candidates take it seriously rather than skimming it as a stock phrase.`, link: 'full-analysis.html#rel-fear-domainrisk',
        sample: `"Your numbers feed straight into regulatory reporting. Errors here have real audit and compliance consequences, not just an awkward Slack message."`,
        why: `This is the one kind of risk wording candidates trust. Name it plainly and they take it seriously.` },
      { label: 'Real cost, but not about compliance (product, trust, revenue)', result: `Spell out what goes wrong and what it costs. Candidates have learned that "high stakes" means finance, so a sector name alone won't convey a risk outside finance.`, link: 'full-analysis.html#rel-domain-stakeholder',
        sample: `"A wrong experiment result here can send us building the wrong feature for a quarter. It isn't regulated, but a mistake costs real roadmap time, not just embarrassment."`,
        why: `If your real risk is in product or trust, the sector name won't say so. You have to describe what can go wrong yourself.` },
      { label: 'Low stakes, try it and fix it later', result: `Say so. It is an honest and attractive pitch to candidates who want speed over caution. Forcing risk wording onto a low-stakes role reads as inflated.`, link: 'full-analysis.html#rel-domainrisk-rigour',
        sample: `"We move fast and fix things in the next sprint if they're wrong. A mistake in this role won't take down anything critical."`,
        why: `Some candidates want fast, low-stakes work. Saying so plainly attracts them, while forced risk wording reads as inflated to everyone else.` },
    ],
  },
  {
    key: 'tooling', name: 'Tools and AI',
    question: 'Is using AI coding tools really part of how this role works each day?',
    options: [
      { label: 'Yes, used every day', result: `Say so clearly. Expecting people to use AI tools doesn't make your role sound junior. In these ads it goes with roles that set direction more often, not less.`, link: 'full-analysis.html#rel-ai-autonomy',
        sample: `"We use Claude Code and GitHub Copilot daily in our normal dbt work. Comfort with AI-assisted coding is expected, not optional."`,
        why: `Managers often worry that naming this makes a role sound junior. In this market it does the opposite, so leaving it out throws away a point in your favour.` },
      { label: 'Not really a factor', result: `No need to force it in. Most ads in this market ({{noAiPct}}%) state no AI expectation at all. Spend the detail on your real tools instead.`, link: 'full-analysis.html#rel-authorship-dbt',
        sample: `Leave it out. Naming a real tool ("dbt, Airflow, Snowflake") does more for you than a line about AI tools you don't use every day.`,
        why: `Most ads already say nothing here. An AI line you don't mean wastes space you could spend on your real tools, which candidates actually screen on.` },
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

// ── one audience at a time: the switch shows the job seekers' half or the hiring managers' half, and the address remembers which ──
(function audienceSwitch() {
  const sections = ['check', 'write'].map(id => document.getElementById(id));
  const links = [...document.querySelectorAll('.audience-switch a')];
  const show = () => {
    const hash = location.hash.slice(1), target = hash && document.getElementById(hash);
    const shown = sections.find(section => target && section.contains(target)) || sections[0];
    sections.forEach(section => { section.hidden = section !== shown; });
    links.forEach(link => { if (link.hash === `#${shown.id}`) link.setAttribute('aria-current', 'true'); else link.removeAttribute('aria-current'); });
  };
  links.forEach(link => link.addEventListener('click', event => {
    event.preventDefault();
    history.replaceState(null, '', link.hash);
    show();
  }));
  window.addEventListener('hashchange', show);
  show();
})();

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
