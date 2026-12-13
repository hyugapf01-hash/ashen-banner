// Ashen Banner — the whole tactics simulation: map, units, movement, combat,
// abilities and the enemy AI. No DOM, no canvas: render.js draws this state and
// main.js feeds it clicks, so the rules can be play-tested headlessly.

import { BOARD, CLASSES, TERRAIN, ABILITY_COOLDOWN, CRIT_CHANCE, CRIT_BONUS, FLANK_BONUS, MAX_ROUNDS } from './config.js';
import { makeRng } from './random.js';

// The Ninth Ford: a river down the middle, one old bridge, pinewoods and high
// ground on both banks, a watchtower the heroes hold and ruins the raiders camp in.
export const MAP = [
  '..F..~..F..',
  '.F.H.~.H.F.',
  '...F.~..R..',
  'H....=....H',
  '..F..=..F..',
  '.T...~...R.',
  '..F..~..F..',
  '.H...~...H.',
  '..F..~..F..',
];

const ROSTER = [
  // id, name, class, team, x, y
  ['sera', 'Sera', 'knight', 'hero', 1, 4],
  ['wren', 'Wren', 'archer', 'hero', 0, 3],
  ['mira', 'Mira', 'mage', 'hero', 1, 5],
  ['tomas', 'Tomas', 'cleric', 'hero', 0, 5],
  ['pip', 'Pip', 'rogue', 'hero', 2, 4],
  ['r1', 'Raider', 'raider', 'foe', 8, 3],
  ['r2', 'Raider', 'raider', 'foe', 9, 5],
  ['r3', 'Raider', 'raider', 'foe', 7, 4],
  ['b1', 'Bowman', 'bowman', 'foe', 10, 2],
  ['b2', 'Bowman', 'bowman', 'foe', 10, 6],
  ['br', 'Brute', 'brute', 'foe', 8, 4],
  ['sh', 'Shaman', 'shaman', 'foe', 9, 4],
  ['varg', 'Captain Varg', 'captain', 'foe', 9, 3],
];

export const key = (x, y) => `${x},${y}`;
export const inBoard = (x, y) => x >= 0 && y >= 0 && x < BOARD.cols && y < BOARD.rows;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function createGame(seed = 1) {
  const units = ROSTER.map(([id, name, cls, team, x, y]) => {
    const c = CLASSES[cls];
    return {
      id, name, cls, team, x, y, px: x, py: y, // px/py: render position, slides toward x/y
      hp: c.hp, maxHp: c.hp, atk: c.atk, def: c.def, move: c.move,
      minRange: c.minRange, maxRange: c.maxRange, speed: c.speed,
      acted: false, moved: false, cooldown: 0, guard: 0, alive: true, flash: 0, lunge: 0, lungeDir: [0, 0],
    };
  });
  return {
    seed, rng: makeRng(seed), units,
    round: 1, phase: 'player', // player | enemy | over
    selectedId: null, mode: 'idle', // idle | move | action | target | healTarget | abilityTarget | shadowTarget
    reachable: new Map(), pathPreview: [], targets: [],
    hover: null, log: ['Hold the ford. Rout Captain Varg and his raiders.'],
    fx: [], banner: null, bannerT: 0, result: null,
    stats: { dealt: 0, taken: 0, kills: 0, heals: 0 },
    enemyQueue: [], enemyTimer: 0, time: 0,
  };
}

export const unitAt = (s, x, y) => s.units.find((u) => u.alive && u.x === x && u.y === y) || null;
export const byId = (s, id) => s.units.find((u) => u.id === id) || null;
export const terrainAt = (x, y) => TERRAIN[MAP[y][x]];
export const heroes = (s) => s.units.filter((u) => u.team === 'hero' && u.alive);
export const foes = (s) => s.units.filter((u) => u.team === 'foe' && u.alive);

/** Effective attack range: ranged units on high ground reach one tile farther. */
export function rangeOf(u) {
  const bonus = u.maxRange > 1 && MAP[u.y][u.x] === 'H' ? 1 : 0;
  return [u.minRange, u.maxRange + bonus];
}

function defenceOf(s, u) {
  return u.def + terrainAt(u.x, u.y).def + (u.guard > 0 ? 4 : 0);
}

/** Dijkstra over terrain costs. Allies can be passed through, foes block. */
export function reachableTiles(s, u) {
  const out = new Map([[key(u.x, u.y), { x: u.x, y: u.y, cost: 0, from: null }]]);
  const queue = [{ x: u.x, y: u.y, cost: 0 }];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBoard(x, y)) continue;
      const step = terrainAt(x, y).cost;
      if (!Number.isFinite(step)) continue;
      const occ = unitAt(s, x, y);
      if (occ && occ.team !== u.team) continue;
      const cost = cur.cost + step;
      if (cost > u.move) continue;
      const k = key(x, y);
      if (!out.has(k) || out.get(k).cost > cost) {
        out.set(k, { x, y, cost, from: key(cur.x, cur.y) });
        queue.push({ x, y, cost });
      }
    }
  }
  // Cannot stop on an occupied tile (other than your own start).
  for (const [k, t] of [...out]) {
    const occ = unitAt(s, t.x, t.y);
    if (occ && occ.id !== u.id) out.delete(k);
  }
  return out;
}

export function pathTo(reachable, x, y) {
  const path = [];
  let k = key(x, y);
  while (k && reachable.has(k)) {
    const t = reachable.get(k);
    path.unshift({ x: t.x, y: t.y });
    k = t.from;
  }
  return path;
}

/** Tiles a unit could strike from where it stands (for the attack overlay). */
export function attackTiles(s, u) {
  const [lo, hi] = rangeOf(u);
  const tiles = [];
  for (let y = 0; y < BOARD.rows; y++) for (let x = 0; x < BOARD.cols; x++) {
    const d = Math.abs(x - u.x) + Math.abs(y - u.y);
    if (d >= lo && d <= hi) tiles.push({ x, y });
  }
  return tiles;
}

export function targetsInRange(s, u, team) {
  const [lo, hi] = rangeOf(u);
  return s.units.filter((t) => t.alive && t.team === team && dist(u, t) >= lo && dist(u, t) <= hi);
}

/** Combat forecast, exactly what strike() will do before the crit roll. */
export function forecast(s, att, def) {
  let dmg = att.atk - defenceOf(s, def);
  let note = '';
  if (MAP[att.y][att.x] === 'H' && MAP[def.y][def.x] !== 'H') { dmg += 1; note = 'high ground +1'; }
  if (att.cls === 'rogue') {
    const flanked = s.units.some((a) => a.alive && a.team === att.team && a.id !== att.id && dist(a, def) === 1);
    if (flanked) { dmg += FLANK_BONUS; note = `flank +${FLANK_BONUS}`; }
  }
  dmg = Math.max(1, dmg);
  const [lo, hi] = rangeOf(def);
  const counter = dist(att, def) >= lo && dist(att, def) <= hi && def.hp > dmg
    ? Math.max(1, Math.floor((def.atk - defenceOf(s, att)) / 2)) : 0;
  return { dmg, counter, kills: dmg >= def.hp, note };
}

function addFx(s, fx) { s.fx.push({ t: 0, ...fx }); }
function log(s, line) { s.log.unshift(line); s.log = s.log.slice(0, 6); }

function hurt(s, target, amount, source) {
  target.hp -= amount;
  target.flash = 0.35;
  addFx(s, { kind: 'number', x: target.x, y: target.y, text: `-${amount}`, color: '#ffd9a0', life: 1.0 });
  addFx(s, { kind: 'burst', x: target.x, y: target.y, color: target.team === 'hero' ? '#7db6e8' : '#e8836a', life: 0.5 });
  if (source) {
    if (source.team === 'hero') s.stats.dealt += amount; else s.stats.taken += amount;
  }
  if (target.hp <= 0 && target.alive) {
    target.hp = 0; target.alive = false;
    if (source && source.team === 'hero') s.stats.kills += 1;
    addFx(s, { kind: 'ring', x: target.x, y: target.y, color: '#e8b34b', life: 0.8 });
    log(s, `${target.name} falls.`);
  }
}

function healUnit(s, target, amount, source) {
  const real = Math.min(amount, target.maxHp - target.hp);
  if (real <= 0) return 0;
  target.hp += real;
  if (source && source.team === 'hero') s.stats.heals += real;
  addFx(s, { kind: 'number', x: target.x, y: target.y, text: `+${real}`, color: '#9fe8ae', life: 1.0 });
  addFx(s, { kind: 'burst', x: target.x, y: target.y, color: '#7ed492', life: 0.5 });
  return real;
}

/** One attack, with counterattack if the defender survives and can reach back. */
export function strike(s, att, def) {
  const f = forecast(s, att, def);
  att.lunge = 0.28;
  att.lungeDir = [Math.sign(def.x - att.x), Math.sign(def.y - att.y)];
  let dmg = f.dmg;
  const crit = s.rng() < CRIT_CHANCE;
  if (crit) dmg += CRIT_BONUS;
  log(s, `${att.name} hits ${def.name} for ${dmg}${crit ? ' — critical!' : ''}`);
  hurt(s, def, dmg, att);
  if (def.alive && f.counter > 0) {
    def.lunge = 0.28;
    def.lungeDir = [Math.sign(att.x - def.x), Math.sign(att.y - def.y)];
    log(s, `${def.name} counters for ${f.counter}.`);
    hurt(s, att, f.counter, def);
  }
  checkEnd(s);
}

export function checkEnd(s) {
  if (s.phase === 'over') return true;
  if (foes(s).length === 0) {
    s.phase = 'over'; s.result = 'victory';
    log(s, 'The ford is held. The banner still flies.');
    return true;
  }
  if (heroes(s).length === 0 || s.round > MAX_ROUNDS) {
    s.phase = 'over'; s.result = 'defeat';
    log(s, heroes(s).length === 0 ? 'The banner falls.' : 'Night falls and the raiders slip away.');
    return true;
  }
  return false;
}

// ---- player actions -------------------------------------------------------

export function select(s, u) {
  s.selectedId = u ? u.id : null;
  s.mode = 'idle'; s.reachable = new Map(); s.targets = []; s.pathPreview = [];
  if (u && u.team === 'hero' && !u.acted && s.phase === 'player') {
    if (!u.moved) { s.reachable = reachableTiles(s, u); s.mode = 'move'; }
    else s.mode = 'action';
  }
}

export function moveSelectedTo(s, x, y) {
  const u = byId(s, s.selectedId);
  if (!u || !s.reachable.has(key(x, y))) return false;
  u.x = x; u.y = y; u.moved = true;
  s.reachable = new Map(); s.pathPreview = [];
  s.mode = 'action';
  return true;
}

export function finishUnit(s, u) {
  u.acted = true;
  if (s.selectedId === u.id) select(s, null);
  if (s.phase === 'player' && heroes(s).every((h) => h.acted)) endPlayerPhase(s);
}

export function useAbility(s, u, tx, ty) {
  if (u.cooldown > 0) return false;
  u.cooldown = ABILITY_COOLDOWN;
  if (u.cls === 'knight') {
    u.guard = 1;
    addFx(s, { kind: 'ring', x: u.x, y: u.y, color: '#7db6e8', life: 0.8 });
    log(s, `${u.name} raises her shield wall.`);
  } else if (u.cls === 'archer') {
    log(s, `${u.name} looses a volley.`);
    for (const t of foes(s).filter((f) => Math.abs(f.x - tx) <= 1 && Math.abs(f.y - ty) <= 1)) hurt(s, t, 5, u);
  } else if (u.cls === 'mage') {
    log(s, `${u.name} unleashes an ember nova.`);
    addFx(s, { kind: 'nova', x: u.x, y: u.y, color: '#e06a2c', life: 0.7 });
    for (const t of foes(s).filter((f) => dist(u, f) <= 1)) hurt(s, t, 6, u);
  } else if (u.cls === 'cleric') {
    log(s, `${u.name} calls the dawn renewal.`);
    for (const a of heroes(s)) healUnit(s, a, 6, u);
  } else if (u.cls === 'rogue') {
    u.x = tx; u.y = ty; u.px = tx; u.py = ty; u.moved = true;
    addFx(s, { kind: 'burst', x: tx, y: ty, color: '#c9a7e8', life: 0.5 });
    log(s, `${u.name} shadowsteps across the field.`);
    s.mode = 'action';
    return true; // rogue still gets her action after stepping
  }
  checkEnd(s);
  finishUnit(s, u);
  return true;
}

export function endPlayerPhase(s) {
  if (s.phase !== 'player') return;
  select(s, null);
  s.phase = 'enemy';
  s.banner = 'Raider phase'; s.bannerT = 1.1;
  s.enemyQueue = foes(s).sort((a, b) => b.speed - a.speed).map((u) => u.id);
  s.enemyTimer = 0.9;
}

function startPlayerPhase(s) {
  s.round += 1;
  if (checkEnd(s)) return;
  s.phase = 'player';
  s.banner = `Round ${s.round}`; s.bannerT = 1.1;
  for (const u of s.units) {
    u.acted = false; u.moved = false;
    if (u.cooldown > 0) u.cooldown -= 1;
    if (u.guard > 0) u.guard -= 1;
    if (u.alive && terrainAt(u.x, u.y).heal > 0) healUnit(s, u, terrainAt(u.x, u.y).heal, null);
  }
  log(s, `Round ${s.round} — your move.`);
}

// ---- enemy AI -------------------------------------------------------------
// Each raider scores every tile it can reach: a tile it can strike from beats
// one it cannot, kills beat wounds, wounded heroes are finished first, and
// standing in pinewood or on high ground is worth a little safety. The shaman
// mends the most wounded ally instead when one is badly hurt.

function aiAct(s, u) {
  if (!u.alive) return;
  if (u.cls === 'shaman') {
    const wounded = foes(s).filter((f) => f.id !== u.id && f.hp <= f.maxHp * 0.55)
      .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (wounded && dist(u, wounded) <= 3) {
      const reach = reachableTiles(s, u);
      let best = null;
      for (const t of reach.values()) {
        const d = Math.abs(t.x - wounded.x) + Math.abs(t.y - wounded.y);
        if (d >= 1 && d <= 2 && (!best || t.cost < best.cost)) best = t;
      }
      if (best) { u.x = best.x; u.y = best.y; }
      log(s, `${u.name} mends ${wounded.name}.`);
      healUnit(s, wounded, 8, u);
      return;
    }
  }
  const reach = reachableTiles(s, u);
  const guard = s.units.find((h) => h.alive && h.team === 'hero' && h.guard > 0);
  let best = null;
  for (const t of reach.values()) {
    const ghost = { ...u, x: t.x, y: t.y };
    const [lo, hi] = rangeOf(ghost);
    let score = -Math.min(...heroes(s).map((h) => Math.abs(h.x - t.x) + Math.abs(h.y - t.y))) * 2;
    score += terrainAt(t.x, t.y).def * 1.5;
    let target = null;
    for (const h of heroes(s)) {
      const d = Math.abs(h.x - t.x) + Math.abs(h.y - t.y);
      if (d < lo || d > hi) continue;
      const f = forecast(s, ghost, h);
      let value = 40 + f.dmg * 3 - f.counter * 2 + (f.kills ? 60 : 0) + (h.maxHp - h.hp);
      if (guard && h.id === guard.id) value += 25; // taunted by the shield wall
      if (!target || value > target.value) target = { h, value };
    }
    if (target) score += target.value;
    if (!best || score > best.score) best = { t, score, target: target ? target.h : null };
  }
  if (!best) return;
  u.x = best.t.x; u.y = best.t.y;
  if (best.target && best.target.alive) strike(s, u, best.target);
}

/** Advance timers, sliding sprites and the enemy phase. dt in seconds. */
export function tick(s, dt) {
  s.time += dt;
  if (s.bannerT > 0) s.bannerT -= dt;
  for (const u of s.units) {
    const k = Math.min(1, dt * 7);
    u.px += (u.x - u.px) * k;
    u.py += (u.y - u.py) * k;
    if (u.flash > 0) u.flash -= dt;
    if (u.lunge > 0) u.lunge -= dt;
  }
  for (const fx of s.fx) fx.t += dt;
  s.fx = s.fx.filter((fx) => fx.t < fx.life);
  if (s.phase === 'enemy') {
    s.enemyTimer -= dt;
    if (s.enemyTimer <= 0) {
      const next = s.enemyQueue.shift();
      if (next) {
        const u = byId(s, next);
        if (u && u.alive) aiAct(s, u);
        s.enemyTimer = 0.85;
        if (checkEnd(s)) return;
      } else {
        startPlayerPhase(s);
      }
    }
  }
}

/** Turn-order strip: everyone alive, fastest first, acted units dimmed. */
export function turnOrder(s) {
  return s.units.filter((u) => u.alive).slice().sort((a, b) => b.speed - a.speed || a.name.localeCompare(b.name));
}
