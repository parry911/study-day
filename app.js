/* VIEW holds the saved copy when the page is opened only to look (#see) */
let VIEW = null;
const $ = q => document.querySelector(q), LS = localStorage, KEY = 'sd:', load = (k, d) => { if (VIEW) return k in VIEW ? JSON.parse(JSON.stringify(VIEW[k])) : d; try { return JSON.parse(LS.getItem(KEY + k)) || d; } catch (e) { return d; } }, put = (k, v) => { if (VIEW) return; try { LS.setItem(KEY + k, JSON.stringify(v)); } catch (e) { toast('The tablet could not save this. Free some space on it.'); } };
const pad = n => String(n).padStart(2, '0'), iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()), at0 = s => { const [y, m, d] = s.split('-'); return new Date(+y, m - 1, +d); };
/* a day ends at 4 in the morning */
const today = () => iso(new Date(Date.now() - 4 * 36e5)), mins0 = () => (Date.now() - at0(S.date)) / 6e4;
const el = (t, a = {}, ...c) => { const x = document.createElement(t); for (const k in a) k === 'on' ? x.addEventListener('click', a.on) : a[k] === true ? x.setAttribute(k, '') : a[k] !== false && a[k] != null && x.setAttribute(k, a[k]); x.append(...c.filter(z => z != null)); return x; };
const B = (t, on, c) => el('button', { type: 'button', class: c, on }, t), clone = o => JSON.parse(JSON.stringify(o));
let S, tab = 'now', open = null, tests = load('tests', []), toastT, audio, lock, inst = null, sig = '', seen = load('seen', 0);

/* ---------- the day in the tablet's memory ---------- */
const save = (mark = 1) => { if (mark) S.at = Date.now(); put('day:' + S.date, S); if (mark) dirty(monthOf(S.date)); };
const setTests = L => { if (VIEW) return looking(); tests = L.sort((a, b) => a.d < b.d ? -1 : 1); put('tests', tests); put('testsAt', Date.now()); dirty('tests.json'); };
const looking = () => { toast('You can only look here.'); return true; }, firstDay = () => VIEW ? VIEW.first || S.date : LS.getItem(KEY + 'first') || S.date;
/* a block left running or paused is closed at its end, so forgotten hours never count */
function close1(D, now) { const x = cur(D); if (D.st !== 'wait' && x && now >= x.e + 15) { finish(D, now, x.e); x.auto = 1; return x; } return null; }
function boot() {
  const d = today(); S = load('day:' + d, null) || newDay(d); LS.setItem(KEY + 'first', LS.getItem(KEY + 'first') || d);
  const p = at0(d); p.setDate(p.getDate() - 1); const y = load('day:' + iso(p), null); if (y && y.st !== 'wait' && close1(y, 99999)) { y.at = Date.now(); put('day:' + y.date, y); dirty(monthOf(y.date)); }
  save(close1(S, mins0()) ? 1 : 0); draw();
}
/* does something to the day, says what changed and offers to take it back */
function act(f, quiet) {
  if (VIEW) return looking();
  const was = clone(S), now = mins0(), said = f(now); if (said == null || said === false) { S = was; return false; }
  const own = typeof said === 'string' ? said : '', more = changes(was, S, S.cur).filter(c => !own.toLowerCase().includes(c.split(' is ')[0].toLowerCase())), same = JSON.stringify(was) === JSON.stringify(S), t = [own, ...more].filter(Boolean).join('. '); open = null; save(); draw(); if (t && !quiet) toast(t.replace(/\bLunch\b/g, 'Fruit and rest') + (/[.?!]$/.test(t) ? '' : '.'), same ? null : was); return true;
}
function toast(t, back) {
  const T = $('#toast'); T.replaceChildren(el('span', {}, t)); if (back) T.append(B('Undo', () => { S = back; T.hidden = true; save(); draw(); })); T.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => T.hidden = true, 9000);
}

/* ---------- sound, and a screen that stays on while the clock runs ---------- */
addEventListener('pointerdown', () => { try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state !== 'running') audio.resume(); } catch (e) {} });
function ring() { try { if (!audio || audio.state !== 'running') return; for (let i = 0; i < 2; i++) [[659, 0], [880, .3], [1319, .6]].forEach(([f, d]) => { const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + d + i * 2.6; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.3, t + .02); g.gain.exponentialRampToValueAtTime(.0005, t + 2); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 2.1); }); } catch (e) {} }
async function awake() { try { const want = S.st === 'run' && !document.hidden; if (want && !lock && navigator.wakeLock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => lock = null); } else if (!want && lock) { const l = lock; lock = null; l.release(); } } catch (e) {} }

/* ---------- the three pages ---------- */
const capped = now => S.st === 'run' ? Math.min(now, Math.max(S.from, cur(S).e)) : now, sum = () => total(S, capped(mins0()));
const tapStart = () => act(now => start(S, now) || null), tapPause = () => act(now => pause(S, now) || null), tapFinish = () => act(now => { const x = finish(S, now, Math.min(now, Math.max(cur(S).e, S.from))); return x && x.n + ' finished, ' + dur(x.got); });
function pageNow(now) {
  const P = $('#panel'); P.className = '';
  if (!seen) {
    const L = [el('div', { class: 'head' }, 'How it works'), el('ol', {}, el('li', {}, 'Tap Start when you sit down to study.'), el('li', {}, 'Tap Pause when you get up.'), el('li', {}, 'At night, look at your hours. Each hour lights a lamp on the way to the top.')), el('div', { class: 'bs' }, B('Let’s begin', () => { seen = 1; put('seen', 1); draw(); }, 'go'))];
    if (inst) L.push(B('Put it on my home screen', install, 'wide')); P.replaceChildren(...L); return;
  }
  const x = next(S);
  if (!x) return P.replaceChildren(el('div', { class: 'head' }, S.items.some(y => y.miss) ? 'No more blocks today' : 'All blocks are done'), el('p', { id: 'clock', class: 'words' }, 'You studied ' + dur(sum())), el('p', { id: 'sub' }, 'Tomorrow starts at 8:00.'));
  const over = S.st !== 'wait' && now >= x.e, late = S.st === 'wait' && now > x.b + 5, w = Math.ceil(x.b - now), head = el('div', { class: 'head' }, x.n, el('span', {}, tm(x.b) + ' to ' + tm(x.e)));
  if (S.st === 'wait') {
    const on = S.items.find(y => !isStudy(y) && y.b <= now && y.e > now), last = S.items.filter(y => y.auto && now - y.e < 90).pop(), g = S.items.find(y => y.id === 'gym'); P.className = late ? 'late' : '';
    P.replaceChildren(head, el('p', { id: 'clock', class: 'words' }, late ? 'It was to start at ' + tm(x.b) : w > 1 ? 'Starts in ' + dur(w) : 'Time to start'),
      el('p', { id: 'sub' }, last ? last.n + ' closed by itself at ' + tm(last.e) + '.' : late ? 'Start now and the rest of your day moves later.' : on && w > 1 ? on.n + ' till ' + tm(on.e) + '.' : w > 20 ? 'Come back then and tap Start.' : 'Sit down, then tap Start.'),
      el('div', { class: 'bs' }, B(late ? 'Start now' : w > 20 ? 'Start early' : 'Start', tapStart, w > 20 ? 'soft' : 'go'), late ? B('Skip it', () => act(() => { x.miss = 1; return x.n + ' is left out'; })) : null));
    if (g && !S.gym && g.b > now && !VIEW) P.append(el('div', { class: 'ask' }, el('span', {}, 'Gym today at ' + tm(g.b) + '?'), B('Yes', () => { S.gym = 'yes'; save(); draw(); }), B('No', () => act(t => noGym(S, t)))));
    return;
  }
  if (over) return P.replaceChildren(head, el('p', { id: 'clock', class: 'words' }, x.n + ' is over'), el('p', { id: 'sub' }, 'You studied ' + dur(ran(S, capped(now))) + ' in it.'), el('div', { class: 'bs' }, B('Finish', tapFinish, 'go'), B('15 more minutes', () => act(t => { x.e = up5(t + 15); delete S.rang; push(S, x, t); if (S.st === 'pause') start(S, t); return x.n + ' goes on till ' + tm(x.e); }))));
  const after = S.items.find(y => !y.done && !y.miss && y !== x && y.b >= x.e - 1); P.className = S.st === 'pause' ? 'paused' : '';
  P.replaceChildren(head, el('p', { id: 'clock' }), el('p', { id: 'sub' }, S.st === 'pause' ? 'Paused. This time is not counted.' : after ? 'Next is ' + after.n.toLowerCase() + ' at ' + tm(after.b) + '.' : 'This is the last one today.'),
    el('div', { class: 'bs' }, S.st === 'run' ? B('Pause', tapPause, 'go') : B('Start again', tapStart, 'go'), B('Finish', tapFinish))); clock();
}
function clock() { const c = $('#clock'); if (c && S.st !== 'wait' && !c.className) { const s = Math.floor(ran(S, mins0()) * 60 + 1e-6); c.textContent = Math.floor(s / 3600) + ':' + pad(Math.floor(s / 60) % 60) + ':' + pad(s % 60); } }

function pageDay(now) {
  const P = $('#panel'), c = cur(S); P.className = '';
  const rows = S.items.map(x => {
    const st = isStudy(x), here = x === c, past = !here && (x.done || x.miss || !st && x.e <= now), can = here || !past || st, r = here ? 'now' : x.done ? dur(x.got) : x.miss ? 'left out' : st ? dur(x.e - x.b) : '';
    const li = el('li', {}, el('button', { type: 'button', class: 'row ' + (st ? 'st' : 'meal') + (here ? ' here' : x.done ? ' past' : x.miss ? ' miss' : past ? ' over' : ''), 'aria-expanded': can ? String(open === x.id) : null, on: () => { open = can && open !== x.id ? x.id : null; draw(); } }, el('span', { class: 't' }, tm(x.b)), el('b', {}, x.n), el('span', { class: 'r' }, r)));
    if (can && open === x.id) li.append(el('div', { class: 'opts' }, ...(here ? [['End 15 min earlier', { op: 'till', id: x.id, at: x.e - 15 }], ['End 15 min later', { op: 'till', id: x.id, at: x.e + 15 }]] : past ? [x.got >= 15 ? ['15 min less', { op: 'got', id: x.id, by: -15 }] : null, ['15 min more', { op: 'got', id: x.id, by: 15 }]] : st && x.b < now - 5 ? [['I studied this', { op: 'log', t: x.b, e: Math.min(x.e, Math.floor(now)) }], ['Not today', { op: 'off', id: x.id }]] : [['15 min earlier', { op: 'move', id: x.id, at: x.b - 15 }], ['15 min later', { op: 'move', id: x.id, at: x.b + 15 }], ['Not today', { op: 'off', id: x.id }]]).filter(Boolean).map(([t, o]) => B(t, () => { const k = open; if (!act(n => doOne(S, o, n))) toast('There is no room for that.'); else if (o.op !== 'off') { open = k; draw(); } }))));
    return li; });
  rows.push(el('li', {}, el('div', { class: 'row meal' }, el('span', { class: 't' }, tm(S.lights)), el('b', {}, 'Sleep'))));
  const f = el('form', {}, el('input', { type: 'text', 'aria-label': 'Type a change to your day', placeholder: 'Or type it, like gym at 5', autocomplete: 'off', enterkeyhint: 'done' }), el('button', {}, 'Change'));
  f.addEventListener('submit', e => { e.preventDefault(); const t = f[0].value.trim(); if (t) change(t, f[0]); }); const old = $('#rows'), y = old ? old.scrollTop : 0, L = el('ul', { id: 'rows' }, ...rows); P.replaceChildren(L, f); L.scrollTop = y;
}
/* a typed change: Perry's reader makes commands of it, and each one is carried out here */
function change(text, box) {
  let q = text.replace(/^(.+?)\s+(?:nahi|nahin|nhi|cancel)\b.*$/i, 'no $1').replace(/^aaj\s+/i, ''); const g = /^(?:no|skip|cancel) (?:the )?gym/i.test(q);
  const ok = act(now => { const L = g ? [{ op: 'off', id: 'gym' }] : read(q, view(S, now)); if (!L || !L.length) return null; const out = []; for (const o of L) { const r = doOne(S, o, now); if (r == null) return null; out.push(r); } return out.join('. '); });
  if (ok) { box.value = ''; box.blur(); return; } const U = load('unknown', []); U.push({ d: S.date, t: text }); put('unknown', U.slice(-60)); toast('I don’t know that one yet. Try: gym at 5, no gym, block 3 at 2:30, sleep at 11:30.');
}

const lastDays = n => { const out = [], first = firstDay(); for (let i = n - 1; i >= 0; i--) { const d = at0(S.date); d.setDate(d.getDate() - i); const k = iso(d), D = i ? load('day:' + k, null) : S; out.push({ k, d, name: i ? d.toLocaleDateString('en-GB', { weekday: 'short' }) : 'Today', m: i ? D ? D.items.reduce((s, x) => s + (x.got || 0), 0) : k < first ? null : 0 : sum() }); } return out; };
const nice = d => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }), left = d => Math.round((at0(d) - at0(S.date)) / 864e5), inDays = n => n === 0 ? 'today' : n === 1 ? 'tomorrow' : n + ' days';
function pageWeek() {
  const P = $('#panel'), D = lastDays(7), full = D.slice(0, 6).filter(x => x.m != null), av = full.length ? full.reduce((s, x) => s + x.m, 0) / full.length : 0; P.className = '';
  const f = el('form', { class: 'test' }, el('input', { type: 'text', 'aria-label': 'Name of the test', placeholder: 'Add a test', autocomplete: 'off', required: true, maxlength: 40 }), el('input', { type: 'date', 'aria-label': 'Date of the test', required: true, min: S.date }), el('button', {}, 'Save'));
  f.addEventListener('submit', e => { e.preventDefault(); setTests([...tests, { n: f[0].value.trim(), d: f[1].value }]); draw(); });
  const ahead = tests.filter(t => t.d >= S.date);
  P.replaceChildren(el('div', { class: 'head' }, full.length ? 'About ' + dur(Math.round(av / 5) * 5) + ' a day' : 'Your week starts today'),
    el('div', { class: 'week', role: 'img', 'aria-label': D.map(x => x.name + ' ' + (x.m == null ? 'nothing yet' : dur(x.m))).join(', ') }, ...D.map(x => el('div', {}, el('em', {}, x.m == null ? '' : String(Math.round(x.m / 6) / 10)), el('i', { class: x.m ? null : 'none', style: 'height:' + (x.m ? Math.max(2, Math.min(100, x.m / GOAL * 100)) : 0) + '%' })))),
    el('div', { class: 'days', 'aria-hidden': 'true' }, ...D.map(x => el('span', {}, x.name))),
    el('div', { class: 'h2' }, 'Tests'), ahead.length ? el('ul', {}, ...ahead.map(t => { const k = t.n + t.d; return el('li', {}, el('button', { type: 'button', class: 'row st', 'aria-expanded': String(open === k), on: () => { open = open === k ? null : k; draw(); } }, el('b', {}, t.n), el('span', { class: 'r' }, nice(at0(t.d)) + ', ' + inDays(left(t.d)))), open === k ? el('div', { class: 'opts' }, B('Remove this test', () => { setTests(tests.filter(z => z !== t)); open = null; draw(); })) : null); })) : el('p', { id: 'sub' }, 'Write a name, pick the date, and tap Save.'), f,
    ...(VIEW ? [] : [B('Send my hours to Perry', send, 'wide')]), ...(key() ? [el('p', { class: 'note' }, backupLine())] : []), ...(inst && !VIEW ? [B('Put it on my home screen', install, 'wide')] : []));
}
async function send() {
  const D = lastDays(7).filter(x => x.m != null), U = load('unknown', []), av = D.slice(0, -1), t = 'My study hours\n' + D.map(x => x.d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) + ': ' + dur(x.m)).join('\n') + (av.length ? '\nAverage: ' + dur(av.reduce((s, x) => s + x.m, 0) / av.length) + ' a day' : '') + (U.length ? '\n\nThe page did not understand:\n' + [...new Set(U.map(x => x.t))].slice(-10).join('\n') : '');
  try { if (navigator.share) return await navigator.share({ text: t }); } catch (e) { if (e.name === 'AbortError') return; } window.open('https://wa.me/?text=' + encodeURIComponent(t), '_blank', 'noopener');
}
async function install() { if (!inst) return; const i = inst; inst = null; i.prompt(); try { await i.userChoice; } catch (e) {} draw(); }
addEventListener('beforeinstallprompt', e => { e.preventDefault(); inst = e; if (!document.activeElement || document.activeElement.tagName !== 'INPUT') draw(); });

/* ---------- the mountain: a lamp for every hour, gold at eight ---------- */
const road = $('#road'), LEN = road.getTotalLength(); $('#lit').setAttribute('d', road.getAttribute('d')); $('#lit').style.strokeDasharray = LEN + ' ' + LEN; $('#lit').style.strokeDashoffset = LEN;
for (let i = 1; i <= 8; i++) { const p = road.getPointAtLength(LEN * i / 8), c = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); for (const [k, v] of [['cx', p.x], ['cy', p.y], ['r', i === 8 ? 8 : 5.5], ['class', 'lamp']]) c.setAttribute(k, v); $('#lamps').append(c); }
function top1(now) {
  const m = Math.floor(sum() + 1e-6), f = Math.min(1, m / GOAL), h = Math.floor(m / 60), r = m % 60, sm = t => el('small', {}, t);
  $('#lit').style.strokeDashoffset = LEN * (1 - f); document.querySelectorAll('.lamp').forEach((c, i) => c.classList.toggle('on', m >= (i + 1) * 60)); $('#glow').classList.toggle('on', f >= 1);
  const l = f >= 1 ? 'gold' : now < 13 * H && now >= 5 * H ? 'sunrise' : now < 18 * H && now >= 5 * H ? 'evening' : 'night'; document.querySelectorAll('#land img').forEach(i => { const on = i.dataset.l === l; if (on && !i.src) i.src = 'img/' + l + '.webp'; i.classList.toggle('on', on); });
  $('#hours').replaceChildren(...(h ? [String(h), sm('h')] : []), ...(r || !h ? [String(r), sm(h ? 'm' : 'min')] : [])); $('#of').textContent = m >= GOAL ? 'studied today. You reached the top.' : 'studied today, out of 8 hours';
  const t = tests.find(z => z.d >= S.date); $('#who').textContent = new Date(at0(S.date)).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }) + (t && left(t.d) <= 45 ? '. ' + t.n + (left(t.d) < 2 ? ' is ' + inDays(left(t.d)) : ' in ' + inDays(left(t.d))) : ''); if (VIEW) $('#who').textContent = VIEW.last ? 'Only looking. Last saved ' + when(VIEW.last) : 'Only looking. Nothing is saved yet';
}
const mark = now => [S.date, tab, S.st, S.cur, Math.floor(now), S.st !== 'wait' && now >= cur(S).e].join();
function draw() { const now = mins0(); if (BACK) return pageBackup(); $('#col').classList.toggle('tabbed', tab !== 'now'); document.querySelectorAll('#tabs button').forEach(b => b.dataset.t === tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')); top1(now); ({ now: pageNow, day: pageDay, week: pageWeek })[tab](now); sig = mark(now); awake(); }
function tick() {
  if (VIEW) { if (tab === 'now') clock(); const m = mark(mins0()); if (m !== sig && !open) draw(); return; }
  if (today() !== S.date && S.st === 'wait') return boot(); const now = mins0(), x = next(S);
  if (S.st !== 'wait') { if (now >= x.e && !S.rang) { S.rang = 1; save(0); ring(); } if (close1(S, now)) { save(); draw(); } }
  /* the reminder: at the start of a block, then again after 10 and 20 minutes */
  else if (x && now >= x.b && now < x.b + 40) { const n = 1 + Math.min(2, Math.floor((now - x.b) / 10)); if ((x.r || 0) < n) { x.r = n; save(0); ring(); if (tab !== 'now' && !busyTyping()) { tab = 'now'; draw(); } } }
  if (tab === 'now') clock(); if (mark(now) !== sig) { if (tab === 'now' || !busyTyping() && !open) draw(); else { top1(now); sig = mark(now); } }
}
/* ---------- the copy on GitHub. It lives in the branch "hours", so the site itself is never built again for it ----------
   One file for each month of days, and one for the tests. The newer of two copies of a day wins, so nothing older can write over it.
   The key is pasted once at #backup and stays in this browser. What he typed and the page did not know is not part of the copy. */
const GH = 'https://api.github.com/repos/parry911/study-day/contents/', key = () => VIEW ? '' : LS.getItem(KEY + 'key') || '', monthOf = d => 'days/' + d.slice(0, 7) + '.json', when = t => { const d = new Date(t), h = tm(d.getHours() * 60 + d.getMinutes()) + (d.getHours() < 12 ? ' am' : ' pm'); return iso(d) === iso(new Date()) ? h : h + ', ' + d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); };
const pack = o => btoa(Array.from(new TextEncoder().encode(JSON.stringify(o)), c => String.fromCharCode(c)).join('')), unpack = b => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b.replace(/\s/g, '')), c => c.charCodeAt(0))));
let want = new Set(load('dirty', [])), syncing = false, syncT, turn = 0, fault = '', BACK = location.hash === '#backup';
function dirty(f) { if (VIEW) return; want.add(f); turn++; put('dirty', [...want]); if (key()) { clearTimeout(syncT); syncT = setTimeout(sync, 4000); } }
const heads = k => Object.assign({ Accept: 'application/vnd.github+json' }, k ? { Authorization: 'Bearer ' + k } : {});
async function pull(f, k) { const r = await fetch(GH + f + '?ref=hours&t=' + Date.now(), { headers: heads(k), cache: 'no-store' }); if (r.status === 404) return { sha: null, data: null }; if (!r.ok) throw r.status; const j = await r.json(); return Array.isArray(j) ? j : { sha: j.sha, data: unpack(j.content) }; }
/* puts the newer copy of each day on this tablet and gives back what GitHub should hold */
function merge(f, there) {
  if (f === 'tests.json') { const at = load('testsAt', 0), t = there || { at: 0, list: [] }; if ((t.at || 0) > at) { tests = t.list; put('tests', tests); put('testsAt', t.at); return t; } return at ? { at, list: tests } : t; }
  const out = Object.assign({}, there && there.days), m = f.slice(5, 12);
  for (let i = 0; i < LS.length; i++) { const k = LS.key(i); if (k.startsWith(KEY + 'day:' + m)) { const D = load(k.slice(KEY.length), null); if (D && D.at && !(out[D.date] && out[D.date].at >= D.at)) out[D.date] = D; } }
  for (const d in out) { const here = load('day:' + d, null); if (!here || (here.at || 0) < out[d].at) { put('day:' + d, out[d]); if (d === S.date) S = clone(out[d]); } if (d < firstDay()) LS.setItem(KEY + 'first', d); }
  return { days: Object.fromEntries(Object.keys(out).sort().map(d => [d, out[d]])) };
}
async function sync() {
  const k = key(); if (!k || syncing) return; if (!navigator.onLine) { fault = 'net'; return; } syncing = true; clearTimeout(syncT);
  try {
    for (const f of [...want]) { const mark1 = turn; for (let i = 0; ; i++) {
      const g = await pull(f, k), now = merge(f, g.data); if (JSON.stringify(now) === JSON.stringify(g.data) || f === 'tests.json' && !now.at || now.days && !Object.keys(now.days).length) break;
      const r = await fetch(GH + f, { method: 'PUT', headers: heads(k), body: JSON.stringify(Object.assign({ message: 'Hours [skip netlify] [skip ci]', content: pack(now), branch: 'hours' }, g.sha ? { sha: g.sha } : {})) });
      if (r.ok) break; if (i > 2 || r.status !== 409 && r.status !== 422) throw r.status; }
      if (turn === mark1) want.delete(f); put('dirty', [...want]); }
    fault = ''; put('saved', Date.now());
  } catch (e) { fault = e === 401 ? 'key' : e === 403 || e === 404 ? 'right' : 'net'; }
  syncing = false; if (want.size) syncT = setTimeout(sync, fault === 'key' || fault === 'right' ? 36e5 : fault ? 6e4 : 4000); if (!open && !busyTyping()) draw();
}
const backupLine = () => fault === 'key' || fault === 'right' ? 'The online copy has stopped. Ask Perry to put in a new key.' : fault ? 'The online copy is waiting for internet.' : load('saved', 0) ? 'Online copy saved at ' + when(load('saved', 0)) + '.' : 'Saving the online copy.';
addEventListener('online', () => { if (want.size) sync(); });
/* #backup: the key goes in here, once */
function pageBackup() {
  const P = $('#panel'), on = key(); $('#col').classList.remove('tabbed'); top1(mins0()); P.className = ''; const done = B('Done', () => { location.hash = ''; }, 'wide');
  if (on) return P.replaceChildren(el('div', { class: 'head' }, fault ? 'The online copy' : 'The online copy is on'), el('p', { id: 'sub' }, fault === 'key' ? 'GitHub does not accept this key. Remove it and paste a new one.' : fault === 'right' ? 'This key cannot write to study-day. It needs Contents: Read and write.' : backupLine()), B('Remove the key', () => { LS.removeItem(KEY + 'key'); fault = ''; draw(); }, 'wide'), done);
  const f = el('form', {}, el('input', { type: 'password', 'aria-label': 'GitHub key', placeholder: 'Paste the key', autocomplete: 'off', required: true }), el('button', {}, 'Save'));
  f.addEventListener('submit', async e => { e.preventDefault(); LS.setItem(KEY + 'key', f[0].value.trim()); f[0].value = ''; $('#sub').textContent = 'Checking the key.';
    for (let i = 0; i < LS.length; i++) { const k = LS.key(i); if (k.startsWith(KEY + 'day:')) want.add(monthOf(k.slice(KEY.length + 4))); } want.add('tests.json'); try { const L = await pull('days', key()); if (Array.isArray(L)) L.forEach(x => want.add('days/' + x.name)); } catch (x) {} await sync(); draw(); });
  P.replaceChildren(el('div', { class: 'head' }, 'Save a copy online'), el('p', { id: 'sub' }, 'Paste the GitHub key once. It stays on this tablet.'), f, done);
}
/* #see: the same page, filled from the copy. Nothing can be changed there */
async function see() {
  const d = iso(new Date(Date.now() - 4 * 36e5)), p = at0(d); p.setDate(p.getDate() - 6); const V = { seen: 1, tests: [] }; let bad = false; if (!VIEW) $('#who').textContent = 'Getting the saved hours';
  for (const f of new Set([monthOf(iso(p)), monthOf(d)])) try { const g = await pull(f); for (const k in g.data ? g.data.days : {}) { V['day:' + k] = g.data.days[k]; V.last = Math.max(V.last || 0, g.data.days[k].at || 0); if (!V.first || k < V.first) V.first = k; } } catch (e) { bad = true; }
  try { const g = await pull('tests.json'); if (g.data) V.tests = g.data.list; } catch (e) { bad = true; }
  if (bad && VIEW) return; VIEW = V; seen = 1; tests = V.tests; S = V['day:' + d] ? clone(V['day:' + d]) : newDay(d); draw(); if (bad) toast('GitHub did not answer. It tries again in 5 minutes.');
}

const busyTyping = () => { const a = document.activeElement; return a && a.tagName === 'INPUT' || [...document.querySelectorAll('form input')].some(i => i.value); };
$('#tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { tab = b.dataset.t; open = null; draw(); $('#panel').scrollTop = 0; } });
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (want.size) sync(); } else if (S && !BACK) { tick(); awake(); } });
if (location.hash === '#see') see(); else { boot(); if (key()) { dirty(monthOf(S.date)); dirty('tests.json'); } }
addEventListener('hashchange', () => location.reload());
setTimeout(() => document.documentElement.classList.add('ready'), 300); setInterval(() => { if (S && !BACK) tick(); }, 500); setInterval(() => { if (VIEW && !document.hidden) see(); }, 3e5); try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
