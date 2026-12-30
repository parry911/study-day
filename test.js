/* node test.js: many random days, then the sentences he is likely to type */
const fs = require('fs'), vm = require('vm'); const ctx = { console, module: { exports: {} } }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(__dirname + '/engine.js', 'utf8') + '\n' + fs.readFileSync(__dirname + '/words.js', 'utf8') + '\nthis.K=Object.assign(module.exports,{read})', ctx); const K = ctx.K;
let seed = 7; const R = n => (seed = (seed * 48271) % 2147483647) % n; let bad = 0, n = 0;
const check = (S, now, what) => { n++; const L = S.items.filter(x => !x.miss && !x.done && (x.b >= now - 1 || x.id === S.cur)).sort((a, b) => a.b - b.b); let why = ''; L.forEach((x, i) => { if (!(x.e > x.b)) why = 'empty ' + x.n; if (i && x.b < L[i - 1].e - .01) why = L[i - 1].n + ' runs into ' + x.n; if (x.e > 25 * 60 + 200) why = 'too late ' + x.n; }); S.items.forEach(x => { if (x.got < 0 || x.got !== x.got) why = 'minutes ' + x.n; }); if (why && bad++ < 8) console.log('!!', what, K.tm(now), why, S.items.map(x => x.n + (x.done ? '*' : x.miss ? '-' : '') + ' ' + K.tm(x.b) + '-' + K.tm(x.e)).join(', ')); };
for (let i = 0; i < 20000; i++) {
  const S = K.newDay('d'); let now = 420 + R(400);
  while (now < 1400) {
    const a = R(12), y = K.free(S, now), x = y[R(y.length || 1)]; let w = '';
    if (a < 4) { w = 'start'; K.start(S, now); } else if (a < 6) { w = 'finish'; K.finish(S, now); } else if (a === 6) { w = 'pause'; K.pause(S, now); } else if (a === 7) { w = 'no gym'; if (R(4) === 0) K.noGym(S, now); } else if (x && a < 11) { w = 'move ' + x.n; K.doOne(S, { op: 'move', id: x.id, at: Math.round(now) + 5 * R(70) }, now); } else { w = 'makeup'; K.doOne(S, { op: 'makeup', w: 15 * (1 + R(6)) }, now); }
    check(S, now, w); now += 1 + R(110); if (S.st !== 'wait' && now > K.cur(S).e + 15) K.finish(S, now, K.cur(S).e);
  }
}
console.log(n, 'steps,', bad, 'faults');
const show = S => S.items.map(x => x.n + (x.done ? '*' : x.miss ? '-' : '') + ' ' + K.tm(x.b) + '-' + K.tm(x.e)).join(', ') + ', sleep ' + K.tm(S.lights);
{ const S = K.newDay('d'); S.items.slice(0, 3).forEach(x => { x.done = 1; x.got = 100; }); const o = JSON.parse(JSON.stringify(S)); K.start(S, 275 + 720); console.log('block 3 at 4:35 pm |', show(S), '|', K.changes(o, S, S.cur).join('. ')); }
for (const t of [8.75, 11.5, 11 + 2 / 3, 15, 18, 19, 21, 22.5]) { const S = K.newDay('d'); if (t === 11 + 2 / 3) { K.start(S, 480); K.finish(S, 598); } if (t > 20) S.items.slice(0, 5).forEach(x => { if (x.k === 's') { x.done = 1; x.got = 110; } }); const o = JSON.parse(JSON.stringify(S)); K.start(S, t * 60); console.log('starts at', K.tm(t * 60), '|', show(S), '|', K.changes(o, S, S.cur).join('. ')); }
for (const q of ['gym at 5', 'no gym', 'gym 5 to 6', 'block 3 at 2:30', 'dinner at 8', "i'm 1 hour behind", 'sleep at 11:30', 'started at 11:10', 'away 10 min', 'add 30 min to block 3', 'call at 6:30 for 20 min', 'skip block 4', 'push everything by 30 min', 'test at 2 for 3 hours', 'what is next', 'how much have i studied', 'i studied 7 to 7:45 am', 'break 20 min', 'lunch at 1:30', 'gym nahi', 'kal chutti']) { const S = K.newDay('d'); K.start(S, 480); K.finish(S, 598); if (/start/.test(q)) ; else K.start(S, 660); const o = K.read(q, K.view(S, 700)); console.log('>', q, '=>', o ? o.map(z => K.doOne(S, z, 700)).join('; ') + ' | ' + show(S) : 'unknown'); check(S, 700, q); }
