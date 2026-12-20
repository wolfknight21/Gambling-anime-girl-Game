// Mano del Diablo: póker por puntos contra la meta de Mirra, con pactos (comodines) entre rondas.
import { $, G, st, wait, say, render, chug } from '../core';
import { sfx, tone } from '../audio';
import { SUITS } from './blackjack';

interface Card { r: number; s: number }
interface Score { t: string; sc: Card[]; chips: number; mult: number; left: number; total: number }

const RN: Record<number, string> = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
const cv = (c: Card) => (c.r === 14 ? 11 : c.r > 10 ? 10 : c.r);
const ORDER = ['high', 'pair', 'two', 'three', 'straight', 'flush', 'full', 'four', 'sf'];
const HANDS: Record<string, [string, number, number]> = {
  high: ['Carta alta', 5, 1], pair: ['Par', 10, 2], two: ['Doble par', 20, 2], three: ['Trío', 30, 3], straight: ['Escalera', 30, 4],
  flush: ['Color', 35, 4], full: ['Full', 40, 4], four: ['Póker', 60, 7], sf: ['Escalera de color', 100, 8],
};
const PACTOS: Record<string, { n: string; d: string; c: number; f?: (x: Score) => void }> = {
  cuerno: { n: 'Cuerno rojo', d: '+4 mult', c: 30, f: (x) => { x.mult += 4; } },
  copa: { n: 'Copa llena', d: '+40 base', c: 25, f: (x) => { x.chips += 40; } },
  corazon: { n: 'Corazón roto', d: '+3 mult por cada ♥ que puntúe', c: 35, f: (x) => { x.mult += 3 * x.sc.filter((c) => c.s === 1).length; } },
  diablito: { n: 'Diablito', d: '+8 mult si hay par, trío, full o póker', c: 35, f: (x) => { if (['pair', 'two', 'three', 'full', 'four'].includes(x.t)) x.mult += 8; } },
  trio: { n: 'Trío infernal', d: '×2 mult con trío o mejor', c: 60, f: (x) => { if (ORDER.indexOf(x.t) >= 3) x.mult *= 2; } },
  velas: { n: 'Velas negras', d: '+15 base por J, Q o K que puntúe', c: 30, f: (x) => { x.chips += 15 * x.sc.filter((c) => c.r > 10 && c.r < 14).length; } },
  valiente: { n: 'Sorbo valiente', d: '×1.5 mult si tu mareo es 2 o más', c: 40, f: (x) => { if (G.mareo.you >= 2) x.mult *= 1.5; } },
  espejo: { n: 'Espejo roto', d: '+1 mult por carta que te quede en mano', c: 30, f: (x) => { x.mult += x.left; } },
  moneda: { n: 'Moneda de plata', d: '+15 fichas al ganar ronda', c: 30 },
  gato: { n: 'Uña de gato', d: '+1 descarte por ronda', c: 35 },
  mano: { n: 'Mano extra', d: '+1 mano por ronda', c: 45 },
};
const has = (k: string) => (G.cd.pactos.includes(k) ? 1 : 0);

// Devuelve el tipo de mano y las cartas que puntúan
export function evalHand(cs: Card[]): [string, Card[]] {
  const byR: Record<number, Card[]> = {};
  cs.forEach((c) => (byR[c.r] = byR[c.r] || []).push(c));
  const g = Object.values(byR).sort((a, b) => b.length - a.length || b[0].r - a[0].r);
  const fl = cs.length === 5 && cs.every((c) => c.s === cs[0].s), rs = cs.map((c) => c.r).sort((a, b) => a - b);
  const stt = cs.length === 5 && new Set(rs).size === 5 && (rs[4] - rs[0] === 4 || rs.join() === '2,3,4,5,14');
  if (stt && fl) return ['sf', cs];
  if (g[0].length === 4) return ['four', g[0]];
  if (g[0].length === 3 && g[1]?.length === 2) return ['full', cs];
  if (fl) return ['flush', cs];
  if (stt) return ['straight', cs];
  if (g[0].length === 3) return ['three', g[0]];
  if (g[0].length === 2 && g[1]?.length === 2) return ['two', g[0].concat(g[1])];
  if (g[0].length === 2) return ['pair', g[0]];
  return ['high', [cs.reduce((a, b) => (b.r > a.r ? b : a))]];
}
function scoreOf(cs: Card[]): Score {
  const [t, sc] = evalHand(cs);
  const x: Score = { t, sc, chips: HANDS[t][1] + sc.reduce((a, c) => a + cv(c), 0), mult: HANDS[t][2], left: G.cd.hand.length - cs.length, total: 0 };
  G.cd.pactos.forEach((k: string) => PACTOS[k].f?.(x));
  x.mult = Math.round(x.mult * 10) / 10; x.total = Math.round(x.chips * x.mult);
  return x;
}

function newRun() { G.cd = { ante: 1, pactos: [] }; startAnte(); }
function startAnte() {
  const C = G.cd, d: Card[] = [];
  for (let s = 0; s < 4; s++) for (let r = 2; r <= 14; r++) d.push({ r, s });
  for (let i = d.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [d[i], d[j]] = [d[j], d[i]]; }
  Object.assign(C, { target: Math.round((300 * 1.5 ** (C.ante - 1)) / 50) * 50, score: 0, hands: 4 + has('mano'), discards: 3 + has('gato'), deck: d, hand: [], sel: [], phase: 'play', shop: [], sort: C.sort || 'r' });
  draw(); say('smug', `Ronda ${C.ante}. Mi meta: ${C.target} puntos. Suerte, mortal.`);
}
function draw() { const C = G.cd; while (C.hand.length < 8 && C.deck.length) C.hand.push(C.deck.pop()); sortHand(); }
function sortHand() { const C = G.cd; C.hand.sort(C.sort === 'r' ? (a: Card, b: Card) => b.r - a.r || a.s - b.s : (a: Card, b: Card) => a.s - b.s || b.r - a.r); }
const selCards = (): Card[] => G.cd.sel.map((i: number) => G.cd.hand[i]);
function removeSel() { const C = G.cd, s = new Set(C.sel); C.hand = C.hand.filter((_: Card, i: number) => !s.has(i)); C.sel = []; draw(); }

export function renderCD() {
  if (!G.cd) newRun();
  const C = G.cd, busy = st.busy;
  $('cdTop').innerHTML = `<span>Ronda <strong>${C.ante}</strong></span><span>Meta <strong>${C.target}</strong></span><span>Puntos <strong>${C.score}</strong></span><span>Manos <strong>${C.hands}</strong></span><span>Descartes <strong>${C.discards}</strong></span>`;
  $('cdBar').style.width = Math.min(100, (C.score / C.target) * 100) + '%';
  $('pactos').innerHTML = C.pactos.map((k: string) => `<div class="pacto">${PACTOS[k].n}<span>${PACTOS[k].d}</span></div>`).join('') || '<span style="color:var(--soft)">Sin pactos todavía (máximo 5)</span>';
  if (C.phase === 'play') {
    const s = C.sel.length ? scoreOf(selCards()) : null;
    $('cdMain').innerHTML = `<div id="cdPrev">${s ? `${HANDS[s.t][0]}: ${s.chips} × ${s.mult} = ${s.total}` : 'Elige hasta 5 cartas'}</div>
      <div class="hand" id="cdHand">${C.hand.map((c: Card, i: number) => `<button class="card${c.s === 1 || c.s === 2 ? ' r' : ''}${C.sel.includes(i) ? ' sel' : ''}" data-i="${i}" ${busy ? 'disabled' : ''}><span>${RN[c.r] || c.r}</span><i>${SUITS[c.s]}</i></button>`).join('')}</div>
      <div class="acts" style="margin-top:12px"><button class="big" id="cdPlay" style="background:var(--pink);color:#2a0f1f" ${!C.sel.length || busy ? 'disabled' : ''}>Jugar mano</button><button class="big" id="cdDisc" style="background:var(--violet)" ${!C.sel.length || !C.discards || busy ? 'disabled' : ''}>Descartar</button><button class="item" id="cdSort">Ordenar por ${C.sort === 'r' ? 'palo' : 'número'}</button></div>`;
  } else if (C.phase === 'shop') {
    $('cdMain').innerHTML = `<p class="lbl" style="margin-bottom:10px"><strong>Tienda de pactos de Mirra</strong>, pagas con fichas</p><div id="shop">${C.shop.map((k: string) => `<button class="pacto" data-k="${k}" ${G.chips < PACTOS[k].c || C.pactos.length >= 5 ? 'disabled' : ''}>${PACTOS[k].n} · ${PACTOS[k].c} fichas<span>${PACTOS[k].d}</span></button>`).join('') || '<span style="color:var(--soft)">Ya compraste todo lo de hoy</span>'}</div><div class="acts"><button class="big" id="cdNext" style="background:var(--pink);color:#2a0f1f">Siguiente ronda</button></div>`;
  } else {
    $('cdMain').innerHTML = `<p class="lbl" style="margin-bottom:12px">Te quedaste en la ronda <strong>${C.ante}</strong>. Pierdes tus pactos.</p><div class="acts"><button class="big" id="cdNew" style="background:var(--pink);color:#2a0f1f">Nueva partida</button></div>`;
  }
}

export function bindCD() {
  $('cdMain').addEventListener('click', async (e) => {
    const b = (e.target as HTMLElement).closest('button') as HTMLButtonElement | null;
    if (!b || b.disabled || st.busy) return;
    const C = G.cd; sfx.click();
    if (b.classList.contains('card')) {
      const i = +b.dataset.i!, k = C.sel.indexOf(i);
      if (k >= 0) C.sel.splice(k, 1); else if (C.sel.length < 5) C.sel.push(i);
      render(); return;
    }
    if (b.id === 'cdSort') { C.sort = C.sort === 'r' ? 's' : 'r'; C.sel = []; sortHand(); render(); return; }
    if (b.id === 'cdDisc') { C.discards--; removeSel(); say('think', '¿No te gustaron? Yo tampoco las querría.'); render(); return; }
    if (b.id === 'cdPlay') {
      const x = scoreOf(selCards()); st.busy = true;
      say(x.total >= C.target / 2 ? 'shock' : 'think', `${HANDS[x.t][0]}: ${x.chips} × ${x.mult} = ${x.total}`); render(); tone(500, 0.1, 'triangle');
      await wait(900); st.busy = false; C.score += x.total; C.hands--; removeSel();
      if (C.score >= C.target) {
        const r = 25 + 10 * C.hands + (has('moneda') ? 15 : 0); G.chips += r; sfx.ok(); C.phase = 'shop';
        const pool = Object.keys(PACTOS).filter((k) => !C.pactos.includes(k)); C.shop = [];
        while (C.shop.length < 3 && pool.length) C.shop.push(pool.splice((Math.random() * pool.length) | 0, 1)[0]);
        C.ante++; say('sick', `Llegaste a la meta... ganas ${r} fichas y yo bebo.`); chug('her');
      } else if (!C.hands) { C.phase = 'lost'; say('happy', `Te faltaron ${C.target - C.score} puntos. Bebe, mortal.`); chug('you'); }
      render(); return;
    }
    if (b.dataset.k) {
      const k = b.dataset.k; G.chips -= PACTOS[k].c; C.pactos.push(k); C.shop = C.shop.filter((x: string) => x !== k);
      sfx.item(); say('smug', `Pacto sellado: ${PACTOS[k].n}. Siempre cobro mis pactos.`); render(); return;
    }
    if (b.id === 'cdNext') { startAnte(); render(); return; }
    if (b.id === 'cdNew') { newRun(); render(); }
  });
}
