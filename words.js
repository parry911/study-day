/* The sentence reader of Perry's own timetable, unchanged. It turns what is typed into commands; engine.js carries them out. */
/* ---------- what he types ----------
   Common sentences are understood here, at once and without Claude. Each part of a sentence becomes one or more commands. */
const NUM = '(\\d+(?:\\.\\d+)?)\\s?(min(?:ute)?s?|m|h(?:ou)?rs?|h)', TIME = '(\\d{1,2}(?:[:.]\\d{2})?\\s?(?:am|pm)?)', TO = '\\s?(?:to|till|until|-|–)\\s?';
const RE = s => new RegExp('^' + s + '$');
const mins = (n, u) => Math.round(parseFloat(n) * (u[0] === 'h' ? 60 : 1));
/* the first moment from "after" on that a clock time can mean */
function clockOf(s, after) {
  const m = /^(\d{1,2})(?:[:.](\d{2}))?\s?(am|pm)?$/.exec((s || '').trim()); if (!m) return null;
  const h = +m[1], q = +(m[2] || 0); if (h > 24 || q > 59) return null;
  let v = (h > 12 ? h : h % 12) * 60 + q; if (m[3] === 'pm' && h <= 12) v += 720;
  const step = m[3] || h > 12 ? 1440 : 720; while (v < after) v += step; return v;
}
/* the last moment up to "before" that it can mean */
function clockBack(s, before) { let v = clockOf(s, 0); if (v == null) return null; const step = /am|pm/.test(s) ? 1440 : 720; while (v + step <= before) v += step; return v <= before ? v : null; }

/* "I lost an hour in block 2, adjust it in block 3 and 4, I can sleep at 11 or 11:30": read as a whole, however it is put */
function readBehind(q, D) {
  if (!/\bbehind\b|\blost\b|\bwasted\b|\bma[kd]e (?:it |this |that |them )?up\b|\bcatch(?:ing)? up\b|\brecover\b|\bcompensate\b|\bcover (?:up |block|the |lost|it|this)|\bmissed (?:time|hours?|study|minutes)\b|\b(?:adjust|fix|re-?plan) (?:my|the) (?:day|time ?table|schedule)\b|\b(?:could ?n'?t|could not|did ?n'?t|did not|was ?n'?t able to|not able to|unable to) (?:study|focus|concentrate|finish|complete)\b/.test(q)) return null;
  if (D.st !== 'wait' && (/\b(?:wasted|lost)$/.test(q) || /\b(?:wasted|lost)\b/.test(q)) && /(?:min|h)\w* wasted$|\b(?:phone|distracted|call|scrolling|instagram|youtube|reels|talking)\b/.test(q) && !/\b(?:recover|make|add|adjust|cover|sleep|block)\b/.test(q)) return null;
  const list = [], more = /\bblocks?\s+(\d(?:\s*(?:,|and|&|or)\s*(?:blocks?\s+)?\d\b(?![:.]\d|\s?(?:min|h\b|am|pm)))*)/g; let m; while (m = more.exec(q)) (m[1].match(/\d/g) || []).forEach(n => list.push(n));
  const name = n => x => x.k === 's' && x.n.toLowerCase() === 'block ' + n, ids = list.map(n => D.items.find(name(n))).filter(Boolean).map(x => x.id), was = list.map(n => D.past.find(name(n))).filter(Boolean).map(x => x.id);
  if (/\bthis block\b/.test(q) && D.st !== 'wait') ids.push(D.items[0].id); if (/\bevening\b|\blast block\b/.test(q)) { const l = D.items.filter(isStudy).pop(); if (l) ids.push(l.id); }
  const n = new RegExp(NUM + '\\b').exec(q), v = n ? mins(n[1], n[2]) : Math.round(lost(D, was) / 5) * 5; if (v < 5 || v > 300) return null;
  const o = { op: 'makeup', w: v }; if (ids.length) o.ids = [...new Set(ids)];
  if (m = new RegExp('\\b(?:sleep|bed|lights?(?: ?(?:out|off))?)\\b[^.?!]*?\\b' + TIME + '(?!\\s?(?:min|m\\b|h\\b|\\d))').exec(q)) { const t = clockOf(m[1], 1200); if (t != null && t <= 1620) o.lights = t; }
  return [o];
}

/* many ways to say a thing become one way */
const TWELVE = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 }, W12 = Object.keys(TWELVE).join('|');
function plain(q) {
  return q.replace(/\s*@\s*/g, ' at ').replace(/\b(?:blk|blok|bloc|blocck)\b/g, 'block').replace(/\bblock ?(\d)\s*:(?!\d)/g, 'block $1 ').replace(/\bblock(\d)\b/g, 'block $1')
    .replace(new RegExp('\\b(block|at|till|until|by|from|to|and|after) (' + W12 + ')\\b(?! (?:more|block))', 'g'), (_, a, b) => a + ' ' + TWELVE[b])
    .replace(/\bhalf past (\d{1,2})\b/g, '$1:30').replace(/\bquarter past (\d{1,2})\b/g, '$1:15').replace(/\bquarter to (\d{1,2})\b/g, (_, h) => (h - 1 || 12) + ':45').replace(/\b(\d{1,2}) ?o'?clock\b/g, '$1')
    .replace(/\b(\d{1,2}(?:[:.]\d\d)?) baje\b/g, 'at $1').replace(/\bko at\b/g, 'at').replace(/\b(?:kar ?do|kardo|kar ?de|karo|rakh ?do|hai|hoon|yaar|main|mai)\b/g, ' ').replace(/^\s*at (\S+)\s+(?:sona|so ?jaunga|sounga)\b/, 'sleep at $1')
    .replace(/\bmore (min|m\b|h)/g, '$1').replace(/\b(taking|take|in|away|need) (\d{1,2})$/, '$1 $2 min')
    .replace(/\b(?:actually|basically|maybe|okay|ok|sir|hey|umm?|uh|like|kindly|thanks|thank you)\b/g, ' ').replace(/\s{2,}/g, ' ').trim()
    .replace(/^(?:so |and |but )+/, '').replace(/^(?:(?:can|could|will|would) (?:you|i|we) |i(?:'d| would) like to |(?:i )?want to |i need to |i have to |i(?:'ll| will) |i(?:'m| am) (?:going to|gonna) |let me |let's (?!go))+/, '').replace(/[?!.]+$/, '').trim();
}
/* things of a day with their usual length, for "dinner at 8" */
const USUAL = [[/^(?:dinner|eat|eating|food|khana)$/, 'Dinner', 30], [/^lunch$/, 'Lunch', 30], [/^breakfast$/, 'Breakfast', 30], [/^(?:shower|bath|bathe)$/, 'Shower', 20], [/^(?:phone )?call$|^phone$/, 'Call', 20], [/^(?:evening |night )?walk$/, 'Walk', 30], [/^(?:guests?|cousins|visitors|friends?|a friend)$/, 'Guests', 60], [/^(?:go|going) out$|^outside$|^out$/, 'Out', 60], [/^(?:power )?nap$/, 'Nap', 20], [/^(?:gym|workout)$/, 'Gym', 60], [/^meeting$/, 'Meeting', 30], [/^(?:gurbani|path|prayer|gurdwara)$/, 'Gurbani', 30], [/^tea$|^snack$/, 'Tea', 15]];
const thing = n => n.replace(/^(?:i )?(?:have |having |has |had |need |take |taking |add |put |got |my |move |mom's |family )+/, '').replace(/^(?:to )/, '').replace(/^(?:an?|the|my|some)\s+/, '').replace(/\s+(?:is |are )?(?:coming|arriving|starts?|is|are)$/, '').trim();
const usual = n => USUAL.find(z => z[0].test(n));

function readOne(q, D, mem) {
  let m; const live = D.st !== 'wait', cur = live || D.items[0] && isStudy(D.items[0]) ? D.items[0] : null, say = text => [{ op: 'say', text }], no = s => D.items.find(x => x.k === 's' && x.n.toLowerCase() === 'block ' + s), was = s => D.past.find(x => x.k === 's' && x.n.toLowerCase() === 'block ' + s), next = () => D.items.find(x => x.k === 'b'), at5 = v => Math.round(v / 5) * 5;
  /* questions */
  if (/^(?:how (?:long|much time)(?: is)?(?: left)?(?: till .*| in .*)?)$/.test(q) && live) return say(dur(Math.ceil(D.items[0].e - D.now)) + ' left in ' + D.items[0].n.toLowerCase() + ', till ' + tm(D.items[0].e));
  if (m = /^(?:when(?: is|'s| does)?|what time (?:is|does)) (?:the |my )?(block \d|break|gym|dinner)(?: start| begin)?$/.exec(q)) { const x = D.items.find(y => y.n.toLowerCase().startsWith(m[1])); return x ? say(x.n + ' is ' + tm(x.b) + ' to ' + tm(x.e)) : null; }
  if (/^how am i doing$/.test(q)) { const p = plan(D), l = Math.round(lost(D)); return say(dur(p.done) + ' studied so far, ' + dur(p.total) + ' if you do the rest' + (l >= 5 ? '. You are ' + dur(l) + ' behind your plan' : '')); }
  if (/^(?:total|my total|hours|how (?:much|many|long)\b.*)$/.test(q)) { const p = plan(D); return say(dur(p.done) + ' studied so far, ' + dur(p.total) + ' if you do the rest'); }
  if (/^what(?:'s| is|s)? (?:next|after this)$/.test(q)) { const r = plan(D).R.find(z => !z.me && z.k !== 'z'); return say(r ? r.n + ' is next, at ' + tm(r.t) : 'Nothing more, lights out at ' + tm(D.lights)); }
  /* the timer in ordinary words */
  if (/^(?:i |i'm )?(?:need |take |taking |having |going (?:for|on) )?(?:an? )?(?:short |quick |small |little )?break$|^brb$|^(?:be right back|getting up|got up|gotta pee|pee|(?:i )?need (?:water|tea|the washroom))$|^(?:(?:going|go|gone|went) )?(?:to |for )?(?:the |drink |get |a |some )*(?:washroom|bathroom|toilet|loo|water|tea|snack)$/.test(q)) return [live ? { op: 'pause' } : { op: 'rest', n: 'Break', w: 15 }];
  if (m = /^(?:i'm |i am )?(?:back|here|back at it|back again|resume|continue|carry on|let's go|go|start|starting|begin|start again|started|studying)(?: now)?(?: (?:the |this )?block(?: (\d))?| it| the timer| studying| study)?$/.exec(q)) { if (m[1] && cur !== no(m[1])) return null; return [m[1] ? { op: 'start', block: 1 } : { op: 'start' }]; }
  if (/^(?:i'm |i am )?(?:done|finished) for (?:the )?(?:day|night)?$|^(?:i'm |i am )?done for$|^that'?s (?:it|all|enough)(?: for)?(?: the day)?$|^(?:end|finish|close) (?:the |my )?day$|^(?:i )?(?:can'?t|cannot|don'?t want to|won'?t) study (?:any ?more|more)$|^no more (?:study|studying|blocks)$|^(?:drop|cancel|clear) (?:everything|the evening|all blocks)$/.test(q)) return [{ op: 'endday' }];
  if (live && (m = /^(?:i'm |i am )?(?:done|finished|finish|end|stop|close|complete|completed)(?: with)?(?: (?:the |this )?block(?: (\d))?)?$|^block(?: (\d))? (?:is )?(?:done|over|finished|complete)$/.exec(q)) && q !== 'stop' || live && (m = /^(?:finish|end) (?:this|it)(?: here| now)?$/.exec(q))) return (m[1] || m[2]) && D.items[0] !== no(m[1] || m[2]) ? null : [{ op: 'stop' }];
  if (/^(?:i )?forgot to (?:tap |press )?(?:pause|stop)$/.test(q)) return say('For how long? Type away 10 min, or paused at 6:20');
  if (/^(?:i )?forgot to (?:tap |press )?(?:start|resume)$/.test(q)) return say('Since when? Type started at 6:20');
  if (cur && (m = RE('(?:i )?(?:started|began)(?: (?:this block|block \\d|it))? ' + NUM + ' (late|ago)').exec(q))) { const v = mins(m[1], m[2]), t = m[3] === 'ago' ? D.now - v : cur.b + v; return t > D.now ? null : [{ op: 'started', at: Math.round(t) }]; }
  if (cur && (m = RE('(?:i )?(?:came |got |was )?back(?: about)? ' + NUM + ' ago').exec(q))) return [{ op: 'started', at: Math.round(D.now - mins(m[1], m[2])), back: 1 }];
  if (live && (m = RE('(?:i )?(?:was )?(?:away|gone|out) between ' + TIME + ' (?:and|to) ' + TIME).exec(q))) { const b = clockBack(m[2], D.now + 1), a = b == null ? null : clockBack(m[1], b - 1); return a == null ? null : [{ op: 'away', t: a, e: b }]; }
  if (live && (m = RE('(?:taking|take|stepping (?:away|out)|need)(?: for)? ' + NUM).exec(q))) return [{ op: 'pause' }];
  if (live && (m = RE('(?:add )?' + NUM + '(?: (?:to|on|in) (?:this|this block|this one|it))?').exec(q.replace(/^give me /, '')))) return [{ op: 'len', id: D.items[0].id, by: mins(m[1], m[2]) }];
  if (live && !/\bblock \d|\bsleep at\b|\bnap\b/.test(q) && (m = RE('(?:i )?(?:was |got |took |wasted |spent |slept |had |lost |scrolled |scrolling |watched )(?:.* )?' + NUM + '(?: .+)?').exec(q) || RE(NUM + ' (?:washroom|water|phone|tea|toilet|call|wasted|lost|gone)(?: break)?').exec(q) || RE('phone(?: call)? (?:for )?' + NUM).exec(q))) return [{ op: 'away', w: mins(m[1], m[2]) }];
  /* the block now, or the one just named, till a time */
  if (m = RE('(?:study|studying|continue|keep going|go|wrap up|work|go on|carry on|stop|end|finish|end it|stop it|till|until)(?: it| this| this block)?(?: till| until| at| by)* ' + TIME).exec(q)) { const x = mem.id && D.items.find(y => y.id === mem.id && isStudy(y)) || cur, v = x ? clockOf(m[1], Math.max(D.now, x.b) + 5) : null; return !x || v - Math.max(x.b, D.now) > 300 ? null : [{ op: 'till', id: x.id, at: v }]; }
  if (!live && (m = RE('(?:i )?(?:need |start |starting |begin |give me )(?:in |after )?' + NUM + '(?: more)?').exec(q.replace(' more m', ' m')))) return [{ op: 'rest', n: 'Break', w: mins(m[1], m[2]) }];
  if (!live && (m = RE('(?:start|begin) (?:at |by )' + TIME).exec(q))) { const v = clockOf(m[1], D.now); if (v - D.now <= 180) return [{ op: 'rest', n: 'Break', w: Math.round(v - D.now) }]; }
  if (/^(?:(?:i |i'll |i will |can we |can i |let's |want |want to |have |do |go |going |to |the |my |move |shift |put |keep |make )*)(?:morning gym|gym (?:in|to|into) (?:the )?morning|gym (?:this )?morning|gym early|early gym|gym before breakfast)$/.test(q)) return [{ op: 'gymam' }];
  if (D.now < 535 && (m = /^(?:(?:do |have |move |shift |put |the |my )*)gym (?:(?:to|at|from) )?9(?:[:.]00)?(?: ?am)?(?: ?(?:to|till|until|-|–) ?10(?:[:.]00)?(?: ?am)?)?$/.exec(q))) { const g = D.items.find(y => y.id === 'gym'); if (!g || g.b >= 720) return [{ op: 'gymam' }]; }
  const now = D.now, find = w => {
    w = (w || '').replace(/^(?:the|my|a|an)\s+/, '').trim();
    let z = /^block (\d)$/.exec(w); if (z) return D.items.find(x => x.id === 's' + z[1] || x.n.toLowerCase() === 'block ' + z[1]);
    if (/^(gym|workout|walk and gym|walk)$/.test(w)) return D.items.find(x => x.id === 'gym');
    if (/^(dinner|dinner and walk)$/.test(w)) return D.items.find(x => x.id === 'dinner');
    if (/^(evening|evening block|night block|last block)$/.test(w)) return D.items.find(x => x.ev || x.id === 'eve') || D.items.filter(isStudy).pop();
    if (w === 'it' && mem.id) return D.items.find(x => x.id === mem.id);
    if (/^(this|this block|it|current block)$/.test(w)) return D.items[0];
    if (/^(paper|newspaper|news)$/.test(w)) return D.items.find(x => x.news);
    return D.items.find(x => x.n.toLowerCase() === w);
  };
  const by = (x, v) => { const on = x === D.items[0] && busy(D); return on ? v > 0 ? [{ op: 'till', id: x.id, at: Math.round(x.e + v) }] : null : [{ op: 'move', id: x.id, at: Math.round(x.b + v) }]; };
  if (m = RE('(?:delay |shift |push |move |postpone |bring )?(?:everything|all|the rest|the (?:whole |rest of the )?day|my day)(?: ahead| back| later| forward)?(?: by)? ' + NUM + '(?: later| ahead| back)?').exec(q)) return [{ op: 'shift', w: mins(m[1], m[2]) }];
  if (RE('(?:delay|shift|push|move|postpone) (?:everything|all).*(?:earlier|before)').test(q)) return null;
  if (m = RE('(?:extend|stretch|lengthen|make|keep|continue) (.+?) (?:till|until|to) ' + TIME).exec(q)) { const x = find(m[1]); if (x && !/\s?(?:min|h)/.test(q.slice(-3))) return [{ op: 'till', id: x.id, at: clockOf(m[2], Math.max(D.now, x.b) + 5) }]; }
  if (m = RE('(?:move|shift|push|put|delay|take|postpone|prepone|bring|start|keep|begin|reschedule|study)(?: up| back)? (.+?) (?:to|at|till|for|from) ' + TIME).exec(q) || RE('(block \\d) to ' + TIME).exec(q)) { const x = find(m[1]), v = clockOf(m[2], now - 10); if (x && !(x === D.items[0] && busy(D))) return v > 1500 ? null : [{ op: 'move', id: x.id, at: v }]; }
  if (m = RE('(?:delay|shift|push|move|postpone|start) (.+?)(?: by)? ' + NUM + '(?: (later|earlier|ahead|back))?').exec(q) || RE('(.+?)(?: is| starts)? ' + NUM + ' (later|earlier)').exec(q)) { const x = find(m[1]); if (x) return by(x, (m[4] === 'earlier' ? -1 : 1) * mins(m[2], m[3])); }
  if (m = RE('(?:start |do |put |move )(.+?) (?:right )?after (?:the )?(.+)').exec(q)) { const x = find(m[1]), y = find(m[2]); if (x && y && x !== y && !(x === D.items[0] && busy(D))) return [{ op: 'move', id: x.id, at: at5(y.e) }]; }
  if (m = RE('(?:make |set |reduce |shorten |cut |lengthen |extend |keep |increase )(.+?)(?: down)? (?:to |only |just |of )?' + NUM + '(?: long)?').exec(q)) { const x = find(m[1]), up = /^(?:extend|lengthen|increase)/.test(q) && !/ to /.test(q); if (x && !up && (/^(?:make|set|keep)/.test(q) || / to /.test(q))) return [{ op: 'len', id: x.id, w: mins(m[2], m[3]) }]; }
  if (m = RE('(?:reduce|shorten|cut|decrease) (.+?)(?: by)? ' + NUM).exec(q)) { const x = find(m[1]); if (x) return [{ op: 'len', id: x.id, by: -mins(m[2], m[3]) }]; }
  if (m = RE('(?:increase) (.+?)(?: by)? ' + NUM).exec(q)) { const x = find(m[1]); if (x) return [{ op: 'len', id: x.id, by: mins(m[2], m[3]) }]; }
  if (m = RE('(.+?) should (?:end|finish|stop) (?:at|by) ' + TIME).exec(q)) { const x = find(m[1]); return x ? [{ op: 'till', id: x.id, at: clockOf(m[2], Math.max(D.now, x.b) + 5) }] : null; }
  if (m = RE('(?:i want )?(block \\d|this block|last block|break) (?:should|to) be (?:only )?' + NUM).exec(q)) { const x = find(m[1]); return x ? [{ op: 'len', id: x.id, w: mins(m[2], m[3]) }] : null; }
  if (m = RE('cut (.+?) short by ' + NUM).exec(q)) { const x = find(m[1]); return x ? [{ op: 'len', id: x.id, by: -mins(m[2], m[3]) }] : null; }
  if (m = /^(?:not (?:study|studying|doing) )(block \d)$|^(?:i'm |i am )not (?:studying|doing) (.+)$|^(?:do )?(block \d) tomorrow$/.exec(q)) { const x = find(m[1] || m[2] || m[3]); return x ? [{ op: 'off', id: x.id }] : null; }
  if (m = RE('(?:nap|sleep)(?: till| until) ' + TIME).exec(q)) { const v = clockOf(m[1], D.now + 3); return !live && v - D.now <= 180 ? [{ op: 'rest', n: 'Nap', w: Math.round(v - D.now) }] : null; }
  if (m = /^split (block \d|the last block|last block|this block)(?: (?:into|in) (?:2|two)(?: blocks)?)?$/.exec(q)) { const x = find(m[1]), l = x ? x.e - x.b : 0; return x && !(x === D.items[0] && busy(D)) && l >= 75 ? [{ op: 'add', n: 'Break', at: at5(x.b + l / 2 - 7), w: 15 }] : null; }
  if (m = /^(?:have |having |eat )?(dinner|lunch|shower|walk|nap) after (?:the )?(.+)$/.exec(q)) { const x = find(m[2]), u = usual(m[1]), y = D.items.find(z => z.n === u[1]); if (x) return [y ? { op: 'move', id: y.id, at: at5(x.e) } : { op: 'add', n: u[1], at: at5(x.e), w: u[2] }]; }
  /* breaks and naps around a block */
  if (m = /^(?:make the |take a |need a |a |the )?(longer|bigger|shorter|smaller) break(?: (.*))?$/.exec(q)) { const x = next(), n = m[2] && RE('(?:of |for )?' + NUM).exec(m[2]); return x && (!m[2] || n) ? [n ? { op: 'len', id: x.id, w: mins(n[1], n[2]) } : { op: 'len', id: x.id, by: /long|big/.test(m[1]) ? 15 : -15 }] : null; }
  if (m = RE('(?:take |have |add )?(?:an? )?(break|nap|rest)(?: for| of)? ' + NUM + ' after (?:the )?(.+)').exec(q) || RE('(?:take |have |add )?(?:an? )?(break|nap|rest) after (?:the )?(.+?)(?: for| of)? ' + NUM).exec(q) || RE('(?:take |have |add )?(?:an? )?' + NUM + ' (break|nap|rest) after (?:the )?(.+)').exec(q)) {
    const a = m.slice(1), unit = a.findIndex(z => /^(?:min|m$|h)/.test(z)), v = mins(a[unit - 1], a[unit]), left = a.filter((z, i) => i !== unit && i !== unit - 1), k = left.find(z => /^(?:break|nap|rest)$/.test(z)), x = find(left.find(z => z !== k)); if (!x) return null;
    const y = D.items[D.items.indexOf(x) + 1]; return y && y.k === 'b' && k !== 'nap' ? [{ op: 'len', id: y.id, w: v }] : [{ op: 'add', n: k === 'nap' ? 'Nap' : 'Break', at: at5(x.e), w: v }];
  }
  if (m = RE('(?:break|rest)(?: till| until) ' + TIME).exec(q)) { const x = next(), v = clockOf(m[1], D.now + 3); return !live && v - D.now <= 180 ? [{ op: 'rest', n: 'Break', w: Math.round(v - D.now) }] : x ? [{ op: 'till', id: x.id, at: clockOf(m[1], x.b + 5) }] : null; }
  if (m = RE(NUM + ' (?:power )?nap').exec(q)) return [{ op: 'rest', n: 'Nap', w: mins(m[1], m[2]) }];
  /* one more block */
  if (m = RE('(?:add |put )?(?:an?|another|one more|1 more|extra|a new)(?: study)? block(?: (?:of|for) ' + NUM + ')?(?: at ' + TIME + ')?(?: after (.+))?').exec(q)) { const x = m[4] && find(m[4]), l = x || D.items[D.items.length - 1], t = m[3] ? clockOf(m[3], now - 10) : l ? at5(l.e) + 15 : up5(now); return m[4] && !x || t > 1500 ? null : [{ op: 'add', n: 'Extra block', at: t, w: m[1] ? mins(m[1], m[2]) : 60, study: 1 }]; }
  /* minutes of a block that is over */
  if (m = RE('(?:i )?(?:did|studied|got)(?: only)? ' + NUM + ' (?:in|of|for) block (\\d)').exec(q)) { const p = was(m[3]); return p ? [{ op: 'got', id: p.id, w: mins(m[1], m[2]) }] : null; }
  if (m = RE('add ' + NUM + '(?: more)? (?:to|in) block (\\d)').exec(q)) { const p = !no(m[3]) && was(m[3]); if (p) return [{ op: 'got', id: p.id, by: mins(m[1], m[2]) }]; }
  if (m = RE('blocks? (\\d) and (?:block )?(\\d) ' + NUM + ' (longer|more|shorter|less)(?: each)?').exec(q)) { const a = no(m[1]), b = no(m[2]), v = mins(m[3], m[4]) * (/short|less/.test(m[5]) ? -1 : 1); return a && b ? [{ op: 'till', id: a.id, at: Math.round(a.e + v) }, { op: 'len', id: b.id, by: v }] : null; }
  if (m = RE('(?:go(?:ing)? to )?(?:lights? ?(?:out|off)?|sleep|bed(?:time)?)(?: late| early)?(?: at| by| to| around| about| till)* ' + TIME).exec(q)) { const v = clockOf(m[1], 1200); return v == null || v > 1620 ? null : [{ op: 'lights', at: v }]; }
  if (m = RE('(?:take )?(?:a )?(nap|power nap|sleep|rest)(?: for| of)?(?: ' + NUM + ')?(?: now)?').exec(q)) return [{ op: 'rest', n: 'Nap', w: m[2] ? mins(m[2], m[3]) : 20 }];
  if (m = RE('(?:take )?(?:a )?break(?: for| of)? ' + NUM + '(?: now)?').exec(q) || RE(NUM + ' break(?: now)?').exec(q)) return [{ op: 'rest', n: 'Break', w: mins(m[1], m[2]) }];
  if (m = RE("(?:i )?(?:also )?(?:have )?(?:studied|did|worked|also study)(?: study)?(?: from)? " + TIME + TO + TIME + '(?: (?:in the )?(?:morning|also|too))?').exec(q)) {
    let b = clockBack(m[2], now + 1), a = b == null ? null : clockBack(m[1], b - 1);
    if (/^studied|also|have|did|worked/.test(q) || b != null) { if (a != null && b != null && b - a <= 360 && b - a >= 5) return [{ op: 'log', t: a, e: b }]; }
  }
  if (/\bgurbani\b/.test(q) && !/\d/.test(q)) { if (/\b(?:evening|later|tonight|night|before dinner|miss(?:ed)?|did ?n'?t|did not|could ?n'?t|could not|not done|have ?n'?t|forgot|skipped|overslept)\b/.test(q)) return [{ op: 'gurbani' }]; if (/^(?:no|skip|drop|cancel|leave) (?:the )?gurbani(?: out)?(?: (?:at all|today))*$/.test(q)) return [{ op: 'gurbani', drop: 1 }]; }
  if (m = /^(?:(?:let's |i want |make |keep |go |do |it's |have |change |switch )*(?:it |this |the day |today |my day |to )*(?:an? |the )?)(easy|light|lighter|medium|normal|max|maximum|hard|full)(?: (?:day|one|plan|mode|today|size))*$/.exec(q)) return [{ op: 'size', to: /easy|light/.test(m[1]) ? 'easy' : /medium|normal/.test(m[1]) ? 'medium' : 'max' }];
  if (/^(?:i )?(?:pause|paused|pause it|pause the timer)$/.test(q)) return [{ op: 'pause' }];
  if (m = RE("(?:i )?(?:was |took |went |have been )?(?:a )?(?:away|paused|pause|gone|out|off|water|washroom|toilet|loo|(?:water|washroom|tea) break)(?: for| from| of)? " + TIME + TO + TIME).exec(q)) { const b = clockBack(m[2], now + 1), a = b == null ? null : clockBack(m[1], b - 1); return a == null || b - a > 300 ? null : [{ op: 'away', t: a, e: b }]; }
  if (m = RE('(?:i )?(?:was |took |went |have been )?(?:a )?(?:away|paused|pause|gone|out|water|washroom|toilet|loo|(?:water|washroom|tea) break)(?: for| of)? ' + NUM).exec(q)) return [{ op: 'away', w: mins(m[1], m[2]) }];
  if (m = RE("(?:i )?(?:have |had |was |am |i'm )?(?:been )?(?:started|began|start|resumed|resume|came back|back|sat down|studying|working)(?: (?:to |the |on )?(?:block \\d|this block|this|it|studying|study|again|with it))?(?: at| from| since)? " + TIME).exec(q)) { const v = clockBack(m[1], now + .5); if (v != null && now - v <= 300) return [/\bback\b|resume/.test(q) ? { op: 'started', at: Math.min(v, now), back: 1 } : { op: 'started', at: Math.min(v, now) }]; }
  if (m = RE("(?:i )?(stopped|paused|got up|left|finished|ended|completed|done with)(?: (?:the )?(?:block \\d|this block|this|it|studying|study))?(?: at)? " + TIME).exec(q)) { const v = clockBack(m[2], now + .5); return v == null || now - v > 400 ? null : [{ op: /stopped|paused|got up|left/.test(m[1]) ? 'stopped' : 'ended', at: Math.min(v, now) }]; }
  if (m = RE("(?:i )?(?:missed|no|skip(?:ped)?|drop|cancel|leave out|without|remove|delete|take out|leave|won'?t do|can'?t do|cannot do|don'?t want(?: to do)?|not doing)(?: the)? (.+?)(?: (?:at|after) " + TIME + ')?').exec(q)) {
    if (/^break|^lunch/.test(m[1])) { const v = m[2] ? clockOf(m[2], now - 30) : null, R = plan(D).R, x = D.items.find(y => { const r = R.find(z => z.id === y.id); return y.k === 'b' && r && (v == null ? /lunch/.test(m[1]) ? /lunch/i.test(y.n) : true : v >= r.t - 15 && v < r.e + 5); }); return x ? [{ op: 'nobreak', id: x.id }] : D.brk ? [{ op: 'wake' }] : null; }
    const x = find(m[1]); return x ? [{ op: 'off', id: x.id }] : null;
  }
  if (m = RE('(?:the |an? )?(?:.+ )?(?:paper|test|exam|mock|essay|full[- ]length)(?: is)?(?: from| at)? ' + TIME + ' for ' + NUM).exec(q)) return [{ op: 'paper', at: clockOf(m[1], now - 5), w: mins(m[2], m[3]) }];
  if (m = RE('(?:the )?(?:paper|test|exam|mock|essay)(?: is)?(?: from| at)? ' + TIME + '(?:' + TO + TIME + ')?').exec(q) || RE('(?:write (?:the |a )?(?:paper|test)|(?:.+ )(?:paper|test|full[- ]length))(?: is)?(?: from| at)? ' + TIME + '(?:' + TO + TIME + ')?').exec(q)) {
    const a = clockOf(m[1], now - 5), b = m[2] ? clockOf(m[2], a + 5) : a + 180; return a == null || b == null || b - a > 420 ? null : [{ op: 'paper', at: a, w: b - a }];
  }
  if (m = RE('(?:add|give) ' + NUM + '(?: more| extra)? (?:to|in|for|into|on) (.+)').exec(q)) { const x = find(m[3].replace(/^this one$/, 'this')); return x ? [{ op: 'len', id: x.id, by: mins(m[1], m[2]) }] : null; }
  if (m = RE('(?:make |give |extend |lengthen |shorten |cut )(.+?)(?: (longer|shorter))?(?: by)? ' + NUM + '(?: more| extra)?').exec(q)) { const x = find(m[1]), v = mins(m[3], m[4]); return x ? [{ op: 'len', id: x.id, by: m[2] === 'shorter' || /^shorten|^cut/.test(q) ? -v : v }] : null; }
  if (RE("(?:i'?m |i am |running |already )*(?:" + NUM + ' late|late by ' + NUM + ')').test(q)) return [{ op: 'late' }];
  if (m = RE('(?:shift|move|push)(?: everything| the (?:whole |rest of the )?day| all)?(?: by)? ' + NUM + '(?: later)?').exec(q)) return [{ op: 'shift', w: mins(m[1], m[2]) }];
  if (m = RE('(block \\d|evening block|last block|this block|it)(?: is| goes| runs)? (?:till|until|ends? at|end) ' + TIME).exec(q)) { const x = find(m[1]), r = x && plan(D).R.find(z => z.id === x.id); if (!r) return null; const v = clockOf(m[2], r.t + 5); return v == null || v - r.t > 420 ? null : [{ op: 'till', id: x.id, at: v }]; }
  if (m = RE('(?:add |a )?(.+?),? (?:for )?' + NUM + ' (before|after) (?:the )?(.+)').exec(q)) { const x = find(m[5]), r = x && plan(D).R.find(z => z.id === x.id); if (!r) return null; const v = mins(m[2], m[3]); return [{ op: 'add', n: m[1][0].toUpperCase() + m[1].slice(1), at: m[4] === 'before' ? r.t - v : r.e, w: v }]; }
  if (m = RE('(?:(.+?) )?(?:at |is )+' + TIME + ' for ' + NUM).exec(q)) { const n = thing(m[1] || ''), u = usual(n), x = find(n) || u && D.items.find(y => y.n === u[1]), v = clockOf(m[2], now - 20), l = mins(m[3], m[4]); return !n || n.length > 40 || v > 1500 || l > 300 ? null : [x ? { op: 'move', id: x.id, at: v, w: l } : { op: 'add', n: u ? u[1] : n[0].toUpperCase() + n.slice(1), at: v, w: l }]; }
  if (m = RE('(?:' + NUM + ' )?(.+?) at ' + TIME).exec(q)) { const n = thing(m[3]), u = usual(n), x = find(n) || u && D.items.find(y => y.n === u[1]), v = clockOf(m[4], now - 20); if (u && !x && v <= 1500) return [{ op: 'add', n: u[1], at: v, w: m[1] ? mins(m[1], m[2]) : u[2] }]; }
  if (!live && (m = RE('(?:going (?:to|for) )?(?:an? |the )?(.+?)(?: for ' + NUM + ')?').exec(q))) { const n = thing(m[1]), u = usual(n); if (u && !find(n)) return [{ op: 'add', n: u[1], at: Math.floor(now / 5) * 5, w: m[2] ? mins(m[2], m[3]) : u[2] }]; }
  if (m = RE(TIME + TO + TIME + ' (block \\d|.+)').exec(q)) { const x = find(m[3]), a = clockOf(m[1], now - 20), b = clockOf(m[2], a + 5); if (x && b - a <= 300) return [{ op: 'move', id: x.id, at: a, w: b - a }]; }
  if (m = RE('(?:(.+?) )?(?:from |at |is |moves? to |to )*' + TIME + TO + TIME).exec(q)) {
    const a = clockOf(m[2], now - 20), b = a == null ? null : clockOf(m[3], a + 5); if (a == null || b == null || b - a > 420) return null;
    const name = (m[1] || '').replace(/^(?:add|put|move|have|need|there is|there's|i have|do)\s+/, '').replace(/^(?:an?|the|my)\s+/, '').replace(/\s*(?:from|at|is|to)$/, '').trim();
    if (!name && !mem.id || /(?:^| )block$/.test(name) && !/^(?:study|extra) block$/.test(name) || a > 1500 || b - a > 300) return null; const x = name ? find(name) : find('it');
    if (x) return [{ op: 'move', id: x.id, at: a, w: b - a }];
    if (/^(study|studying|study block|extra block)$/.test(name)) return [{ op: 'add', n: 'Extra block', at: a, w: b - a, study: 1 }];
    if (/^nap|^sleep/.test(name)) return [{ op: 'add', n: 'Nap', at: a, w: b - a }];
    const u = usual(thing(name)); return name.length > 40 ? null : [{ op: 'add', n: u ? u[1] : name[0].toUpperCase() + name.slice(1), at: a, w: b - a, study: /^block \d$|\b(?:essay|daily 4|current affairs|revision|revise|notes|polity|history|geography|economy|ethics|law|optional|answer|answers|writing|pyqs?|mains|csat|gs ?\d?)\b/.test(name) ? 1 : 0 }];
  }
  if (m = RE('(.+?)(?: for| of| only| is| was| took| to)* ' + NUM + '( longer| more| shorter| less)?').exec(q)) { const x = find(m[1].replace(/ only$/, '')), v = mins(m[2], m[3]); if (!x) { const n = m[1].replace(/^(?:the|my)\s+/, ''), p = D.past.filter(y => y.k === 's' && (y.n.toLowerCase() === n || n === 'newspaper' && y.news)).pop(); return p ? [m[4] ? { op: 'got', id: p.id, by: /short|less/.test(m[4]) ? -v : v } : { op: 'got', id: p.id, w: v }] : null; } return [m[4] ? { op: 'len', id: x.id, by: /short|less/.test(m[4]) ? -v : v } : { op: 'len', id: x.id, w: v }]; }
  if (m = RE('(.+?) (?:till|until|ends? at|end) ' + TIME).exec(q)) { const x = find(m[1]), r = x && plan(D).R.find(z => z.id === x.id); if (!r) return null; const v = clockOf(m[2], r.t + 5); return v == null || v - r.t > 420 ? null : [{ op: 'till', id: x.id, at: v }]; }
  if (m = RE('(?:move |put |start |have )?(.+?)(?: at| from| to| is| starts?(?: at)?)* ' + TIME).exec(q)) { const x = find(m[1]), v = clockOf(m[2], now - 10); return !x || v == null || v > 1500 ? null : [{ op: 'move', id: x.id, at: v }]; }
  if (/^(?:i'm |i am )?(?:start|start now|begin|resume|back)$/.test(q)) return [{ op: 'start' }];
  if (/^stop$/.test(q)) return [{ op: 'pause' }];
  if (/^(?:done|finished|end|end (?:the |this )?block|block over)$/.test(q)) return [{ op: 'stop' }];
  if (/^(?:gym done|done with gym|back from gym|gym over)$/.test(q)) return [{ op: 'wake' }];
  return null;
}
/* a piece of the day told in order, with a time for each thing: "9:10 to 11 block 1 and then 11 to 11:30 give me a break" */
function readRow(q, D) {
  if (/\b(?:was|were|did|studied|took|away|paused|had|got|test|paper|exam|mock|essay|yesterday|tomorrow)\b/.test(q)) return null;
  const T = [...q.matchAll(new RegExp('(?<![\\d:.])' + TIME + TO + TIME + '(?![\\d:])', 'g'))]; if (T.length < 2) return null;
  const NAME = /\b(?:study )?(?:block (\d)|(evening block|evening)|(newspaper|news)|(break|rest)|(lunch)|(gym)|(dinner)|(gurbani)|(study|studying))\b/g, names = s => [...s.matchAll(NAME)], pre = names(q.slice(0, T[0].index)), cutAt = i => i < T.length ? T[i].index : q.length, end = i => T[i].index + T[i][0].length;
  const C = q.split(/\s*(?:[,;.](?!\d)|\band then\b|\bthen\b|\band\b)\s*/).filter(s => /\d/.test(s) || names(s).length), one = C.length === T.length && C.every(s => names(s).length === 1 && new RegExp(TIME + TO + TIME).test(s)), G = one ? C.map(names) : T.map((t, i) => pre.length ? names(q.slice(i ? end(i - 1) : 0, t.index)) : names(q.slice(end(i), cutAt(i + 1)))); if (G.some(g => g.length !== 1) || !one && pre.length && names(q.slice(end(T.length - 1))).length) return null;
  const out = []; let from = D.now - 20, used = [];
  for (let i = 0; i < T.length; i++) {
    const a = clockOf(T[i][1], from), b = a == null ? null : clockOf(T[i][2], a + 5), g = G[i][0]; if (a == null || b == null || b - a > 240 || b - a < 5 || a > 1500) return null; from = b - 5;
    const L = D.items.filter(x => !used.includes(x.id)), x = g[1] ? L.find(y => y.k === 's' && y.n.toLowerCase() === 'block ' + g[1]) : g[2] ? L.find(y => y.ev) : g[3] ? L.find(y => y.news) : g[4] ? L.filter(y => y.k === 'b' && y.n === 'Break').sort((p, z) => Math.abs(p.b - a) - Math.abs(z.b - a))[0] : g[9] ? L.filter(y => isStudy(y) && !y.fx && !y.news).sort((p, z) => Math.abs(p.b - a) - Math.abs(z.b - a))[0] : L.find(y => g[5] && y.n === 'Lunch' || g[6] && y.id === 'gym' || g[7] && y.id === 'dinner' || g[8] && y.id === 'gurbani');
    if (g[8] && !x) { out.push({ op: 'add', n: 'Gurbani', at: a, w: b - a }); continue; }
    if (!x || x.go != null) return null; used.push(x.id); out.push(x === D.items[0] && busy(D) ? { op: 'till', id: x.id, at: b } : Object.assign({ op: 'move', id: x.id, at: a, w: b - a }, x.n === 'Break' ? { n: 'Break' } : null));
  }
  return out;
}
function read(text, D) {
  let q = text.toLowerCase().replace(/[’`]/g, "'").replace(/\bhalf an hour\b|\bhalf hour\b/g, '30 min').replace(/\ban? hour and a half\b|\bone and a half hours?\b/g, '90 min').replace(/\b(?:an|one|a) hour\b/g, '1 h').replace(/\ba\.m\.?/g, 'am').replace(/\bp\.m\.?/g, 'pm').replace(/\b(\d+)\s?h(?:(?:ou)?rs?)?\s?(?:and )?(\d{1,2})(?:\s?m(?:in(?:ute)?s?)?)?\b(?!\s?(?:to|till|until|-|–|:|am|pm))/g, (_, h, m) => +h * 60 + +m + ' min').replace(/\bstudy block\b/g, 'block').replace(/\b(?:today|please|now|just|then|tonight)\b/g, ' ').replace(/\s{2,}/g, ' ').trim();
  /* "sleep at 11 or 11:30" is the time between */
  q = q.replace(new RegExp('\\b(sleep|bed|lights?(?: ?(?:out|off))?)((?:\\s+(?:at|by|around|about))*)\\s+' + TIME + '\\s*(?:,|or|-|–|to)\\s*' + TIME + '(?!\\s?(?:min|m\\b|h\\b))'), (all, w, x, a, b) => { const p = clockOf(a, 1200), z = clockOf(b, 1200); return p == null || z == null || Math.abs(z - p) > 90 ? all : w + ' at ' + tm(Math.round((p + z) / 10) * 5); });
  /* "till 11:30 or 11:25": the first one. "let's do it till 9" is "go till 9" */
  q = q.replace(new RegExp('\\b(till|until|to) ' + TIME + ' or (?:till |until )?' + TIME + '(?!\\s?(?:min|m\\b|h\\b))'), '$1 $2').replace(/\b(?:let's |let us |i'll |i will |i want to |we'll )?(?:do it|do this|study|carry on|keep at it|sit)(?: for)? (till|until)\b/g, 'go till');
  /* why he sat down late is not lost time to make up, when he also says when he started */
  if (/\b(?:started|began|sat down)\b[^.,;]*\d/.test(q)) { const cl = q.split(/\s*(?:[,;]|\.(?!\d)|\band\b(?! a half))\s*/).filter(Boolean), z = cl.filter(c => /\d/.test(c) || !/\b(?:tired|sleepy|exhausted|sick|unwell|lazy|headache|busy|distracted|phone|could ?n'?t|could not|did ?n'?t|did not|was ?n'?t able|fell asleep|slept|no energy|mood)\b/.test(c)); if (z.length && z.length < cl.length) q = z.map(c => c.replace(/^(?:so|but|then|anyway) /, '')).join(', '); }
  /* "..., with a break after it and then block 2": the day has that already, so only the break's length can be new */
  const tl = /[\s,;.]+(?:(?:and|then|with|followed by|after that|take|have)\s+)*(?:(?:an?|the|some)\s+)?(?:(\d{1,2})\s?(?:min(?:ute)?s?)\s+)?break(?:\s+(?:of|for)\s+(\d{1,2})\s?(?:min(?:ute)?s?))?(?:\s+(?:after|following)(?:\s+(?:it|that|this|block\s\d))?)?(?:[\s,;]+(?:(?:and|then|after that|start|starting|begin|go to|do|with|followed by)\s+)*(?:the\s+)?(?:block\s\d|next block|next one)(?:\s+(?:after|after that|then))?)?[\s.!]*$/.exec(q) || /[\s,;]+(?:(?:and|then|after that|start|begin|go to|do|followed by)\s+)+(?:the\s+)?(?:block\s\d|next block)[\s.!]*$/.exec(q);
  if (tl && tl.index > 0 && /\bblock \d\b/.test(q.slice(0, tl.index)) && /\d/.test(q.slice(0, tl.index).replace(/block \d/g, ''))) { const o = read(q.slice(0, tl.index), D), m = +(tl[1] || tl[2] || 0), z = o && o.filter(k => k.id).pop(); if (o && z) return m >= 5 && m <= 90 ? o.concat({ op: 'gap', id: z.id, w: m }) : o; }
  { const z = new RegExp('^(?:(?:can you |could you |i want |i need |add |put |take |give me |do |have |in )*(?:an? )?)(\\d{1,2})\\s?min(?:ute)?s? break (?:at|from) ' + TIME + '$').exec(q.replace(/[?.!]+$/, '')); if (z) q = 'break at ' + z[2] + ' for ' + z[1] + ' min'; }
  /* "extend the break till 2", also after he has already tapped Start or Pause on the block, and with more of the day behind it */
  { const z = new RegExp('^(?:(?:i |want |need |can |could |you |to |so )*)(?:extend |stretch |keep |make |continue |take |lengthen |increase |longer )?(?:the |my |this |a )?(?:break|lunch)(?: (?:that |which )?(?:was |is )?(?:from )?' + TIME + TO + TIME + ')?(?: go| on| longer| last)* (?:till|until|to) ' + TIME + '(?:\\s*(?:[,;.]|and then|then|and)\\s*(.+))?$').exec(q.replace(/[?.!]+$/, '')), v = z && D.st !== 'wait' ? clockOf(z[3], D.now) : null, h = D.items[0];
    if (v != null && v - D.now <= 75 && h.e - v >= FIRST && !h.fx) { const one = [{ op: 'longer', at: v }]; if (!z[4]) return one; const T = JSON.parse(JSON.stringify(D)); command(T, one[0]); const o = read(z[4], T); if (o) return one.concat(o); } }
  const row = readRow(q, D); if (row) return row;
  const late = readBehind(q, D); if (late) return late; let m2 = /^(?:i )?(?:missed|skipped|could ?n'?t do|did ?n'?t do) block (\d)$/.exec(plain(q)); if (m2) { const p = D.past.find(x => x.k === 's' && x.n.toLowerCase() === 'block ' + m2[1]), v = p ? Math.round(lost(D, [p.id]) / 5) * 5 : 0; if (v >= 5) return [{ op: 'makeup', w: v }]; }
  if (!/[,;]/.test(q) && (!/\band\b/.test(q) || /^blocks? \d and |\bbetween\b/.test(plain(q)))) { const o = readOne(plain(q), D, {}); if (o) return o; }
  const parts = q.split(/\s*(?:[,;]|\.(?!\d)|\band\b(?! a half))\s*/).map(plain).filter(Boolean); if (!parts.length) return null;
  const ops = [], mem = {}; for (const p of parts) { if (/^study (?:straight )?(?:through|on)$/.test(p)) continue;
    const f = /^(?:i )?forgot to (?:tap |press |click |hit |put )?(pause|stop|start|resume)(?: it| the timer| the clock| button)*\s*(.*)$/.exec(p); if (f && !f[2] && parts.length > 1) continue;
    const o = readOne(f ? (/pause|stop/.test(f[1]) ? /^at /.test(f[2]) ? 'paused ' : 'away ' : 'started ') + f[2] : p, D, mem); if (!o) return null; o.forEach(z => { if (z.id) mem.id = z.id; }); ops.push(...o); }
  for (let i = ops.length - 1; i > 0; i--) { const p = ops[i - 1], o = ops[i]; if (o.op === 'till' && p.op === 'move' && p.w == null && p.id === o.id && o.at - p.at >= 15) { p.w = o.at - p.at; ops.splice(i, 1); } }
  return ops.filter(o => o.op === 'off').concat(ops.filter(o => o.op !== 'off')); /* what is dropped goes first, so that the rest can use its time */
}

/* {1200} in what Claude says is a time, and the page writes it: 8:00. Claude had once called it 6:40 */
