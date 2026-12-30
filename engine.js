/* The day. Times are minutes after midnight. An item is study ("s"), a meal ("m"), the gym ("g") or something added ("f").
   S.st is wait, run or pause. While it runs, S.from is the moment the clock was last started and S.got the minutes before that. */
const H = 60, GOAL = 480, FIRST = 25;
const up = (m, s) => Math.ceil(m / s - 1e-6) * s, up5 = m => up(m, 5), isStudy = x => x.k === 's';
const tm = m => { m = ((Math.round(m) % 1440) + 1440) % 1440; return ((Math.floor(m / 60) + 11) % 12 + 1) + ':' + String(m % 60).padStart(2, '0'); };
const dur = m => { m = Math.max(0, Math.floor(m + 1e-6)); const h = Math.floor(m / 60), q = m % 60; return h ? h + ' h' + (q ? ' ' + q + ' m' : '') : q + ' min'; };
const DAY = () => [
  { id: 's1', n: 'Block 1', k: 's', b: 8 * H, e: 10 * H },
  { id: 'breakfast', n: 'Breakfast', k: 'm', b: 10 * H, e: 11 * H, least: 30 },
  { id: 's2', n: 'Block 2', k: 's', b: 11 * H, e: 13 * H },
  { id: 'fruit', n: 'Fruit and rest', k: 'm', b: 13 * H, e: 14 * H, least: 30 },
  { id: 's3', n: 'Block 3', k: 's', b: 14 * H, e: 16 * H },
  { id: 'gym', n: 'Gym', k: 'g', b: 16 * H + 30, e: 18 * H },
  { id: 'dinner', n: 'Dinner', k: 'm', b: 19 * H + 30, e: 20 * H + 30, least: 30 },
  { id: 's4', n: 'Block 4', k: 's', b: 20 * H + 30, e: 22 * H + 30 }];
const newDay = date => ({ v: 1, date, items: DAY(), st: 'wait', cur: null, from: 0, got: 0, t0: 0, lights: 23 * H, seq: 0 });

const open1 = x => isStudy(x) && !x.done && !x.miss;
const cur = S => S.items.find(x => x.id === S.cur);
const next = S => S.st !== 'wait' ? cur(S) : S.items.filter(open1).sort((a, b) => a.b - b.b)[0];
const ran = (S, now) => S.got + (S.st === 'run' ? Math.max(0, now - S.from) : 0);
const total = (S, now) => S.items.reduce((s, x) => s + (x.got || 0), 0) + (S.st === 'wait' ? 0 : ran(S, now));
const sort = S => S.items.sort((a, b) => a.b - b.b || a.e - b.e);
/* he sat down to study when the gym or a meal had only just come up: it has not happened yet, so it moves later. After that it counts as over */
const fromNow = (y, now) => y.b >= now - (y.k === 'g' ? 40 : 10);
/* what can still move: not over, not left out, not the block that is running */
const free = (S, now, x) => S.items.filter(y => y !== x && !y.done && !y.miss && y.id !== S.cur && (isStudy(y) || fromNow(y, now))).sort((a, b) => a.b - b.b);

/* a meal or the gym that is going on ends when he sits down, or when something else takes its place */
const cutShort = (S, now, at) => { S.items.forEach(y => { if (!isStudy(y) && !fromNow(y, now) && y.e > at) y.e = Math.max(y.b + 1, Math.floor(at)); }); };

/* what changed between two days, in words */
function changes(a, b, skip) {
  const out = [], cut = [], gone = [];
  a.items.forEach(x => { const y = b.items.find(z => z.id === x.id); if (x.id === skip || x.done || x.miss) return; if (!y || y.miss) { if (x.k !== 'm') gone.push(x.n); return; } if (y.done) return;
    if (y.b !== x.b && (y.k !== 'm' || y.id === 'dinner')) out.push(y.n + ' is now at ' + tm(y.b)); else if (isStudy(y) && Math.abs(y.e - y.b - x.e + x.b) >= 5) cut.push(y.n + ' is now ' + dur(y.e - y.b)); });
  return out.concat(cut).slice(0, 3).concat(gone.length ? [gone.join(' and ') + (gone.length > 1 ? ' are' : ' is') + ' left out'] : []);
}

/* starting late. This block keeps its length if it can, breaks give up what they can, the gym moves later, and blocks get shorter only when the time before dinner is too little */
function relay(S, x, now) {
  const t = Math.floor(now / 5) * 5; cutShort(S, now, t); const len = x.e - x.b, L = free(S, now, x).filter(y => y.b >= x.b), din = L.find(y => y.id === 'dinner'), i = din ? L.indexOf(din) : L.length;
  let A = [x, ...L.slice(0, i)].map(y => ({ y, w: y.e - y.b })), end = din ? din.b - 15 : S.lights - 15;
  if (end - t < 30) end = up(t + Math.min(len, 60), 15);
  const place = put => { let at = 0, p = null, e = 0; for (const z of A) { const y = z.y; let b, w = z.w; if (!p) b = t; else { b = Math.max(y.b, up(at + (y.k === 'g' ? 30 : isStudy(y) && isStudy(p) ? 30 : 0), 15)); if (y.least && b > y.b) w = Math.max(y.least, Math.min(w, y.e - b)); } e = p ? b + w : up(t + w, 15); if (put) put(y, b, e); at = e; p = y; } return e; };
  while (place() > end) {
    const c = A.filter(z => isStudy(z.y) && z.w > 60).sort((p, q) => q.w - p.w)[0]; if (c) { c.w = Math.max(60, c.w - 15); continue; }
    const s1 = A.find(z => z.y.k === 'g' && z.w > 60); if (s1) { s1.w = 60; continue; }
    const l = A.slice(1).filter(z => isStudy(z.y)).pop(); if (l) { l.y.miss = 1; A = A.filter(z => z !== l); A.slice(1).forEach(z => { if (isStudy(z.y)) z.w = z.y.e - z.y.b; }); A[0].w = len; continue; }
    const g = A.find(z => z.y.k === 'g'); if (g) { A = A.filter(z => z !== g); S.items = S.items.filter(y => y !== g.y); A.forEach(z => { z.w = z.y.e - z.y.b; }); continue; }
    const m = A.slice(1).pop(); if (m) { A.splice(A.indexOf(m), 1); S.items = S.items.filter(y => y !== m.y); continue; }
    A[0].w = Math.max(15, end - t); if (up(t + A[0].w, 15) > end) end = up(t + A[0].w, 15); if (place() <= end) break; A[0].w -= 5;
  }
  const P = []; place((y, b, e) => P.push([y, b, e])); P.forEach(([y, b, e]) => { y.b = b; y.e = e; });
  push(S, S.items.includes(x) ? P[P.length - 1][0] : x, now); if (x.e > S.lights) S.lights = x.e; sort(S);
}
/* whatever follows x gives way to it */
function push(S, x, now) {
  let at = x.e, p = x;
  for (const y of free(S, now, x).filter(y => y.b >= x.b || y.e > x.b)) {
    if (y.b < at) { const w = y.e - y.b, b = up5(at + (isStudy(y) && isStudy(p) || y.k === 'g' && isStudy(p) ? 15 : 0)); y.b = b; y.e = b + (y.least ? Math.max(y.least, w - (at - y.b) > y.least ? w - 30 : y.least) : w); if (y.least) y.e = Math.min(y.e, b + w); }
    if (isStudy(y) && y.e > S.lights) { y.e = S.lights; if (y.e - y.b < 30) { y.miss = 1; continue; } }
    at = y.e; p = y;
  }
}
/* puts x at b for w minutes. What stood there before ends earlier, or goes behind it */
function seat(S, x, b, w, now) {
  b = Math.round(b); w = Math.round(w); if (b < now - 1 || w < 5 || w > 300 || b + w > 25 * H) return false;
  const c = cur(S); if (c && c !== x && S.st !== 'wait' && b < c.e) { if (b - now < 5) return false; c.e = b; }
  cutShort(S, now, b); for (const y of free(S, now, x)) if (y.b < b && y.e > b) { if (b - y.b >= (isStudy(y) ? 30 : 15)) y.e = b; else { const l = y.e - y.b; y.b = b; y.e = b + l; } }
  x.b = b; x.e = b + w; if (!S.items.includes(x)) S.items.push(x); if (x.e > S.lights) S.lights = x.e; delete x.miss; x.r = 0; push(S, x, now); sort(S); return true;
}
function start(S, now) {
  if (S.st === 'run') return true; if (S.st === 'pause') { S.st = 'run'; S.from = now; return true; }
  const x = next(S); if (!x) return false;
  if (now > x.b + 5) relay(S, x, now); else if (now < x.b - 5) { const w = x.e - x.b; x.b = Math.floor(now / 5) * 5; x.e = up(now + w, 15); push(S, x, now); }
  cutShort(S, now, now); S.st = 'run'; S.cur = x.id; S.from = S.t0 = now; S.got = 0; delete S.rang; sort(S); return true;
}
function pause(S, now) { if (S.st !== 'run') return false; S.got = ran(S, now); S.st = 'pause'; S.from = now; return true; }
/* at: the moment it ended, when that is earlier than now */
function finish(S, now, at = now) {
  const x = cur(S); if (S.st === 'wait' || !x) return null; const g = S.st === 'run' ? S.got + Math.max(0, Math.min(at, now) - S.from) : S.got;
  x.got = Math.round(g * 100) / 100; x.done = 1; x.end = at; if (at < x.e - 5) x.e = Math.max(x.b + 5, up5(at)); S.st = 'wait'; S.cur = null; S.got = 0; delete S.rang; sort(S); return x;
}
/* no gym: block 4 takes its place, and the evening is free */
function noGym(S, now) {
  const g = S.items.find(x => x.id === 'gym'), s4 = S.items.find(x => x.id === 's4'), s3 = S.items.find(x => x.id === 's3'); if (!g || g.b < now) return null;
  S.items = S.items.filter(x => x !== g); S.gym = 'no'; const c = cur(S), at = Math.max(17 * H, up(Math.max(s3 && !s3.miss ? s3.e : 0, c ? c.e : 0, now) + 30, 15));
  if (s4 && open1(s4) && s4.id !== S.cur && at + s4.e - s4.b <= 19 * H + 30) { const w = s4.e - s4.b; if (!S.items.some(y => y !== s4 && !y.done && !y.miss && y.e > now && y.b < at + w && y.e > at)) { s4.b = at; s4.e = at + w; sort(S); return 'No gym today, so block 4 is at ' + tm(at) + ' and your evening is free'; } }
  return 'No gym today';
}

/* ---------- what the sentence reader needs to know about the day ---------- */
let NOW = 0;
const busy = D => D.st !== 'wait', gotAll = D => D.done;
const lost = (D, ids) => D.past.filter(x => isStudy(x) && (!ids || !ids.length || ids.includes(x.id))).reduce((s, x) => s + Math.max(0, x.p - (x.got || 0)), 0);
const plan = D => { const R = D.items.map((x, i) => Object.assign({}, x, { t: x.b, me: !i && busy(D) ? 1 : 0 })); return { R, done: D.done, total: D.done + R.reduce((s, r) => s + (isStudy(r) ? Math.max(0, r.e - Math.max(r.t, D.now)) : 0), 0) }; };
const command = () => null;
function view(S, now) {
  const L = S.items.filter(x => !x.done && !x.miss && (isStudy(x) || x.e > now)), c = cur(S); if (S.st !== 'wait' && c) { L.splice(L.indexOf(c), 1); L.unshift(c); }
  const f = x => ({ id: x.id, n: x.id === 'fruit' ? 'Lunch' : x.n, k: isStudy(x) ? 's' : x.id === 'fruit' ? 'b' : 'f', b: x.b, e: x.e });
  return { items: L.map(f), past: S.items.filter(x => x.done || x.miss || !isStudy(x) && x.e <= now).map(x => Object.assign(f(x), { t: x.b, got: x.got || 0, p: x.miss ? x.e - x.b : Math.max(x.got || 0, x.e - x.b) })), st: S.st === 'pause' ? 'away' : S.st, now, lights: S.lights, t0: S.t0, awayFrom: S.from, got: ran(S, now), done: total(S, now) };
}
/* carries out one command. Gives a sentence, or null when it can't */
function doOne(S, o, now) {
  const x = o.id && S.items.find(y => y.id === o.id), run = S.st !== 'wait', c = cur(S), ok = v => typeof v === 'number' && isFinite(v), last = S.items.filter(y => y.done && isStudy(y)).sort((a, b) => a.b - b.b).pop();
  switch (o.op) {
    case 'say': return o.text;
    case 'late': return 'Tap Start, and the rest of the day moves later by itself';
    case 'start': return start(S, now) ? next(S).n + ' is running' : null;
    case 'pause': return pause(S, now) ? c.n + ' is paused' : run ? c.n + ' is already paused' : null;
    case 'stop': { const y = finish(S, now); return y && y.n + ' finished, ' + dur(y.got); }
    case 'endday': if (run) finish(S, now); S.items.forEach(y => { if (open1(y)) y.miss = 1; }); return 'That is the day, ' + dur(total(S, now)) + ' studied';
    case 'rest': { if (run) return pause(S, now) ? c.n + ' is paused' : null; const y = next(S), t = up5(now + o.w); return !y ? null : y.b >= t ? o.n + ' till ' + tm(t) : seat(S, y, t, y.e - y.b, now) ? y.n + ' is now at ' + tm(t) : null; }
    case 'started': { if (!ok(o.at) || o.at > now + 1) return null; if (!run) { const f = S.items.reduce((m, y) => Math.max(m, y.end || 0), 0), at = Math.max(o.at, f); if (!start(S, at)) return null; } else if (S.st === 'pause' && o.at >= S.from) { S.st = 'run'; S.from = o.at; } else if (o.back) return null; else { if (o.at < S.t0) { S.got += S.t0 - o.at; c.b = Math.min(c.b, Math.floor(o.at)); } else { S.got = Math.min(ran(S, now), now - o.at); S.from = now; } S.t0 = o.at; } return cur(S).n + ' counts from ' + tm(o.at) + ', ' + dur(ran(S, now)) + ' so far'; }
    case 'stopped': case 'ended': { if (!ok(o.at) || o.at > now + 1) return null;
      if (run) { if (o.at < S.t0) return null; S.got = Math.max(0, Math.min(ran(S, now), S.st === 'run' && o.at >= S.from ? S.got + o.at - S.from : o.at - S.t0)); S.st = 'pause'; S.from = o.at; if (o.op === 'stopped') return c.n + ' is paused since ' + tm(o.at) + ', ' + dur(S.got) + ' so far'; const y = finish(S, now, o.at); return y.n + ' ended at ' + tm(o.at) + ', ' + dur(y.got); }
      if (!last || o.at < last.b) return null; last.got = Math.max(0, Math.min(o.at - last.b, last.got + o.at - (last.end || last.e))); last.end = o.at; return last.n + ' ended at ' + tm(o.at) + ', ' + dur(last.got); }
    case 'away': { const w = ok(o.w) ? o.w : o.e - o.t; if (!(w >= 1 && w <= 300)) return null; if (run) { const g = ran(S, now); if (g < w) return null; S.got = g - w; if (S.st === 'run') S.from = now; return dur(w) + ' taken off, ' + dur(S.got) + ' so far'; } if (!last || last.got < w) return null; last.got -= w; return dur(w) + ' taken off ' + last.n.toLowerCase() + ', which is now ' + dur(last.got); }
    case 'got': { if (!x || !isStudy(x) || x.id === S.cur) return null; const w = ok(o.w) ? o.w : (x.got || 0) + o.by; if (!(w >= 0 && w <= 600)) return null; x.got = w; if (w) { x.done = 1; delete x.miss; } return x.n + ' counts ' + dur(w); }
    case 'log': { if (!(o.e - o.t >= 5) || o.e > now + 1) return null; const n = 'Extra study', m = S.items.find(y => isStudy(y) && !y.done && y.id !== S.cur && y.b < o.e - 5 && y.e > o.t + 5); if (m) { m.b = o.t; m.e = o.e; m.got = o.e - o.t; m.end = o.e; m.done = 1; delete m.miss; sort(S); return m.n + ' counts ' + dur(m.got); } S.items.push({ id: 'x' + ++S.seq, n, k: 's', b: o.t, e: o.e, end: o.e, got: o.e - o.t, done: 1 }); sort(S); return dur(o.e - o.t) + ' added, ' + tm(o.t) + ' to ' + tm(o.e); }
    case 'off': { if (!x) return null; if (x.id === 'gym') return noGym(S, now); if (x.id === S.cur) { const y = finish(S, now); return y.n + ' finished, ' + dur(y.got); } if (isStudy(x)) x.miss = 1; else S.items = S.items.filter(y => y !== x); return x.n + ' is off for today'; }
    case 'till': case 'len': { if (!x) return null; const at = o.op === 'till' ? o.at : ok(o.w) ? (x.id === S.cur ? S.t0 : x.b) + o.w : x.e + o.by; if (!ok(at) || at < now || at - x.b < 5 || at - x.b > 300) return null; if (x.id === S.cur) { x.e = Math.round(at); delete S.rang; push(S, x, now); sort(S); } else if (!seat(S, x, x.b, at - x.b, now)) return null; return x.n + ' is ' + tm(x.b) + ' to ' + tm(x.e); }
    case 'move': { if (!x) return null; if (x.id === S.cur) return ok(o.w) ? doOne(S, { op: 'till', id: x.id, at: o.at + o.w }, now) : null; const w = ok(o.w) ? o.w : x.e - x.b, at = o.at < now && o.at > now - 20 ? now : o.at; return seat(S, x, at, w, now) ? x.n + ' is now at ' + tm(x.b) : null; }
    case 'add': case 'paper': { const y = { id: 'x' + ++S.seq, n: o.op === 'paper' ? 'Test' : String(o.n || 'Something').slice(0, 30), k: o.op === 'paper' || o.study ? 's' : 'f' }; return seat(S, y, Math.max(o.at, o.at > now - 20 ? now : 0), o.w, now) ? y.n + ' is at ' + tm(y.b) : null; }
    case 'shift': { if (!(o.w >= 1 && o.w <= 300)) return null; free(S, now).forEach(y => { y.b += o.w; y.e += o.w; }); if (run) c.e += o.w; free(S, now).filter(isStudy).forEach(y => { if (y.e > S.lights) { y.e = S.lights; if (y.e - y.b < 30) y.miss = 1; } }); sort(S); return 'Everything is ' + dur(o.w) + ' later'; }
    case 'lights': { if (!ok(o.at) || o.at < now || o.at > 26 * H) return null; S.lights = Math.round(o.at); free(S, now).filter(isStudy).forEach(y => { if (y.e > S.lights) { y.e = S.lights; if (y.e - y.b < 30) y.miss = 1; } }); return 'Sleep is at ' + tm(S.lights); }
    case 'makeup': { if (ok(o.lights) && o.lights > now) S.lights = Math.round(o.lights); let left = up(o.w, 15); const most = left; while (left > 0) { const L = S.items.filter(y => open1(y) && (!o.ids || o.ids.includes(y.id)) && y.e > now && y.e - y.b < 180).sort((a, b) => a.e - a.b - b.e + b.b); let hit = 0; for (const y of L) { const T = JSON.parse(JSON.stringify(S)), z = T.items.find(q => q.id === y.id), sum = Q => Q.items.reduce((s, q) => s + (open1(q) ? q.e - q.b : 0), 0), was = sum(S); if (z.id === T.cur) { z.e += 15; push(T, z, now); } else if (!seat(T, z, z.b, z.e - z.b + 15, now)) continue; if (sum(T) >= was + 14 && T.lights === S.lights) { S.items = T.items; hit = 1; break; } } if (!hit) break; left -= 15; } return left === most ? 'There is no room for more before ' + tm(S.lights) + '. Add a later time, like sleep at 11:30' : dur(most - left) + ' made up'; }
  }
  return null;
}
if (typeof module !== 'undefined') module.exports = { newDay, start, pause, finish, relay, seat, noGym, doOne, view, next, cur, total, ran, changes, free, open1, isStudy, tm, dur, up5, FIRST, busy, plan, lost, command };
