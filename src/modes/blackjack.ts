// Blackjack contra Mirra: si pierdes la mano bebes tú, si ganas bebe ella.
import { $, G, st, wait, say, render, chug, betBtns, betClick } from '../core';
import { sfx } from '../audio';

export const SUITS = ['♠', '♥', '♦', '♣'];
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

export function val(h: string[]) {
  let t = 0, a = 0;
  for (const c of h) { const r = c.slice(0, -1); t += r === 'A' ? (a++, 11) : 'JQK'.includes(r) ? 10 : +r; }
  while (t > 21 && a--) t -= 10;
  return t;
}
function deck() {
  const d: string[] = [];
  for (const s of SUITS) for (const r of RANKS) d.push(r + s);
  for (let i = d.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [d[i], d[j]] = [d[j], d[i]]; }
  return d;
}
const cardH = (c: string, hide = false) => hide ? '<div class="card back"></div>' : `<div class="card${/[♥♦]/.test(c) ? ' r' : ''}"><span>${c.slice(0, -1)}</span><i>${c.slice(-1)}</i></div>`;

export function renderBJ() {
  const b = G.bj, live = b && !b.done, busy = st.busy;
  $('bjH').innerHTML = b ? b.her.map((c: string, i: number) => cardH(c, i === 1 && live)).join('') : '';
  $('bjY').innerHTML = b ? b.you.map((c: string) => cardH(c)).join('') : '';
  $('bjHv').textContent = b ? (live ? '?' : String(val(b.her))) : '';
  $('bjYv').textContent = b ? String(val(b.you)) : '';
  betBtns('bjBets', live || busy);
  $('bjActs').innerHTML = live
    ? `<button class="big" id="hit" style="background:var(--pink);color:#2a0f1f" ${busy ? 'disabled' : ''}>Pedir</button><button class="big" id="stand" style="background:var(--gold);color:#2a1a00" ${busy ? 'disabled' : ''}>Plantarse</button>${b.you.length === 2 && G.chips >= b.bet ? `<button class="item" id="dbl" ${busy ? 'disabled' : ''}>Doblar<span>+${b.bet} fichas, una carta</span></button>` : ''}`
    : `<button class="big" id="deal" style="background:var(--pink);color:#2a0f1f" ${G.bet > G.chips || busy ? 'disabled' : ''}>Repartir (${G.bet} fichas)</button>`;
}

async function herPlay(nat = false) {
  const B = G.bj; st.busy = true; B.done = 1; render(); await wait(700);
  if (!nat) while (val(B.her) < 17) { B.her.push(B.d.pop()); sfx.click(); render(); await wait(700); }
  st.busy = false;
  const y = val(B.you), h = val(B.her);
  if (nat && !(h === 21 && B.her.length === 2)) return settle('bj');
  settle(h > 21 || y > h ? 'win' : y === h ? 'push' : 'lose');
}

function settle(r: 'bj' | 'win' | 'push' | 'lose' | 'bust') {
  const B = G.bj; B.done = 1;
  if (r === 'bj') { G.chips += Math.floor(B.bet * 2.5); chug('her', 2); say('sick', '¿Blackjack de entrada? Eso me cuesta dos shots...'); }
  if (r === 'win') { G.chips += B.bet * 2; chug('her'); say('sick', val(B.her) > 21 ? 'Me pasé... salud, supongo.' : 'Ganaste la mano. Ugh, bebo.'); }
  if (r === 'push') { G.chips += B.bet; say('idle', 'Empate. Nadie bebe. Qué aburrido.'); }
  if (r === 'lose' || r === 'bust') { chug('you'); say('happy', r === 'bust' ? '¡Te pasaste! A tu salud.' : 'La casa gana. Bebe, bebe.'); }
  render();
}

export function bindBJ() {
  $('bjBets').addEventListener('click', betClick);
  $('bjActs').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button') as HTMLButtonElement | null;
    if (!b || b.disabled || st.busy) return; sfx.click();
    const B = G.bj;
    if (b.id === 'deal') {
      if (G.bet > G.chips) return;
      G.chips -= G.bet; const d = deck();
      G.bj = { d, bet: G.bet, you: [d.pop(), d.pop()], her: [d.pop(), d.pop()], done: 0 };
      say('smug', 'Cartas sobre la mesa.');
      if (val(G.bj.you) === 21) { herPlay(true); return; }
      render();
    }
    if (b.id === 'hit') {
      B.you.push(B.d.pop()); const v = val(B.you);
      if (v > 21) return settle('bust');
      if (v === 21) { herPlay(); return; }
      say('think', v >= 17 ? '¿Seguro? Te tiemblan las manos.' : 'Otra carta, otro paso al abismo.'); render();
    }
    if (b.id === 'stand') herPlay();
    if (b.id === 'dbl') { G.chips -= B.bet; B.bet *= 2; B.you.push(B.d.pop()); if (val(B.you) > 21) return settle('bust'); herPlay(); }
  });
}
