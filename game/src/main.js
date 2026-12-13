// Ashen Banner entry point: canvas scaling, mouse/keyboard input, the frame
// loop, and wiring clicks to world.js rules. Screenshot scenes via ?shot=.

import { FIELD, BOARD, BEST_KEY } from './config.js';
import {
  createGame, tick, select, moveSelectedTo, strike, useAbility, finishUnit,
  endPlayerPhase, byId, unitAt, targetsInRange, forecast, reachableTiles, pathTo, key,
} from './world.js';
import { drawTitle, drawPlay, drawOver, buttons, SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER } from './render.js';
import { sfx, toggleMute, isMuted } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shot = params.get('shot');

let state = createGame(seed);
let screen = SCREEN_TITLE;
let best = Number(localStorage.getItem(BEST_KEY) || 0) || null;
let undoPos = null; // {id,x,y} before the selected hero's move
let scale = 1, offsetX = 0, offsetY = 0;
let time = 0;

if (shot) {
  screen = stageShot(shot, state, tick);
  window.__shotReady = true;
}

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(innerWidth * dpr);
  canvas.height = Math.floor(innerHeight * dpr);
  scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
  offsetX = (canvas.width - FIELD.width * scale) / 2;
  offsetY = (canvas.height - FIELD.height * scale) / 2;
}
addEventListener('resize', resize);
resize();

function toLogical(ev) {
  const rect = canvas.getBoundingClientRect();
  const dpr = canvas.width / rect.width;
  return {
    x: ((ev.clientX - rect.left) * dpr - offsetX) / scale,
    y: ((ev.clientY - rect.top) * dpr - offsetY) / scale,
  };
}
const tileAt = (p) => {
  const x = Math.floor((p.x - BOARD.x) / BOARD.tile);
  const y = Math.floor((p.y - BOARD.y) / BOARD.tile);
  return x >= 0 && y >= 0 && x < BOARD.cols && y < BOARD.rows ? { x, y } : null;
};
const buttonAt = (p) => buttons.find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);

function announce() {
  const sel = byId(state, state.selectedId);
  status.textContent = state.phase === 'over'
    ? (state.result === 'victory' ? 'Victory. The ford is held.' : 'Defeat.')
    : `Round ${state.round}, ${state.phase} phase.${sel ? ` ${sel.name} selected, ${sel.hp} HP.` : ''}`;
}

function startGame() {
  state = createGame(seed + Math.floor(Math.random() * 100000));
  screen = SCREEN_PLAY;
  undoPos = null;
  sfx.phase();
  announce();
}

function selected() { return byId(state, state.selectedId); }

function doAbility() {
  const u = selected();
  if (!u || u.cooldown > 0) return;
  if (u.cls === 'archer') { state.mode = 'abilityTarget'; sfx.select(); return; }
  if (u.cls === 'rogue') { state.mode = 'shadowTarget'; sfx.select(); return; }
  sfx.ability();
  useAbility(state, u);
  afterAction();
}

function afterAction() {
  undoPos = null;
  if (state.phase === 'over') {
    screen = SCREEN_OVER;
    if (state.result === 'victory') {
      sfx.victory();
      if (!best || state.round < best) { best = state.round; localStorage.setItem(BEST_KEY, String(best)); }
    } else sfx.defeat();
  }
  announce();
}

function pressButton(id) {
  const u = selected();
  if (id === 'start' || id === 'restart') return startGame();
  if (state.phase !== 'player') return;
  if (id === 'endturn') { sfx.phase(); endPlayerPhase(state); announce(); return; }
  if (!u) return;
  if (id === 'attack') { state.mode = 'target'; sfx.select(); }
  else if (id === 'heal') { state.mode = 'healTarget'; sfx.select(); }
  else if (id === 'ability') doAbility();
  else if (id === 'stay') { u.moved = true; state.reachable = new Map(); state.mode = 'action'; sfx.select(); }
  else if (id === 'cancel') { state.mode = 'action'; sfx.select(); }
  else if (id === 'undo' && undoPos && undoPos.id === u.id) {
    u.x = undoPos.x; u.y = undoPos.y; u.moved = false; undoPos = null;
    select(state, u); sfx.move();
  } else if (id === 'wait') { sfx.select(); finishUnit(state, u); afterAction(); }
}

function clickTile(tile) {
  const s = state;
  if (s.phase !== 'player' || !tile) return;
  const clicked = unitAt(s, tile.x, tile.y);
  const u = selected();

  if (u && s.mode === 'move' && s.reachable.has(key(tile.x, tile.y)) && (!clicked || clicked.id === u.id)) {
    undoPos = { id: u.id, x: u.x, y: u.y };
    moveSelectedTo(s, tile.x, tile.y);
    sfx.move(); announce();
    return;
  }
  if (u && s.mode === 'target' && clicked && clicked.team === 'foe'
      && targetsInRange(s, u, 'foe').some((t) => t.id === clicked.id)) {
    const before = clicked.hp;
    strike(s, u, clicked);
    if (!clicked.alive) sfx.death(); else if (before - clicked.hp >= u.atk) sfx.crit(); else sfx.hit();
    finishUnit(s, u); afterAction();
    return;
  }
  if (u && s.mode === 'healTarget' && clicked && clicked.team === 'hero'
      && targetsInRange(s, u, 'hero').some((t) => t.id === clicked.id)) {
    clicked.hp = Math.min(clicked.maxHp, clicked.hp + 9);
    s.stats.heals += 9;
    s.fx.push({ kind: 'number', t: 0, life: 1, x: clicked.x, y: clicked.y, text: '+9', color: '#9fe8ae' });
    s.log.unshift(`${u.name} mends ${clicked.name}.`);
    sfx.heal();
    finishUnit(s, u); afterAction();
    return;
  }
  if (u && s.mode === 'abilityTarget') {
    sfx.ability();
    useAbility(s, u, tile.x, tile.y);
    afterAction();
    return;
  }
  if (u && s.mode === 'shadowTarget') {
    if (Math.abs(tile.x - u.x) + Math.abs(tile.y - u.y) <= 4 && !clicked) {
      sfx.ability();
      useAbility(s, u, tile.x, tile.y);
      announce();
    }
    return;
  }
  if (clicked) {
    if (clicked.team === 'hero') { undoPos = null; select(s, clicked); }
    else { s.selectedId = clicked.id; s.mode = 'idle'; s.reachable = new Map(); }
    sfx.select(); announce();
  } else if (u && s.mode === 'idle') {
    select(s, null);
  }
}

canvas.addEventListener('pointermove', (ev) => {
  const p = toLogical(ev);
  const tile = tileAt(p);
  state.hover = tile;
  const u = selected();
  if (u && state.mode === 'move' && tile && state.reachable.has(key(tile.x, tile.y))) {
    state.pathPreview = pathTo(state.reachable, tile.x, tile.y);
  } else state.pathPreview = [];
  canvas.style.cursor = buttonAt(p) ? 'pointer' : 'default';
});

canvas.addEventListener('pointerdown', (ev) => {
  const p = toLogical(ev);
  const b = buttonAt(p);
  if (b) { pressButton(b.id); return; }
  if (screen === SCREEN_PLAY) clickTile(tileAt(p));
});

addEventListener('keydown', (ev) => {
  const k = ev.key.toLowerCase();
  if (k === 'm') { toggleMute(); return; }
  if (screen === SCREEN_TITLE && (k === 'enter' || k === ' ')) return startGame();
  if (screen === SCREEN_OVER && (k === 'enter' || k === 'r')) return startGame();
  if (screen !== SCREEN_PLAY || state.phase !== 'player') return;
  if (k === 'e') { sfx.phase(); endPlayerPhase(state); announce(); }
  else if (k === 'escape') {
    const u = selected();
    if (u && state.mode !== 'move' && state.mode !== 'idle') state.mode = 'action';
    else select(state, null);
  } else if (k === 'tab') {
    ev.preventDefault();
    const ready = state.units.filter((u) => u.alive && u.team === 'hero' && !u.acted);
    if (ready.length) {
      const idx = ready.findIndex((u) => u.id === state.selectedId);
      select(state, ready[(idx + 1) % ready.length]);
      sfx.select(); announce();
    }
  } else if (k === '1') pressButton('attack');
  else if (k === '2') pressButton('ability');
  else if (k === '3') pressButton(selected() && selected().cls === 'cleric' ? 'heal' : 'wait');
});

function uiState() {
  const u = selected();
  const hoverUnit = state.hover ? unitAt(state, state.hover.x, state.hover.y) : null;
  let forecastUi = null;
  if (u && u.team === 'hero' && hoverUnit && hoverUnit.team === 'foe'
      && targetsInRange(state, u, 'foe').some((t) => t.id === hoverUnit.id)) {
    forecastUi = { ...forecast(state, u, hoverUnit), targetName: hoverUnit.name };
  }
  return {
    hoverUnit,
    forecast: forecastUi,
    muted: isMuted(),
    canAttack: !!(u && targetsInRange(state, u, 'foe').length),
    canHeal: !!(u && targetsInRange(state, u, 'hero').some((t) => t.hp < t.maxHp)),
    canUndo: !!(u && undoPos && undoPos.id === u.id),
  };
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  time += dt;
  if (screen === SCREEN_PLAY) {
    const wasPhase = state.phase;
    tick(state, dt);
    if (wasPhase === 'enemy' && state.phase === 'player') { sfx.phase(); announce(); }
    if (state.phase === 'over' && screen === SCREEN_PLAY) afterAction();
  } else if (screen === SCREEN_OVER) {
    tick(state, dt);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#17110b';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
  if (screen === SCREEN_TITLE) drawTitle(ctx, time, best);
  else if (screen === SCREEN_OVER) drawOver(ctx, state, time, best);
  else drawPlay(ctx, state, uiState(), time);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
announce();
