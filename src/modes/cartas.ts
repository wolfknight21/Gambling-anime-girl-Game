// Mano del Diablo: póker por puntos contra la meta de Mirra.
// Entre rondas compras pactos (comodines) y brindis (suben el nivel de un tipo de mano).
// Cada 3 rondas Mirra juega como jefa con una regla especial.
import { $, G, st, wait, say, render, chug, pick } from '../core';
import { sfx, tone } from '../audio';
import { SUITS } from './blackjack';

interface Card { r: number; s: number; hid?: number }
interface Score { t: string; sc: Card[]; chips: number; mult: number; left: number; total: number; played: number }

const RN: Record<number, string> = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
const ORDER = ['high', 'pair', 'two', 'three', 'straight', 'flush', 'full', 'four', 'sf'];
// [nombre, base, mult, +base por nivel, +mult por nivel]
const HANDS: Record<string, [string, number, number, number, number]> = {
  high: ['Carta alta', 5, 1, 10, 1], pair: ['Par', 10, 2, 15, 1], two: ['Doble par', 20, 2, 20, 1], three: ['Trío', 30, 3, 20, 2],
  straight: ['Escalera', 30, 4, 30, 3], flush: ['Color', 35, 4, 15, 2], full: ['Full', 40, 4, 25, 2], four: ['Póker', 60, 7, 30, 3], sf: ['Escalera de color', 100, 8, 40, 4],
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
  camino: { n: 'Camino al infierno', d: '+12 mult con escalera', c: 40, f: (x) => { if (x.t === 'straight' || x.t === 'sf') x.mult += 12; } },
  tinta: { n: 'Tinta morada', d: '+10 mult con color', c: 40, f: (x) => { if (x.t === 'flush' || x.t === 'sf') x.mult += 10; } },
  paciencia: { n: 'Paciencia', d: '+20 base por cada descarte sin usar', c: 35, f: (x) => { x.chips += 20 * G.cd.discards; } },
  as: { n: 'As bajo la manga', d: '×1.5 mult por cada As que puntúe', c: 55, f: (x) => { x.mult *= 1.5 ** x.sc.filter((c) => c.r === 14).length; } },
  resaca: { n: 'Resaca ajena', d: '+3 mult por cada punto de mareo de Mirra', c: 35, f: (x) => { x.mult += 3 * G.mareo.her; } },
  poquito: { n: 'Trago corto', d: '+50 base si juegas 3 cartas o menos', c: 30, f: (x) => { if (x.played <= 3) x.chips += 50; } },
  moneda: { n: 'Moneda de plata', d: '+15 fichas al ganar ronda', c: 30 },
  gato: { n: 'Uña de gato', d: '+1 descarte por ronda', c: 35 },
  mano: { n: 'Mano extra', d: '+1 mano por ronda', c: 45 },
};
const BOSSES: Record<string, { n: string; d: string }> = {
  palo: { n: 'Palo prohibido', d: 'las cartas de un palo no suman base' },
  oculta: { n: 'Cartas ocultas', d: 'algunas cartas te llegan boca abajo' },
  sed: { n: 'Sed de la diosa', d: 'solo tienes 3 manos' },
  cara: { n: 'Sin caras', d: 'J, Q y K no suman base' },
};
const BRINDIS_COST = 15;
const has = (k: string) => (G.cd.pactos.includes(k) ? 1 : 0);
const lvl = (t: string) => G.cd.levels?.[t] || 1;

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
function cardChips(c: Card) {
  const C = G.cd;
  if (C.boss === 'palo' && c.s === C.bossSuit) return 0;
  if (C.boss === 'cara' && c.r > 10 && c.r < 14) return 0;
  return c.r === 14 ? 11 : c.r > 10 ? 10 : c.r;
}
function scoreOf(cs: Card[]): Score {
  const [t, sc] = evalHand(cs), h = HANDS[t], L = lvl(t) - 1;
  const x: Score = { t, sc, chips: h[1] + h[3] * L + sc.reduce((a, c) => a + cardChips(c), 0), mult: h[2] + h[4] * L, left: G.cd.hand.length - cs.length, total: 0, played: cs.length };
  G.cd.pactos.forEach((k: string) => PACTOS[k].f?.(x));
  x.mult = Math.round(x.mult * 10) / 10; x.total = Math.round(x.chips * x.mult);
  return x;
}

function newRun() { G.cd = { ante: 1, pactos: [], levels: {}, reroll: 5 }; startAnte(); }
function startAnte() {
  const C = G.cd, d: Card[] = [];
  C.levels ??= {}; C.reroll ??= 5;
  for (let s = 0; s < 4; s++) for (let r = 2; r <= 14; r++) d.push({ r, s });
  for (let i = d.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [d[i], d[j]] = [d[j], d[i]]; }
  const boss = C.ante % 3 === 0 ? pick(Object.keys(BOSSES)) : '';
  const base = Math.round((300 * 1.5 ** (C.ante - 1)) / 50) * 50;
  Object.assign(C, { target: boss ? Math.round((base * 1.25) / 50) * 50 : base, score: 0, hands: (boss === 'sed' ? 3 : 4) + has('mano'), discards: 3 + has('gato'),
    deck: d, hand: [], sel: [], phase: 'play', shop: [], sort: C.sort || 'r', boss, bossSuit: (Math.random() * 4) | 0 });
  draw();
  if (boss) say('smug', `Ronda ${C.ante}: ahora juego yo como jefa. ${BOSSES[boss].n}: ${bossText()}. Meta: ${C.target}.`);
  else say('smug', `Ronda ${C.ante}. Mi meta: ${C.target} puntos. Suerte, mortal.`);
}
const bossText = () => { const C = G.cd; return C.boss === 'palo' ? `las cartas de ${SUITS[C.bossSuit]} no suman base` : BOSSES[C.boss].d; };
function draw() {
  const C = G.cd;
  while (C.hand.length < 8 && C.deck.length) { const c = C.deck.pop(); if (C.boss === 'oculta' && Math.random() < 0.3) c.hid = 1; C.hand.push(c); }
  sortHand();
}
function sortHand() { const C = G.cd; C.hand.sort(C.sort === 'r' ? (a: Card, b: Card) => b.r - a.r || a.s - b.s : (a: Card, b: Card) => a.s - b.s || b.r - a.r); }
const selCards = (): Card[] => G.cd.sel.map((i: number) => G.cd.hand[i]);
function removeSel() { const C = G.cd, s = new Set(C.sel); C.hand = C.hand.filter((_: Card, i: number) => !s.has(i)); C.sel = []; draw(); }
function fillShop() {
  const C = G.cd, pool = Object.keys(PACTOS).filter((k) => !C.pactos.includes(k));
  C.shop = [];
  while (C.shop.length < 3 && pool.length) C.shop.push(pool.splice((Math.random() * pool.length) | 0, 1)[0]);
  const hs = [...ORDER]; C.brindis = [];
  while (C.brindis.length < 2) C.brindis.push(hs.splice((Math.random() * hs.length) | 0, 1)[0]);
}

const cardBtn = (c: Card, i: number, sel: boolean, busy: boolean) => c.hid
  ? `<button class="card back${sel ? ' sel' : ''}" data-i="${i}" ${busy ? 'disabled' : ''} aria-label="Carta oculta"></button>`
  : `<button class="card${c.s === 1 || c.s === 2 ? ' r' : ''}${sel ? ' sel' : ''}" data-i="${i}" ${busy ? 'disabled' : ''}><span>${RN[c.r] || c.r}</span><i>${SUITS[c.s]}</i></button>`;

export function renderCD() {
  if (!G.cd) newRun();
  const C = G.cd, busy = st.busy, shop = C.phase === 'shop';
  $('cdTop').innerHTML = `<span>Ronda <strong>${C.ante}</strong></span><span>Meta <strong>${C.target}</strong></span><span>Puntos <strong>${C.score}</strong></span><span>Manos <strong>${C.hands}</strong></span><span>Descartes <strong>${C.discards}</strong></span>` +
    (C.boss && C.phase === 'play' ? `<span style="color:var(--pink);flex-basis:100%;text-align:center"><strong style="color:var(--pink)">Jefa:</strong> ${BOSSES[C.boss].n}, ${bossText()}</span>` : '');
  $('cdBar').style.width = Math.min(100, (C.score / C.target) * 100) + '%';
  $('pactos').innerHTML = C.pactos.map((k: string) => shop
    ? `<button class="pacto" data-sell="${k}">${PACTOS[k].n}<span>${PACTOS[k].d}</span><span style="color:var(--gold)">Vender por ${Math.floor(PACTOS[k].c / 2)}</span></button>`
    : `<div class="pacto">${PACTOS[k].n}<span>${PACTOS[k].d}</span></div>`).join('') || '<span style="color:var(--soft)">Sin pactos todavía (máximo 5)</span>';
  if (C.phase === 'play') {
    const s = C.sel.length ? scoreOf(selCards()) : null;
    const hid = C.sel.some((i: number) => C.hand[i].hid);
    $('cdMain').innerHTML = `<div id="cdPrev">${s ? (hid ? 'Hay cartas ocultas en tu selección: ¿te arriesgas?' : `${HANDS[s.t][0]} nv.${lvl(s.t)}: ${s.chips} × ${s.mult} = ${s.total}`) : 'Elige hasta 5 cartas'}</div>
      <div class="hand" id="cdHand">${C.hand.map((c: Card, i: number) => cardBtn(c, i, C.sel.includes(i), busy)).join('')}</div>
      <div class="acts" style="margin-top:12px"><button class="big" id="cdPlay" style="background:var(--pink);color:#2a0f1f" ${!C.sel.length || busy ? 'disabled' : ''}>Jugar mano</button><button class="big" id="cdDisc" style="background:var(--violet)" ${!C.sel.length || !C.discards || busy ? 'disabled' : ''}>Descartar</button><button class="item" id="cdSort">Ordenar por ${C.sort === 'r' ? 'palo' : 'número'}</button></div>
      <details style="margin-top:10px"><summary>Niveles de mano</summary><div class="pay">${ORDER.map((t) => { const h = HANDS[t], L = lvl(t) - 1; return `<span>${h[0]} nv.${L + 1}: ${h[1] + h[3] * L} × ${h[2] + h[4] * L}</span>`; }).join('')}</div></details>`;
  } else if (shop) {
    const full = C.pactos.length >= 5;
    $('cdMain').innerHTML = `<p class="lbl" style="margin-bottom:10px"><strong>Tienda de Mirra</strong>, pagas con fichas. Toca un pacto tuyo de arriba para venderlo.</p>
      <div class="shop">${C.shop.map((k: string) => `<button class="pacto" data-k="${k}" ${G.chips < PACTOS[k].c || full ? 'disabled' : ''}>${PACTOS[k].n} · ${PACTOS[k].c} fichas<span>${PACTOS[k].d}</span></button>`).join('') || '<span style="color:var(--soft)">No quedan pactos</span>'}</div>
      <div class="shop">${(C.brindis || []).map((t: string) => { const h = HANDS[t]; return `<button class="pacto" style="border-color:var(--pink)" data-b="${t}" ${G.chips < BRINDIS_COST ? 'disabled' : ''}>Brindis: ${h[0]} · ${BRINDIS_COST} fichas<span>Sube a nv.${lvl(t) + 1}: +${h[3]} base, +${h[4]} mult</span></button>`; }).join('')}</div>
      <div class="acts"><button class="item" id="cdReroll" ${G.chips < C.reroll ? 'disabled' : ''}>Cambiar ofertas<span>${C.reroll} fichas</span></button><button class="big" id="cdNext" style="background:var(--pink);color:#2a0f1f">Siguiente ronda</button></div>`;
  } else {
    $('cdMain').innerHTML = `<p class="lbl" style="margin-bottom:12px">Te quedaste en la ronda <strong>${C.ante}</strong>. Pierdes tus pactos y niveles.</p><div class="acts"><button class="big" id="cdNew" style="background:var(--pink);color:#2a0f1f">Nueva partida</button></div>`;
  }
}

export function bindCD() {
  $('pactos').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('[data-sell]') as HTMLElement | null;
    if (!b || G.cd?.phase !== 'shop') return;
    const k = b.dataset.sell!, C = G.cd, v = Math.floor(PACTOS[k].c / 2);
    C.pactos = C.pactos.filter((x: string) => x !== k); G.chips += v; sfx.item();
    say('think', `¿Me devuelves ${PACTOS[k].n}? Te doy ${v} fichas, ni una más.`); render();
  });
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
      selCards().forEach((c) => delete c.hid);
      const x = scoreOf(selCards()); st.busy = true;
      say(x.total >= C.target / 2 ? 'shock' : 'think', `${HANDS[x.t][0]} nv.${lvl(x.t)}: ${x.chips} × ${x.mult} = ${x.total}`); render(); tone(500, 0.1, 'triangle');
      await wait(900); st.busy = false; C.score += x.total; C.hands--; removeSel();
      if (C.score >= C.target) {
        const r = 25 + 10 * C.hands + (has('moneda') ? 15 : 0) + (C.boss ? 25 : 0); G.chips += r; sfx.ok();
        C.phase = 'shop'; fillShop();
        say('sick', C.boss ? `¿Me ganaste siendo jefa? Toma ${r} fichas... y dos shots para mí.` : `Llegaste a la meta... ganas ${r} fichas y yo bebo.`);
        chug('her', C.boss ? 2 : 1); C.ante++;
      } else if (!C.hands) { C.phase = 'lost'; say('happy', `Te faltaron ${C.target - C.score} puntos. Bebe, mortal.`); chug('you'); }
      render(); return;
    }
    if (b.dataset.k) {
      const k = b.dataset.k; G.chips -= PACTOS[k].c; C.pactos.push(k); C.shop = C.shop.filter((x: string) => x !== k);
      sfx.item(); say('smug', `Pacto sellado: ${PACTOS[k].n}. Siempre cobro mis pactos.`); render(); return;
    }
    if (b.dataset.b) {
      const t = b.dataset.b; G.chips -= BRINDIS_COST; C.levels[t] = lvl(t) + 1; C.brindis = C.brindis.filter((x: string) => x !== t);
      sfx.ok(); say('happy', `¡Salud por tu ${HANDS[t][0].toLowerCase()}! Ahora es nivel ${C.levels[t]}.`); render(); return;
    }
    if (b.id === 'cdReroll') { G.chips -= C.reroll; C.reroll += 2; fillShop(); say('think', 'Te traigo otra cosa de la bodega...'); render(); return; }
    if (b.id === 'cdNext') { startAnte(); render(); return; }
    if (b.id === 'cdNew') { newRun(); render(); }
  });
}
