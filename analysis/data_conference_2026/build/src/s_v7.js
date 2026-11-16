/* Slides only the v7 deck uses: the ads as a record, how far the words lag the work, what the ads leave out, the junior door, the close, and the tested findings to ask about. */
const v7 = {
  show: (el, on) => el.style.opacity = on ? 1 : 0,
  fade: (el, o = {}) => (Object.assign(el.style, { opacity: 0, transition: 'opacity .5s' }, o), el),
  line: (plain, em, size = 'clamp(22px,3vw,46px)') => v7.fade(h('div', { class: 'finalline', style: { fontSize: size } }, plain, h('em', {}, em))),
  big: (num, text, col = C.coral) => v7.fade(h('div', { style: { display: 'flex', alignItems: 'baseline', gap: '1.2vw' } },
    h('div', { style: { fontSize: 'clamp(40px,5vw,80px)', fontWeight: 700, color: col, lineHeight: 1, minWidth: 'clamp(70px,7vw,120px)', textAlign: 'right' } }, num),
    h('div', { style: { fontSize: 'clamp(17px,2vw,30px)', fontWeight: 700 } }, text))),
  steps: (els, states, pause = 500) => states.map(on => async () => { els.forEach((el, k) => v7.show(el, on[k])); await wait(Anim.fast ? 0 : pause); }),
  qr: Q => `<svg viewBox="-2 -2 ${Q.size + 4} ${Q.size + 4}" shape-rendering="crispEdges" style="display:block;width:100%;border-radius:6px"><rect x="-2" y="-2" width="${Q.size + 4}" height="${Q.size + 4}" fill="#fff"/><path d="${Q.path}" fill="#000"/></svg>`
};

/* the record: one dot per ad, then the dots fold onto a timeline that starts with the newspaper-ads study, then an empty place for the next snapshot */
function buildRecord(stage) {
  const W = 1000, N = D.corpus_n, lv = D.ai.rows.map(r => r[4]), svg = s('svg', { viewBox: `0 0 ${W} 430`, class: 'chart' }, stage);
  const txt = (p, x, y, text, st = {}, a = {}) => s('text', Object.assign({ x, y, text, style: Object.assign({ fontSize: '17px', fill: C.ink2 }, st) }, a), p);
  const layer = () => s('g', { style: { opacity: 0, transition: 'opacity .6s' } }, svg);
  // the timeline: 1940-2000 on the left, a break, then 2018-2030 stretched so the snapshots have room
  const AX = 330, X = y => y <= 2000 ? 60 + (y - 1940) / 60 * 330 : 470 + (y - 2018) / 12 * 490;
  const gT = layer(), gNext = layer();
  s('line', { x1: X(1940), x2: X(2000), y1: AX, y2: AX, stroke: C.ink2, 'stroke-width': 2 }, gT);
  s('line', { x1: X(2018), x2: X(2030), y1: AX, y2: AX, stroke: C.ink2, 'stroke-width': 2 }, gT);
  txt(gT, (X(2000) + X(2018)) / 2, AX + 6, '//', { fontSize: '20px', fontWeight: 700 }, { 'text-anchor': 'middle' });
  s('rect', { x: X(1940), y: AX - 70, width: X(2000) - X(1940), height: 60, rx: 8, fill: C.plum, opacity: .18 }, gT);
  txt(gT, X(1940) + 12, AX - 44, 'Millions of newspaper job ads', { fontSize: '19px', fontWeight: 700, fill: C.plum });
  txt(gT, X(1940) + 12, AX - 20, 'same titles, different work', { fontSize: '16px', fill: C.plum });
  [[1940, 'start'], [2000, 'end']].forEach(([y, a]) => txt(gT, X(y), AX + 26, y, { fontWeight: 700 }, { 'text-anchor': a }));
  txt(gT, X(1940), AX + 50, 'Atalay, Phongthiengtham, Sotelo & Tannenbaum, 2020', { fontSize: '14px', fill: C.mute });
  s('line', { x1: X(2019), x2: X(2019), y1: AX - 8, y2: AX + 8, stroke: C.ink2, 'stroke-width': 2 }, gT);
  txt(gT, X(2019), AX + 26, '2019', { fontWeight: 700 }, { 'text-anchor': 'middle' });
  txt(gT, X(2019), AX + 48, '“analytics engineer”', { fontSize: '15px' }, { 'text-anchor': 'middle' });
  txt(gT, X(2019), AX + 66, 'gets its name', { fontSize: '15px' }, { 'text-anchor': 'middle' });
  // the snapshot: every ad a dot, juniors in coral; first a wide grid, then a column standing on 2026
  const big = { cols: 62, gap: 13, r: 4.5, x0: (W - 61 * 13) / 2, y0: 66 }, small = { cols: 34, gap: 2.9, r: 1.2, x0: X(2026) - 16.5 * 2.9, y0: AX - 12 - Math.ceil(N / 34) * 2.9 };
  const at = (L, i) => [L.x0 + (i % L.cols) * L.gap, L.y0 + Math.floor(i / L.cols) * L.gap];
  const order = lv.map((_, i) => i).sort((i, j) => (lv[i] === 0) - (lv[j] === 0));   // juniors last, so they gather in one corner
  const dots = order.map((i, k) => ({ c: s('circle', { r: 0, fill: lv[i] === 0 ? C.coral : C.plum }, svg), k }));
  const place = (L, e = 1, r = L.r) => dots.forEach(d => { const [x, y] = at(L, d.k); d.c.setAttribute('cx', x); d.c.setAttribute('cy', y); d.c.setAttribute('r', r * e); });
  const gBig = layer();
  txt(gBig, W / 2, 40, `${N.toLocaleString('en-US')} job ads, April to November 2026 · one dot each`, { fontSize: '19px', fontWeight: 700 }, { 'text-anchor': 'middle' });
  // the juniors fill the last rows: a coral label below the grid points up at the middle of the last row's coral dots
  const juniors = lv.filter(l => l === 0).length, lastRow = Math.floor((N - 1) / big.cols), firstCoral = Math.max(N - juniors, lastRow * big.cols);
  const [cx0] = at(big, firstCoral), [cx1, rowY] = at(big, N - 1), tx = (cx0 + cx1) / 2, ty = rowY + big.r + 6;
  s('path', { d: `M ${tx + 80} ${ty + 30} Q ${tx + 10} ${ty + 34} ${tx} ${ty}`, fill: 'none', stroke: C.coral, 'stroke-width': 3, 'stroke-linecap': 'round' }, gBig);
  s('path', { d: `M ${tx - 3} ${ty + 13} L ${tx} ${ty} L ${tx + 9} ${ty + 9}`, fill: 'none', stroke: C.coral, 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, gBig);
  txt(gBig, tx + 88, ty + 37, `${juniors} junior ads`, { fill: C.coral, fontWeight: 700, fontSize: '19px' });
  const gSnap = layer();
  txt(gSnap, X(2026), AX + 26, '2026', { fontWeight: 700, fill: C.coral }, { 'text-anchor': 'middle' });
  txt(gSnap, X(2026), AX + 48, 'snapshot one', { fontSize: '15px', fill: C.coral, fontWeight: 700 }, { 'text-anchor': 'middle' });
  txt(gSnap, X(2026), AX + 66, `${N.toLocaleString('en-US')} ads`, { fontSize: '15px' }, { 'text-anchor': 'middle' });
  const nx = X(2029), h0 = Math.ceil(N / 34) * 2.9;
  s('rect', { x: nx - 50, y: AX - 12 - h0, width: 100, height: h0, rx: 6, fill: 'none', stroke: C.ink2, 'stroke-width': 2, 'stroke-dasharray': '6 5' }, gNext);
  txt(gNext, nx, AX + 26, 'next', { fontWeight: 700 }, { 'text-anchor': 'middle' });
  txt(gNext, nx, AX + 48, 'snapshot two', { fontSize: '15px' }, { 'text-anchor': 'middle' });
  const line = v7.line('A job ad is a record of what we expect from each other. ', 'This is snapshot one.');
  stage.append(h('div', { class: 'col', style: { gap: '2vh' } }, svg, line));
  const morph = e => dots.forEach(d => { const [x0, y0] = at(big, d.k), [x1, y1] = at(small, d.k);
    d.c.setAttribute('cx', x0 + (x1 - x0) * e); d.c.setAttribute('cy', y0 + (y1 - y0) * e); d.c.setAttribute('r', big.r + (small.r - big.r) * e); });
  const show = (...on) => [gBig, gT, gSnap, gNext, line].forEach((g, k) => v7.show(g, on[k]));
  let turn = 0;   // a quick second click must not be undone when the fold finishes
  return [
    async () => { turn = 1; show(1, 0, 0, 0, 0); place(big, 0); await tween(1200, e => place(big, e)); },
    async () => { const me = turn = 2; show(0, 0, 0, 0, 0); morph(0); if (!(await tween(1300, morph, { ease: E.inOut })) || turn !== me) return; show(0, 1, 1, 0, 0); await wait(Anim.fast ? 0 : 600); },
    async () => { turn = 3; morph(1); show(0, 1, 1, 1, 1); await wait(Anim.fast ? 0 : 600); }
  ];
}

/* the lag: the years-of-FastAPI story, the new word against the old one, the vague AI ask, then the claim; o.link counts the semantic layer without Power BI's "semantic model", then shows an ad that joins it to AI and the claim that the work has an older name; o.story === false drops the FastAPI posts and o.vague === false drops the vague AI ask and the closing line */
function buildLag(stage, o = {}) {
  const S = D.semantics, Y = S.layer, rows = D.ai.rows.filter(r => r[0]), vague = rows.filter(r => r[1] === 1).length;
  // how it started and how it's going: his two posts about FastAPI job ads, verbatim, side by side
  const red = text => h('span', { style: { color: C.coral, fontWeight: 700 } }, text);
  const postCard = (head, date, ...lines) => v7.fade(h('div', { style: { display: 'flex', flexDirection: 'column', gap: '1.2vh', flex: '1 1 0', maxWidth: '40vw' } },
    h('div', { style: { fontSize: 'clamp(18px,2vw,32px)', fontWeight: 700 } }, head),
    h('div', { class: 'adcard', style: { flex: 1, boxShadow: '0 6px 30px rgba(42,10,8,.12)' } },
      h('div', { style: { display: 'flex', alignItems: 'center', gap: '1vw', fontSize: 'clamp(14px,1.3vw,21px)', fontWeight: 700 } },
        IMG.tiangolo_avatar ? h('img', { src: IMG.tiangolo_avatar, alt: 'Sebastián Ramírez', style: { width: 'clamp(40px,4vw,64px)', height: 'clamp(40px,4vw,64px)', borderRadius: '50%' } }) : [],
        'Sebastián Ramírez, who created FastAPI'),
      ...lines.map(line => h('div', { style: { fontSize: 'clamp(15px,1.6vw,26px)', lineHeight: 1.35, marginTop: '1.2vh' } }, ...line))),
    h('div', { class: 'adlab' }, date)));
  const started = postCard('How it started', '11 July 2020',
    ['I saw a job post the other day. 👔'], ['It required ', red('4+ years of experience in FastAPI'), '. 🤦'],
    ['I couldn\'t apply as I only have ', red('1.5+ years'), ' of experience since I created that thing. 😅'],
    ['Maybe it\'s time to re-evaluate that "years of experience = skill level". ♻️']);
  const going = postCard('How it\'s going', 'On Bluesky · 6 July 2026',
    [red('I might not have enough experience to apply'), ' to some @fastapi.tiangolo.com jobs, but at least it now has 100k GitHub stars. ✨'], ['Thank you for letting me build this. 🙌']);
  const card = v7.fade(h('div', { style: { display: 'flex', gap: '3vw', alignItems: 'stretch', justifyContent: 'center' } }, started, going));
  const ctx = v7.big(`${S.context_engineering}`, `of ${D.corpus_n.toLocaleString('en-US')} ads say “context engineering”`);
  const sem = o.link ? v7.big(`${Y.ai[0] + Y.other[0]}`, 'name a semantic layer', C.plum) : v7.big(`${S.ai[0] + S.other[0]}`, 'say “semantic layer” or “semantic model”', C.plum);
  const link = v7.fade(h('div', { style: { display: 'flex', flexDirection: 'column', gap: '1.5vh', alignItems: 'flex-start' } },
    h('div', { class: 'adcard', style: { maxWidth: '62vw' } }, h('div', { style: { fontSize: 'clamp(15px,1.6vw,26px)', lineHeight: 1.35, fontStyle: 'italic' } }, `“${D.quotes.multiverse}”`)),
    h('div', { class: 'adlab' }, 'Multiverse · analytics engineer ad')));
  const ai = v7.fade(h('div', { style: { fontSize: 'clamp(16px,1.8vw,28px)', lineHeight: 1.35 } },
    h('b', {}, `${rows.length} ads ask for AI. ${vague} only in words like: `), h('span', { style: { fontStyle: 'italic' } }, `“${D.quotes.vague}”`)));
  const line = v7.line('Ads describe the team we have. ', 'Not the one we are building.'), older = v7.line('Same work. ', 'An older name.');
  // one screen at a time, each filled click by click: the story, then the counts, then (with o.link) the vague ask and the claim on their own
  const story = o.story !== false, counts = o.link ? [[ctx, sem, link, older], ...(o.vague === false ? [] : [[ai, line]])] : [[ctx, sem, ai, line]];
  const screens = [...(story ? [[card]] : []), ...counts], all = screens.flat();
  stage.append(h('div', { class: 'col', style: { gap: '3vh' } }, ...all));
  const at = (screen, n, pause = 500) => async () => {
    all.forEach(el => { const on = screen.includes(el); el.style.display = on ? (el === ai || el === line || el === older ? '' : 'flex') : 'none'; v7.show(el, on && screen.indexOf(el) < n); });
    await wait(Anim.fast ? 0 : pause); };
  return [
    ...(story ? [async () => { v7.show(started, 1); v7.show(going, 0); await at([card], 1)(); }, async () => { v7.show(going, 1); await at([card], 1)(); }] : []),
    ...counts.flatMap((screen, i) => screen.map((_, k) => k + 1).filter(n => i > 0 || n >= 2).map(n => at(screen, n)))
  ];
}

/* what the ads leave out, then pay where the law asks for it against where it doesn't */
function buildDisclose(stage) {
  const box = h('div', {}), P = D.benefits.pay, EU = ['UK & Ireland', 'France', 'DACH', 'Benelux', 'Southern Europe', 'CEE/Baltics', 'Nordics'];
  const f = buildMissing(box, { line: '' });
  const eu = EU.reduce((a, g) => [a[0] + P[g].k, a[1] + P[g].n], [0, 0]), pct = ([k, n]) => Math.round(100 * k / n);
  const pay = v7.fade(h('div', { style: { display: 'flex', gap: '4vw', alignItems: 'baseline', justifyContent: 'center' } },
    h('div', { style: { fontSize: 'clamp(17px,2vw,30px)', fontWeight: 700 } }, 'Pay in the ad: ', h('span', { style: { color: C.coral } }, `US ${Math.round(P.US.pct)}%`), ', where several states require it. ',
      h('span', { style: { color: C.ink2 } }, `Europe ${pct(eu)}%.`))));
  stage.append(h('div', { class: 'col', style: { gap: '1vh' } }, box, pay));
  return [f[0], async () => { v7.show(pay, 0); await f[1](); }, async () => { v7.show(pay, 1); await wait(Anim.fast ? 0 : 500); }];
}

/* the junior door: the level pyramid, then the senior ask to mentor, then the question it leaves; o.teach adds that junior ads rarely say who will teach, o.line = [plain, em] replaces the question */
function buildDoors(stage, o = {}) {
  const box = h('div', {}), f = buildPipeline(box), [mk, mn] = D.mentoring.senior_asks_mentor, [gk, gn] = D.mentoring.junior_names_guide;
  const third = Math.round(3 * mk / mn) === 1 ? 'A third' : `${Math.round(3 * mk / mn)} in 3`, gap = Math.round(4 * (gn - gk) / gn);
  const ask = v7.fade(h('div', { style: { fontSize: 'clamp(17px,2vw,30px)', fontWeight: 700, textAlign: 'center' } },
    o.teach ? [h('div', {}, `${third} of senior ads ask you to mentor.`), h('div', { style: { color: C.ink2 } }, `${gap} in 4 junior ads don’t say who will teach.`)] : `${third} of senior ads ask you to mentor.`));
  const line = v7.line(...(o.line || ['', 'Mentor whom?']));
  stage.append(h('div', { class: 'col', style: { gap: '1.5vh' } }, box, ask, line));
  return [async () => { v7.show(ask, 0); v7.show(line, 0); await f[0](); }, ...v7.steps([ask, line], [[1, 0], [1, 1]])];
}

/* the close: the record goes on, then what to write, then who to make room for; o.noun names the document in the last line */
function buildClose(stage, o = {}) {
  // one size and face for all three lines; colour alone marks the lead-in (grey) and the punchline (coral)
  const p = (col, ...text) => v7.fade(h('div', { style: { fontSize: 'clamp(20px,2.6vw,40px)', fontWeight: 700, color: col } }, ...text));
  const a = p(C.ink2, 'This is snapshot one. I will keep reading.'), b = p(C.ink, 'Write down what you expect. Write down who will teach.');
  const line = p(C.ink, 'Make room for juniors. ', h('span', { style: { color: C.coral } }, `Be intentional about the ${o.noun || 'ad'}.`));
  stage.append(h('div', { class: 'col', style: { gap: '5vh', justifyContent: 'center' } }, a, b, line));
  return v7.steps([a, b, line], [[1, 0, 0], [1, 1, 0], [1, 1, 1]], 600);
}

/* for questions: the findings that held up when tested, one card each */
/* o.title === false drops the heading, o.p adds each finding's test result under its card, o.n shows every card as percentages with the size of each group, o.qrTop puts the LinkedIn code above the cards */
function buildAskMe(stage, o = {}) {
  const S = o.layer ? D.semantics.layer.senior : D.semantics.senior, L = D.stats.levels.mid, DL = D.junior.degree_by_level, FR = D.stats2.juniors.france_bac_checked, B = D.stats2.benefits_summary, P = D.benefits.pay;
  const pct = ([k, n]) => Math.round(100 * k / n), men = D.ladder.core['Mentoring / coaching / code review'];
  const others = ['mid', 'senior', 'lead+'].reduce((a, lv) => [a[0] + DL[lv][0], a[1] + DL[lv][1]], [0, 0]);
  const cards = [
    [`${pct(S.ai)}% vs ${pct(S.other)}%`, 'Senior ads that ask for AI name a semantic layer more often than other senior ads.'],
    [`${pct(L.dbt)}% vs ${pct(L.pbi)}%`, 'At mid level, dbt ads ask you to define, own or lead more often than Power BI ads.'],
    [`${Math.round(men[2])}% vs ${Math.round(men[1])}%`, 'Senior ads ask you to mentor, coach or review code more often than mid-level ads.'],
    [`${pct(DL.junior)}% vs ${pct(others)}%`, 'Junior ads mention a degree more often than ads at any other level.'],
    [`${FR.fr[0]} of ${FR.fr[1]}`, `French junior ads ask for a master’s degree. Elsewhere, ${FR.rest[0]} of ${FR.rest[1]} junior ads do.`],
    [`${B.differ_q01} of ${B.tags}`, `Benefit types differ by region. ${Math.round(P.US.pct)}% of US ads give the pay.`]
  ];
  const mentor = D.stats2.ladder.tests.find(x => x.item === 'Mentoring / coaching / code review' && x.step === 'mid to senior');
  const fmt = n => n.toLocaleString('en-US'), regionAds = Object.values(P).reduce((a, r) => a + r.n, 0);
  if (o.n) {   // every card as percentages, from the same counts the tests use
    cards[2][0] = `${pct(mentor.kb)}% vs ${pct(mentor.ka)}%`;
    cards[4] = [`${pct(FR.fr)}% vs ${pct(FR.rest)}%`, `French junior ads ask for a master’s degree more often than junior ads elsewhere.`];
    cards[5] = [`${Math.round(100 * B.differ_q01 / B.tags)}%`, `of benefit types differ by region. ${Math.round(P.US.pct)}% of US ads give the pay.`];
  }
  const sizes = [`n = ${fmt(S.ai[1])} vs ${fmt(S.other[1])}`, `n = ${fmt(L.dbt[1])} vs ${fmt(L.pbi[1])}`, `n = ${fmt(mentor.kb[1])} vs ${fmt(mentor.ka[1])}`,
    `n = ${fmt(DL.junior[1])} vs ${fmt(others[1])}`, `n = ${fmt(FR.fr[1])} vs ${fmt(FR.rest[1])}`, `n = ${B.tags} types, ${fmt(regionAds)} ads`];
  // the test behind each card, in card order: a Cochran-Mantel-Haenszel test within level and length, Fisher tests, and for benefits the largest corrected q of the types that differ
  const sup = n => String(n).replace(/./g, c => '⁰¹²³⁴⁵⁶⁷⁸⁹⁻'['0123456789-'.indexOf(c)]);
  const sci = (label, v, sign = '=') => { const [m, e] = v.toExponential(0).split('e'); return `${label.replace(/ /g, '\u00a0')}\u00a0${sign}\u00a0${m}\u00a0×\u00a010${sup(+e)}`; };
  const maxQ = Math.max(...D.stats2.benefits.filter(x => x.q < .01).map(x => x.q));
  const tests = [sci('p', S.p), sci('p', L.fisher_p), sci('p', mentor.holm), sci('p', D.junior.degree_p), sci('p', FR.fisher_p), sci('each q', maxQ, '≤')];
  const cardEls = cards.map(([n, text], i) => h('div', { style: { background: C.paper, border: `1px solid ${C.line}`, borderRadius: '14px', padding: '1.6vh 1.2vw' } },
    h('div', { style: { fontSize: 'clamp(22px,2.6vw,40px)', fontWeight: 700, color: C.coral, lineHeight: 1.1 } }, n),
    h('div', { style: { fontSize: 'clamp(13px,1.3vw,20px)', color: C.ink2, marginTop: '.8vh' } }, text),
    o.p || o.n ? h('div', { style: { fontSize: 'clamp(12px,1.1vw,17px)', color: C.mute, marginTop: '.8vh' } }, [o.n ? sizes[i] : '', o.p ? tests[i] : ''].filter(Boolean).join(' · ')) : []));
  // o.connect adds a QR code to the speaker's LinkedIn profile under the cards
  const Q = QR_LINKEDIN, connect = o.connect ? h('a', { href: Q.url, target: '_blank', style: { display: 'flex', alignItems: 'center', gap: '1.4vw', textDecoration: 'none', color: C.ink } },
    h('div', { style: { width: 'clamp(70px,9vw,130px)', flex: 'none' }, html: v7.qr(Q) }),
    h('div', {}, h('div', { style: { fontSize: 'clamp(16px,1.8vw,28px)', fontWeight: 700 } }, 'Connect with me on LinkedIn'),
      h('div', { style: { fontSize: 'clamp(13px,1.3vw,20px)', color: C.ink2, marginTop: '.4vh' } }, `Jeremy Chia · ${Q.url.replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, '')}`))) : [];
  const title = o.title === false ? [] : h('div', { style: { fontSize: 'clamp(20px,2.4vw,36px)', fontWeight: 700 } }, 'These findings held up ', h('span', { style: { color: C.coral } }, 'when tested.'));
  const grid = h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1.4vw' } }, ...cardEls);
  stage.append(h('div', { class: 'col' }, ...(o.qrTop ? [connect, title, grid] : [title, grid, connect])));
  return [async () => { await wait(Anim.fast ? 0 : 300); }];
}
