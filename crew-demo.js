// Before-and-after scenes for the Dispatcher, Coach and Toolsmith sections.
(() => {
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (root, sel) => root.querySelector(sel);
const $$ = (root, sel) => [...root.querySelectorAll(sel)];
const tpl = document.getElementById('crew-sources');
for (const slot of document.querySelectorAll('slot-sources')) slot.replaceWith(tpl.content.cloneNode(true));

// Each scene loops while it is on screen and stops when it scrolls away.
class Scene {
  constructor(el, script) { this.el = el; this.script = script; this.run = 0; this.on = false; }
  start() {
    if (this.on) return;
    this.on = true;
    const run = ++this.run;
    (async () => {
      while (this.on && run === this.run) {
        try { await this.script(this); await this.wait(2600); } catch (e) { if (e !== 'stop') console.error(e); break; }
      }
    })();
  }
  stop() { this.on = false; this.run++; }
  wait(ms) {
    const run = this.run;
    return new Promise((ok, no) => setTimeout(() => (this.on && run === this.run ? ok() : no('stop')), reduced ? Math.min(ms, 120) : ms));
  }
  // A message moves from one element to another inside its panel.
  async fly(panel, from, to, html, cls = '', ms = 900) {
    const s = panel.getBoundingClientRect(), a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
    const t = document.createElement('div');
    t.className = 'token ' + cls; t.innerHTML = html; panel.appendChild(t);
    const w = t.offsetWidth, h = t.offsetHeight;
    const x0 = a.left - s.left + a.width / 2 - w / 2, y0 = a.top - s.top + a.height / 2 - h / 2;
    const x1 = b.left - s.left + b.width / 2 - w / 2, y1 = b.top - s.top + b.height / 2 - h / 2;
    const anim = t.animate([
      {transform: `translate(${x0}px,${y0}px) scale(.6)`, opacity: 0},
      {transform: `translate(${x0}px,${y0}px) scale(1)`, opacity: 1, offset: .15},
      {transform: `translate(${x1}px,${y1}px) scale(1)`, opacity: 1, offset: .85},
      {transform: `translate(${x1}px,${y1}px) scale(.6)`, opacity: 0},
    ], {duration: reduced ? 1 : ms, easing: 'cubic-bezier(.55,0,.3,1)'});
    try { await anim.finished; } finally { t.remove(); }
    if (!this.on) throw 'stop';
  }
}
const show = el => requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('show')));
const line = (term, text, cls = '') => { const d = document.createElement('div'); d.className = 'ln ' + cls; d.textContent = text; term.appendChild(d); show(d); return d; };
const clear = term => $$(term, '.ln').forEach(l => l.remove());
const cap = (panel, html) => { $(panel, '[data-cap]').innerHTML = html; };
const sides = el => [$(el, '[data-side="before"]'), $(el, '[data-side="after"]')];

// The same four messages arrive on both sides.
const MESSAGES = [
  ['ticket', 'Export dropped 64 accounts', 'new', 'New request'],
  ['teams', 'Here is the failing log', 'detail', 'Detail'],
  ['meet', 'Maybe rework retries too?', 'discussion', 'Discussion'],
  ['teams', 'Skip retries, ship today', 'decided', 'Decided'],
];

const scenes = {};
scenes.dispatcher = el => new Scene(el, async s => {
  const [B, A] = sides(el);
  const before = async () => {
    const term = $(B, '[data-term]'), you = $(B, '[data-you]'), count = $(B, '[data-count]'), status = $(B, '[data-status]');
    clear(term); count.textContent = '0'; status.textContent = 'new session'; status.classList.remove('warn');
    you.classList.remove('busy'); you.innerHTML = 'You<small>copy · paste</small>';
    cap(B, 'You read every channel and paste each message in.');
    let n = 0;
    for (const [src, text, kind] of MESSAGES) {
      const from = $(B, `[data-src="${src}"]`);
      from.classList.add('ping');
      await s.fly(B, from, you, text);
      from.classList.remove('ping');
      you.classList.add('busy');
      await s.fly(B, you, term, 'paste: ' + text, 'discussion', 750);
      line(term, '> ' + text, 'paste');
      count.textContent = ++n;
      if (kind === 'discussion') {
        line(term, '  reworking retry logic …', 'bad');
        cap(B, '<b>An idea from a meeting reaches the agent as an instruction.</b>');
      }
      await s.wait(300);
    }
    line(term, '? Staging or production for the backfill?', 'ask');
    status.textContent = 'waiting for you'; status.classList.add('warn');
    you.classList.remove('busy'); you.innerHTML = 'You<small>in a meeting</small>';
    cap(B, 'Then the agent waits until you are back.');
  };
  const after = async () => {
    const hub = $(A, '[data-hub]'), badge = $(A, '[data-badge]'), thread = $(A, '[data-thread]'), items = $(A, '[data-items]'), held = $(A, '[data-helditems]');
    items.innerHTML = ''; held.innerHTML = ''; thread.classList.add('ghost'); badge.className = 'badge';
    const add = (box, html) => { const d = document.createElement('div'); d.className = 'item'; d.innerHTML = html; box.appendChild(d); show(d); return d; };
    cap(A, 'Each message is read in its conversation and labelled.');
    let idea;
    for (const [src, text, kind, label] of MESSAGES) {
      const from = $(A, `[data-src="${src}"]`);
      from.classList.add('ping');
      await s.fly(A, from, hub, text);
      from.classList.remove('ping');
      badge.textContent = label; badge.className = 'badge lab ' + kind + ' show';
      await s.wait(600);
      badge.classList.remove('show');
      if (kind === 'discussion') {
        await s.fly(A, hub, $(A, '[data-held]'), text, kind, 750);
        idea = add(held, `<span class="lab discussion">Discussion</span>${text}`);
        cap(A, '<b>The open idea is held</b>, so the agent keeps working on the fix.');
      } else {
        await s.fly(A, hub, thread, text, kind, 750);
        thread.classList.remove('ghost');
        add(items, `<span class="lab ${kind}">${label}</span>${text}`);
        if (kind === 'decided' && idea) { idea.classList.add('settled'); cap(A, 'The decision reaches the agent and settles the idea. <b>Nothing was pasted.</b>'); }
      }
      await s.wait(300);
    }
  };
  await Promise.all([before(), after()]);
  await s.wait(3200);
});

scenes.coach = el => new Scene(el, async s => {
  const [B, A] = sides(el);
  const before = async () => {
    const term = $(B, '[data-term]'), bubble = $(B, '[data-bubble]');
    clear(term); bubble.classList.remove('show');
    cap(B, 'The agent works through the fix.');
    for (const t of ['read src/export/accounts.ts', 'bash npm test', 'edit src/export/accounts.ts']) { line(term, '$ ' + t); await s.wait(700); }
    await s.wait(1300);
    line(term, '$ bash npm test   ✓ no new test added');
    cap(B, 'Deep in the run, <b>it forgets the team\'s rules</b>.');
    await s.wait(1500);
    line(term, '$ git push origin main   ✓ pushed', 'bad');
    await s.wait(1600);
    bubble.classList.add('show');
    cap(B, 'You catch it in review and repeat the same correction.');
  };
  const after = async () => {
    const term = $(A, '[data-term]'), n1 = $(A, '[data-n1]'), n2 = $(A, '[data-n2]');
    clear(term); n1.classList.remove('show'); n2.classList.remove('show');
    cap(A, 'The same run, with a second model watching.');
    for (const t of ['read src/export/accounts.ts', 'bash npm test', 'edit src/export/accounts.ts']) { line(term, '$ ' + t); await s.wait(700); }
    n1.classList.add('show');
    cap(A, 'The Coach brings up your lesson at the right moment.');
    await s.wait(1300);
    line(term, '$ edit test/export.test.ts   ✓ followed', 'ok');
    await s.wait(1500);
    const bad = line(term, '$ git push origin main', 'bad');
    await s.wait(600);
    n2.classList.add('show');
    cap(A, 'Before a risky call, it checks your rules.');
    await s.wait(1000);
    bad.classList.add('struck');
    line(term, '$ git push origin staging   ✓', 'ok');
    cap(A, '<b>Nothing for you to repeat.</b> Every note is logged as followed or not.');
  };
  await Promise.all([before(), after()]);
  await s.wait(3600);
});

scenes.toolsmith = el => new Scene(el, async s => {
  const [B, A] = sides(el);
  const reset = panel => {
    $(panel, '[data-runs]').classList.remove('squash');
    $$(panel, '[data-runs] .steps').forEach(r => { r.classList.remove('same'); r.innerHTML = '<i></i>'.repeat(18); });
    $(panel, '[data-total]').textContent = '0';
  };
  const fill = async (row, total, start) => {
    let n = start;
    for (const cell of $$(row, 'i')) { cell.classList.add('on'); total.textContent = ++n; await s.wait(40); }
    return n;
  };
  const before = async () => {
    reset(B);
    const total = $(B, '[data-total]');
    total.classList.remove('good');
    cap(B, 'Each session works the same routine out again.');
    let n = 0;
    for (const row of $$(B, '[data-runs] .steps')) { n = await fill(row, total, n); await s.wait(500); }
    cap(B, '<b>72 steps</b> over four runs, and the tokens for each one.');
  };
  const after = async () => {
    reset(A);
    const total = $(A, '[data-total]'), propose = $(A, '[data-propose]'), approve = $(A, '[data-approve]'), command = $(A, '[data-cmd]'), next = $(A, '[data-next]');
    total.classList.add('good');
    propose.classList.remove('show'); command.classList.remove('show'); approve.classList.remove('tap');
    next.style.opacity = 0; $(next, 'i').classList.remove('on');
    cap(A, 'The same three sessions.');
    let n = 0;
    const rows = $$(A, '[data-runs] .steps');
    for (const row of rows) { n = await fill(row, total, n); await s.wait(500); }
    rows.forEach(r => r.classList.add('same'));
    cap(A, 'The Toolsmith spots the repeat and proposes a command.');
    propose.classList.add('show');
    await s.wait(1200);
    approve.classList.add('tap');
    await s.wait(600);
    propose.classList.remove('show');
    $(A, '[data-runs]').classList.add('squash');
    command.classList.add('show');
    await s.wait(700);
    next.style.opacity = 1; $(next, 'i').classList.add('on');
    total.textContent = n + 1;
    cap(A, '<b>Next Monday it takes one step.</b>');
  };
  await Promise.all([before(), after()]);
  await s.wait(3600);
});



// Start a scene when most of it is on screen, and stop it when it scrolls away.
const live = new Map();
for (const el of document.querySelectorAll('[data-scene]')) live.set(el, scenes[el.dataset.scene](el));
const io = new IntersectionObserver(entries => {
  for (const e of entries) {
    const scene = live.get(e.target);
    if (e.isIntersecting && (e.intersectionRatio >= 0.45 || e.intersectionRect.height >= innerHeight * 0.5)) scene.start();
    else if (!e.isIntersecting || e.intersectionRatio < 0.12) scene.stop();
  }
}, {threshold: [0, 0.12, 0.3, 0.45, 0.6]});
live.forEach((_, el) => io.observe(el));
})();
