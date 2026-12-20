// Tragamonedas: tres iguales pagan, las calaveras te hacen beber.
import { $, G, st, pick, wait, say, render, chug, betBtns, betClick } from '../core';
import { sfx, tone } from '../audio';

const SYM: Record<string, [string, string, number]> = {
  '7': ['7', 's7', 20], P: ['', 'sp', 10], D: ['♦', 'sd', 8], S: ['★', 'ss', 6], H: ['♥', 'sh', 5], L: ['☾', 'sl', 4], K: ['☠\uFE0E', 'sk', 0],
};
const STRIP = '77PPDDDSSSSHHHHHLLLLLLKKKK'.split('');
const shotI = '<svg viewBox="0 0 46 62" width="0.8em" height="1em"><path d="M4 4H42L37 58H9Z" fill="#fff" stroke="#2a1230" stroke-width="3"/><path d="M7 18H39L36.5 55H9.5Z" fill="#ff5fa8"/></svg>';
const symH = (k: string) => `<span class="${SYM[k][1]}">${k === 'P' ? shotI : SYM[k][0]}</span>`;
let reels: string[] = G.reels || ['7', '7', '7'];

export function renderSL() {
  $('reels').innerHTML = reels.map((k) => `<div class="reel${st.busy ? ' spin' : ''}">${symH(k)}</div>`).join('');
  betBtns('slBets', st.busy);
  $('spin').disabled = st.busy || G.bet > G.chips;
  $('spin').textContent = `Girar (${G.bet} fichas)`;
  $('pay').innerHTML = Object.keys(SYM).filter((k) => k !== 'K').map((k) => `<span>${symH(k)}${symH(k)}${symH(k)} paga ×${SYM[k][2]}</span>`).join('') + '<span>Dos iguales ×2</span>';
}

async function spin() {
  if (st.busy || G.bet > G.chips) return;
  G.chips -= G.bet; st.busy = true; say('think', 'Gira, gira, gira...');
  const fin = [0, 1, 2].map(() => pick(STRIP));
  for (let t = 0; t < 18; t++) {
    reels = reels.map((_, i) => (t >= 8 + i * 4 ? fin[i] : pick(STRIP)));
    render(); tone(400 + t * 30, 0.04, 'square', 0.03); await wait(70);
  }
  st.busy = false; reels = fin; G.reels = fin;
  const c: Record<string, number> = {}; fin.forEach((k) => (c[k] = (c[k] || 0) + 1));
  const top = Object.keys(c).find((k) => c[k] === 3), two = Object.keys(c).find((k) => c[k] === 2 && k !== 'K');
  if (top && top !== 'K') {
    const w = G.bet * SYM[top][2]; G.chips += w; sfx.ok();
    if (top === 'P') { chug('her', 2); say('sick', `¡Tres shots! Ganas ${w} y yo... me los tomo. Ugh.`); }
    else say(top === '7' ? 'shock' : 'think', `Ganas ${w} fichas. Mi máquina me traiciona.`);
  } else if (top === 'K') { chug('you', 2); say('happy', '¡Triple calavera! Dos shots malditos para ti.'); }
  else if (two) { G.chips += G.bet * 2; sfx.ok(); say('idle', `Par. Recuperas ${G.bet * 2} fichas.`); }
  else {
    const k = c.K || 0; if (k) chug('you', k);
    say('smug', k ? `Sin premio y ${k === 1 ? 'una calavera' : 'dos calaveras'}. Bebe.` : 'Nada. La máquina tiene hambre.');
  }
  render();
}

export function bindSL() {
  $('slBets').addEventListener('click', betClick);
  $('spin').addEventListener('click', spin);
}
