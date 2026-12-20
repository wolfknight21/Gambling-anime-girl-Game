import './styles.css';
import { $, G, st, say, render, hooks, MODE_LINES, type Mode } from './core';
import { sfx, musicStart, musicStop } from './audio';
import { createMirra } from './mirra';
import { renderRuleta, bindRuleta, newGame, herTurn } from './modes/ruleta';
import { renderBJ, bindBJ, val } from './modes/blackjack';
import { renderSL, bindSL } from './modes/slots';
import { renderCD, bindCD } from './modes/cartas';

hooks.renderers = { ruleta: renderRuleta, bj: renderBJ, sl: renderSL, cd: renderCD };
try { hooks.mirra = createMirra($('stage'), $('g3') as unknown as HTMLCanvasElement); }
catch (e) { console.warn('WebGL no disponible, Mirra no se muestra', e); }

bindRuleta(); bindBJ(); bindSL(); bindCD();

function goMode(m: Mode) { G.mode = m; G.endOn = 0; say('idle', MODE_LINES[m]()); render(); }

$('modes').addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-m]');
  if (!b || st.busy) return; sfx.click(); goMode(b.dataset.m as Mode);
});
$('ok').addEventListener('click', () => { G.endOn = 0; $('end').classList.remove('on'); render(); });

function setMusic(on: boolean) { G.music = on; on ? musicStart() : musicStop(); $('mus').textContent = 'Música: ' + (on ? 'sí' : 'no'); render(); }
$('mus').addEventListener('click', () => setMusic(!G.music));
$('mus').textContent = 'Música: ' + (G.music ? 'sí' : 'no');
$('menuB').addEventListener('click', () => { if (!st.busy) $('menu').classList.add('on'); });
$('menuMus').addEventListener('click', () => { $('menu').classList.remove('on'); setMusic(true); });
$('menuG').addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-m]');
  if (!b) return; sfx.click(); if (G.music) musicStart();
  $('menu').classList.remove('on'); goMode(b.dataset.m as Mode);
});

// Arranque: recupera la ruleta guardada si la hay
try { st.S = JSON.parse(localStorage.getItem('brindis-s') || 'null'); } catch {}
if (!st.S?.shots) newGame(); else st.S.ai = -1;
if (G.bj && !G.bj.done && val(G.bj.you) >= 21) G.bj.done = 1;
render();
if (G.mode === 'ruleta' && st.S.turn === 'her' && !st.S.over) herTurn();
