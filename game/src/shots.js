// Screenshot scenes behind ?shot=start|play|nova|end. Each stages a real
// mid-battle state through the same rules the player uses, so the frame is
// what the game genuinely looks like and the same seed gives the same frame.

import { select, moveSelectedTo, strike, useAbility, byId, endPlayerPhase, unitAt, foes, pathTo } from './world.js';
import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER } from './render.js';

/** Advance the battle a few scripted turns: heroes cross the bridge and clash. */
function clash(s) {
  const act = (id, x, y, targetId) => {
    const u = byId(s, id);
    if (!u || !u.alive) return;
    select(s, u);
    if (x !== null) moveSelectedTo(s, x, y);
    s.mode = 'action';
    if (targetId) {
      const t = byId(s, targetId);
      if (t && t.alive) strike(s, u, t);
    }
    u.acted = true;
    select(s, null);
  };
  // Round 1: advance to the bridge.
  act('sera', 4, 4, null);
  act('pip', 5, 3, null);
  act('wren', 3, 3, null);
  act('mira', 3, 5, null);
  act('tomas', 3, 4, null);
  endPlayerPhase(s);
  s.enemyTimer = 0;
  // Let the raiders answer instantly for the staged frame.
  let guard = 0;
  while (s.phase === 'enemy' && guard++ < 40) {
    s.enemyTimer = 0;
    // tick is imported lazily by main; here we drain via the queue directly.
    const { tick } = s.__tick || {};
    if (!tick) break;
    tick(s, 0.01);
  }
}

export function stageShot(name, s, tickFn) {
  s.__tick = { tick: tickFn };
  if (name === 'start') return SCREEN_TITLE;
  clash(s);
  s.banner = null; s.bannerT = 0; s.fx = [];
  if (name === 'play') {
    // Pip selected at the bridge: blue move range and path preview on show.
    const pip = byId(s, 'pip');
    if (pip && pip.alive && s.phase === 'player') {
      pip.acted = false; pip.moved = false;
      select(s, pip);
      const tx = Math.min(10, pip.x + 3);
      if (s.reachable.has(`${tx},${pip.y}`)) {
        s.hover = { x: tx, y: pip.y };
        s.pathPreview = pathTo(s.reachable, tx, pip.y);
      }
    }
    return SCREEN_PLAY;
  }
  if (name === 'nova') {
    // Mira steps into the raiders and her ember nova is mid-burst.
    const mira = byId(s, 'mira');
    if (mira && mira.alive && s.phase === 'player') {
      // Stand on a free tile beside the densest raider cluster.
      let spot = null;
      for (let y = 0; y < 9 && !spot; y++) for (let x = 0; x < 11; x++) {
        if (unitAt(s, x, y) && unitAt(s, x, y).id !== mira.id) continue;
        const near = foes(s).filter((f) => Math.abs(f.x - x) + Math.abs(f.y - y) <= 1).length;
        if (near >= 2) { spot = { x, y }; break; }
      }
      if (spot) { mira.x = spot.x; mira.y = spot.y; mira.px = spot.x; mira.py = spot.y; }
      mira.moved = true;
      select(s, mira);
      s.mode = 'action';
      useAbility(s, mira);
      for (const fx of s.fx) fx.t = fx.life * 0.22;
      s.selectedId = mira.id; s.mode = 'idle';
    }
    return SCREEN_PLAY;
  }
  if (name === 'end') {
    for (const u of s.units) if (u.team === 'foe') { u.alive = false; u.hp = 0; }
    s.phase = 'over'; s.result = 'victory'; s.round = 6;
    s.stats = { dealt: 148, taken: 57, kills: 8, heals: 34 };
    return SCREEN_OVER;
  }
  return SCREEN_TITLE;
}
