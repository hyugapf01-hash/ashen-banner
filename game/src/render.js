// Ashen Banner renderer: painted canvas battlefield, parchment side panel,
// title and victory screens. Draws world.js state; registers clickable
// buttons in `buttons` for main.js to hit-test.

import { FIELD, BOARD, PANEL, PALETTE, FONT, FONT_UI, CLASSES, MAX_ROUNDS } from './config.js';
import { MAP, byId, terrainAt, turnOrder, forecast, attackTiles, key } from './world.js';
import { tileHash } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';
export let buttons = [];

const tilePx = (x, y) => [BOARD.x + x * BOARD.tile, BOARD.y + y * BOARD.tile];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'left', font = FONT_UI, weight = '') {
  ctx.font = `${weight} ${size}px ${font}`.trim();
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

// ---- terrain --------------------------------------------------------------

const TILE_FILL = {
  '.': ['#7d9b4e', '#74934a'], F: ['#5d8142', '#54763c'], H: ['#a08b57', '#96804f'],
  '~': ['#3d6f8e', '#35647f'], '=': ['#8a6b42', '#7d6039'], T: ['#8f8a7a', '#837e6e'], R: ['#8d8574', '#7f7766'],
};

function drawTree(ctx, cx, cy, s, tone) {
  ctx.fillStyle = '#5a4028';
  ctx.fillRect(cx - 2 * s, cy + 6 * s, 4 * s, 8 * s);
  ctx.fillStyle = tone;
  for (let i = 0; i < 3; i++) {
    const w = (15 - i * 3.5) * s, top = cy - (16 - i * 8) * s;
    ctx.beginPath();
    ctx.moveTo(cx - w, top + 14 * s); ctx.lineTo(cx, top); ctx.lineTo(cx + w, top + 14 * s);
    ctx.closePath(); ctx.fill();
  }
}

function drawTile(ctx, x, y, time) {
  const [px, py] = tilePx(x, y);
  const t = BOARD.tile;
  const code = MAP[y][x];
  const fills = TILE_FILL[code];
  ctx.fillStyle = fills[(x + y) % 2];
  ctx.fillRect(px, py, t, t);
  const h1 = tileHash(x, y, 1), h2 = tileHash(x, y, 2), h3 = tileHash(x, y, 3);
  if (code === '.' || code === 'F') { // grass flecks
    ctx.strokeStyle = 'rgba(46,74,30,0.5)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 4; i++) {
      const gx = px + 8 + tileHash(x, y, 10 + i) * (t - 16);
      const gy = py + 10 + tileHash(x, y, 20 + i) * (t - 14);
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + 2, gy - 6); ctx.stroke();
    }
  }
  if (code === 'F') {
    drawTree(ctx, px + t * (0.3 + h1 * 0.15), py + t * 0.42, 1.15, '#2f5a30');
    drawTree(ctx, px + t * (0.68 + h2 * 0.12), py + t * 0.66, 1.3, '#38663a');
    drawTree(ctx, px + t * 0.5, py + t * 0.85, 0.95, '#2a522c');
  } else if (code === 'H') {
    ctx.fillStyle = 'rgba(90,72,40,0.55)';
    ctx.beginPath();
    ctx.moveTo(px + 6, py + t - 8); ctx.lineTo(px + t / 2, py + 10); ctx.lineTo(px + t - 6, py + t - 8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,244,214,0.75)';
    ctx.beginPath();
    ctx.moveTo(px + t / 2 - 9, py + 24); ctx.lineTo(px + t / 2, py + 10); ctx.lineTo(px + t / 2 + 9, py + 24);
    ctx.closePath(); ctx.fill();
  } else if (code === '~') {
    ctx.strokeStyle = 'rgba(190,225,245,0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 14 + i * 18 + Math.sin(time * 1.6 + x + i * 2) * 2;
      ctx.beginPath();
      ctx.moveTo(px + 6 + h1 * 10, wy);
      ctx.quadraticCurveTo(px + t / 2, wy - 5, px + t - 8 - h2 * 8, wy);
      ctx.stroke();
    }
  } else if (code === '=') {
    ctx.fillStyle = '#6d5130';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 3, py + 6 + i * 15, t - 6, 9);
    ctx.fillStyle = '#543d22';
    ctx.fillRect(px + 4, py + 2, 6, t - 4); ctx.fillRect(px + t - 10, py + 2, 6, t - 4);
  } else if (code === 'T') {
    ctx.fillStyle = '#6f6a5c';
    ctx.fillRect(px + 14, py + 16, t - 28, t - 22);
    ctx.fillStyle = '#7e7869';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 12 + i * 12, py + 8, 8, 12);
    ctx.fillStyle = '#3f7fbf';
    ctx.beginPath();
    ctx.moveTo(px + t / 2, py + 2); ctx.lineTo(px + t / 2 + 16, py + 8); ctx.lineTo(px + t / 2, py + 14);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#4a4234'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px + t / 2, py + 2); ctx.lineTo(px + t / 2, py + 18); ctx.stroke();
  } else if (code === 'R') {
    ctx.fillStyle = 'rgba(70,63,50,0.8)';
    ctx.fillRect(px + 10 + h1 * 8, py + t - 24, 16, 16);
    ctx.fillRect(px + t - 28, py + t - 18 - h2 * 8, 13, 12);
    ctx.fillRect(px + 24, py + 12 + h3 * 8, 10, 20);
  }
  ctx.strokeStyle = 'rgba(28,23,16,0.22)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, t - 1, t - 1);
}

// ---- units ----------------------------------------------------------------

function drawClassIcon(ctx, cls, cx, cy, s, color) {
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 2.6 * s; ctx.lineCap = 'round';
  if (cls === 'knight' || cls === 'raider' || cls === 'captain') { // sword + shield
    ctx.beginPath(); ctx.moveTo(cx - 7 * s, cy + 8 * s); ctx.lineTo(cx + 8 * s, cy - 9 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 2 * s, cy - 10 * s); ctx.lineTo(cx + 9 * s, cy - 9 * s); ctx.lineTo(cx + 8 * s, cy - 2 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - 10 * s, cy - 6 * s); ctx.lineTo(cx - 3 * s, cy - 8 * s); ctx.lineTo(cx - 3 * s, cy + 2 * s);
    ctx.quadraticCurveTo(cx - 3 * s, cy + 8 * s, cx - 10 * s, cy + 10 * s); ctx.closePath(); ctx.fill();
  } else if (cls === 'archer' || cls === 'bowman') { // bow
    ctx.beginPath(); ctx.arc(cx - 2 * s, cy, 11 * s, -1.15, 1.15); ctx.stroke();
    ctx.lineWidth = 1.4 * s;
    ctx.beginPath(); ctx.moveTo(cx + 3.5 * s, cy - 10 * s); ctx.lineTo(cx + 3.5 * s, cy + 10 * s); ctx.stroke();
    ctx.lineWidth = 2.2 * s;
    ctx.beginPath(); ctx.moveTo(cx - 8 * s, cy); ctx.lineTo(cx + 10 * s, cy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 10 * s, cy); ctx.lineTo(cx + 5 * s, cy - 3.5 * s); ctx.lineTo(cx + 5 * s, cy + 3.5 * s); ctx.closePath(); ctx.fill();
  } else if (cls === 'mage' || cls === 'shaman') { // staff + orb
    ctx.beginPath(); ctx.moveTo(cx - 6 * s, cy + 11 * s); ctx.lineTo(cx + 5 * s, cy - 6 * s); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx + 7 * s, cy - 9 * s, 4.6 * s, 0, Math.PI * 2); ctx.fill();
  } else if (cls === 'cleric') { // dawn cross
    ctx.fillRect(cx - 2.2 * s, cy - 11 * s, 4.4 * s, 22 * s);
    ctx.fillRect(cx - 8 * s, cy - 5 * s, 16 * s, 4.4 * s);
  } else if (cls === 'rogue') { // twin daggers
    ctx.beginPath(); ctx.moveTo(cx - 9 * s, cy + 9 * s); ctx.lineTo(cx + 6 * s, cy - 8 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 9 * s, cy + 9 * s); ctx.lineTo(cx - 6 * s, cy - 8 * s); ctx.stroke();
  } else if (cls === 'brute') { // axe
    ctx.beginPath(); ctx.moveTo(cx - 6 * s, cy + 11 * s); ctx.lineTo(cx + 6 * s, cy - 9 * s); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx + 4 * s, cy - 6 * s, 8 * s, -0.4, 1.7); ctx.lineTo(cx + 4 * s, cy - 6 * s); ctx.closePath(); ctx.fill();
  }
}

function drawUnit(ctx, s, u, time) {
  const [px, py] = tilePx(u.px, u.py);
  const t = BOARD.tile;
  let cx = px + t / 2, cy = py + t / 2 - 2;
  if (u.lunge > 0) {
    const k = Math.sin((0.28 - u.lunge) / 0.28 * Math.PI) * 14;
    cx += u.lungeDir[0] * k; cy += u.lungeDir[1] * k;
  }
  const bob = u.acted ? 0 : Math.sin(time * 2.4 + u.x * 1.7 + u.y) * 1.6;
  cy += bob;
  // shadow
  ctx.fillStyle = 'rgba(20,16,8,0.35)';
  ctx.beginPath(); ctx.ellipse(cx, py + t - 9, 19, 6, 0, 0, Math.PI * 2); ctx.fill();
  const hero = u.team === 'hero';
  const r = u.cls === 'brute' || u.cls === 'captain' ? 24 : 21;
  const grad = ctx.createRadialGradient(cx - 7, cy - 9, 4, cx, cy, r + 4);
  grad.addColorStop(0, hero ? '#6ea8d8' : '#d87a6a');
  grad.addColorStop(1, hero ? PALETTE.heroDark : PALETTE.foeDark);
  ctx.fillStyle = u.flash > 0 ? '#fff3d6' : grad;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = u.id === s.selectedId ? PALETTE.gold : (hero ? '#dceeff' : '#ffd9cf');
  ctx.stroke();
  if (u.guard > 0) {
    ctx.strokeStyle = 'rgba(125,182,232,0.9)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, r + 5, -0.6, Math.PI + 0.6); ctx.stroke();
  }
  drawClassIcon(ctx, u.cls, cx, cy, 1, '#fff8e8');
  if (u.acted && s.phase === 'player') {
    ctx.fillStyle = 'rgba(24,20,14,0.45)';
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  }
  // hp bar
  const w = 44, frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = 'rgba(20,16,8,0.75)';
  roundRect(ctx, cx - w / 2, py + t - 13, w, 7, 3); ctx.fill();
  ctx.fillStyle = frac > 0.5 ? '#7ed492' : frac > 0.25 ? '#e8b34b' : '#e5534b';
  if (frac > 0) { roundRect(ctx, cx - w / 2 + 1, py + t - 12, (w - 2) * frac, 5, 2); ctx.fill(); }
  text(ctx, String(u.hp), cx, py + t - 21, 12, '#fff8e8', 'center', FONT_UI, 'bold');
}

// ---- panel ----------------------------------------------------------------

function button(ctx, id, x, y, w, h, label, opts = {}) {
  const enabled = opts.enabled !== false;
  ctx.fillStyle = !enabled ? '#3a2f21' : opts.primary ? PALETTE.ember : '#46351f';
  roundRect(ctx, x, y, w, h, 8); ctx.fill();
  ctx.strokeStyle = opts.primary && enabled ? PALETTE.gold : PALETTE.panelEdge;
  ctx.lineWidth = 1.6; roundRect(ctx, x, y, w, h, 8); ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2, opts.size || 16, enabled ? PALETTE.text : PALETTE.muted, 'center', FONT_UI, 'bold');
  if (enabled) buttons.push({ id, x, y, w, h });
}

function drawPanel(ctx, s, ui) {
  const { x, y, width, height } = PANEL;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, width, height, 14); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2;
  roundRect(ctx, x, y, width, height, 14); ctx.stroke();

  text(ctx, 'ASHEN BANNER', x + 22, y + 30, 25, PALETTE.gold, 'left', FONT, 'bold');
  const phaseLabel = s.phase === 'player' ? 'Your phase' : s.phase === 'enemy' ? 'Raider phase' : 'Battle over';
  text(ctx, `Round ${Math.min(s.round, MAX_ROUNDS)}/${MAX_ROUNDS} · ${phaseLabel}`, x + width - 22, y + 30, 16, PALETTE.parchment, 'right');
  text(ctx, 'Objective: rout Captain Varg and every raider.', x + 22, y + 56, 14.5, PALETTE.muted);

  // turn order strip
  text(ctx, 'TURN ORDER', x + 22, y + 84, 12, PALETTE.muted, 'left', FONT_UI, 'bold');
  const order = turnOrder(s);
  order.forEach((u, i) => {
    const cx = x + 40 + i * 33, cy = y + 112;
    ctx.fillStyle = u.team === 'hero' ? PALETTE.heroDark : PALETTE.foeDark;
    ctx.beginPath(); ctx.arc(cx, cy, 14, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = u.id === s.selectedId ? PALETTE.gold : 'rgba(246,236,212,0.5)';
    ctx.lineWidth = u.id === s.selectedId ? 2.6 : 1.2;
    ctx.beginPath(); ctx.arc(cx, cy, 14, 0, Math.PI * 2); ctx.stroke();
    drawClassIcon(ctx, u.cls, cx, cy, 0.62, '#fff8e8');
    if (u.acted && u.team === 'hero') {
      ctx.fillStyle = 'rgba(24,20,14,0.55)';
      ctx.beginPath(); ctx.arc(cx, cy, 14, 0, Math.PI * 2); ctx.fill();
    }
    text(ctx, String(u.speed), cx, cy + 24, 11, PALETTE.muted, 'center');
  });

  const sel = byId(s, s.selectedId);
  const hoverUnit = ui.hoverUnit;
  const focus = sel || hoverUnit;
  let cy = y + 158;
  if (focus) {
    const c = CLASSES[focus.cls];
    ctx.fillStyle = 'rgba(246,236,212,0.06)';
    roundRect(ctx, x + 18, cy, width - 36, 118, 10); ctx.fill();
    text(ctx, `${focus.name} — ${c.label}`, x + 34, cy + 24, 20, PALETTE.parchment, 'left', FONT, 'bold');
    text(ctx, focus.team === 'hero' ? 'Hero' : 'Raider', x + width - 34, cy + 24, 14,
      focus.team === 'hero' ? '#8fc3ee' : '#f0a08f', 'right', FONT_UI, 'bold');
    const range = focus.minRange === focus.maxRange ? `${focus.maxRange}` : `${focus.minRange}–${focus.maxRange}`;
    text(ctx, `HP ${focus.hp}/${focus.maxHp}   ATK ${focus.atk}   DEF ${focus.def}   MOVE ${focus.move}   RANGE ${range}`,
      x + 34, cy + 52, 15.5, PALETTE.text);
    const terr = terrainAt(focus.x, focus.y);
    text(ctx, `Standing: ${terr.name}${terr.def ? ` (+${terr.def} DEF)` : ''}${terr.heal ? `, heals ${terr.heal}/round` : ''}`,
      x + 34, cy + 76, 14.5, PALETTE.muted);
    if (c.ability) {
      text(ctx, `${c.ability}${focus.cooldown > 0 ? ` (ready in ${focus.cooldown})` : ' — ready'}: ${c.abilityText}`,
        x + 34, cy + 99, 13.5, focus.cooldown > 0 ? PALETTE.muted : PALETTE.gold);
    }
    cy += 130;
  } else {
    text(ctx, 'Select a hero to move and strike.', x + 22, cy + 20, 16, PALETTE.parchment);
    text(ctx, 'Blue tiles: move. Red tiles: strike range.', x + 22, cy + 46, 14.5, PALETTE.muted);
    text(ctx, 'Pinewood +2 DEF · high ground extends range ·', x + 22, cy + 70, 14.5, PALETTE.muted);
    text(ctx, 'watchtower heals. Rogue flanks for +3.', x + 22, cy + 92, 14.5, PALETTE.muted);
    cy += 118;
  }

  // forecast
  if (ui.forecast) {
    const f = ui.forecast;
    ctx.fillStyle = 'rgba(224,106,44,0.16)';
    roundRect(ctx, x + 18, cy, width - 36, 54, 10); ctx.fill();
    text(ctx, `Strike ${f.targetName}: ${f.dmg} damage${f.kills ? ' — lethal' : ''}${f.note ? ` (${f.note})` : ''}`,
      x + 34, cy + 18, 16, PALETTE.parchment, 'left', FONT_UI, 'bold');
    text(ctx, f.counter > 0 ? `Counterattack: ${f.counter} back` : 'No counterattack', x + 34, cy + 40, 14, PALETTE.muted);
    cy += 64;
  }

  // action buttons
  if (sel && sel.team === 'hero' && !sel.acted && s.phase === 'player') {
    const bw = (width - 48) / 2;
    if (s.mode === 'action' || s.mode === 'target' || s.mode === 'healTarget' || s.mode === 'abilityTarget') {
      button(ctx, 'attack', x + 18, cy, bw, 42, '⚔ Attack', { primary: s.mode === 'target', enabled: ui.canAttack });
      button(ctx, 'ability', x + 30 + bw, cy, bw, 42,
        sel.cooldown > 0 ? `${CLASSES[sel.cls].ability} (${sel.cooldown})` : `✦ ${CLASSES[sel.cls].ability}`,
        { enabled: sel.cooldown === 0 });
      cy += 52;
      if (sel.cls === 'cleric') {
        button(ctx, 'heal', x + 18, cy, bw, 42, '✚ Heal ally', { primary: s.mode === 'healTarget', enabled: ui.canHeal });
        button(ctx, 'wait', x + 30 + bw, cy, bw, 42, 'Wait');
      } else {
        button(ctx, 'wait', x + 18, cy, bw, 42, 'Wait');
        button(ctx, 'undo', x + 30 + bw, cy, bw, 42, 'Undo move', { enabled: ui.canUndo });
      }
      cy += 52;
    } else if (s.mode === 'move') {
      text(ctx, 'Click a blue tile to move, or stay and act.', x + 22, cy + 16, 15, PALETTE.parchment);
      cy += 36;
      button(ctx, 'stay', x + 18, cy, bw, 42, 'Stay & act');
      button(ctx, 'wait', x + 30 + bw, cy, bw, 42, 'Wait');
      cy += 52;
    } else if (s.mode === 'shadowTarget') {
      text(ctx, 'Shadowstep: click a tile within 4.', x + 22, cy + 16, 15, PALETTE.parchment);
      cy += 36;
      button(ctx, 'cancel', x + 18, cy, bw, 42, 'Cancel');
      cy += 52;
    }
  }

  // battle log
  const logY = y + height - 132;
  text(ctx, 'BATTLE LOG', x + 22, logY, 12, PALETTE.muted, 'left', FONT_UI, 'bold');
  s.log.slice(0, 3).forEach((line, i) => {
    text(ctx, line, x + 22, logY + 24 + i * 21, 14, i === 0 ? PALETTE.parchment : PALETTE.muted);
  });

  if (s.phase === 'player') {
    button(ctx, 'endturn', x + 18, y + height - 56, width - 36, 42, 'End turn  (E)', { primary: true });
  }
  text(ctx, ui.muted ? 'M: unmute' : 'M: mute · Tab: next hero · Esc: cancel', x + width - 22, y + 84, 12, PALETTE.muted, 'right');
}

// ---- screens --------------------------------------------------------------

function drawBackdrop(ctx, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  grad.addColorStop(0, '#241a2e');
  grad.addColorStop(0.45, '#4a2c33');
  grad.addColorStop(0.75, '#8a4b2d');
  grad.addColorStop(1, '#2a2118');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // low sun
  const sun = ctx.createRadialGradient(640, 470, 10, 640, 470, 260);
  sun.addColorStop(0, 'rgba(255,205,120,0.95)');
  sun.addColorStop(0.25, 'rgba(240,150,70,0.55)');
  sun.addColorStop(1, 'rgba(240,150,70,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.fillStyle = '#ffd9a0';
  ctx.beginPath(); ctx.arc(640, 470, 52, 0, Math.PI * 2); ctx.fill();
  // mountain silhouettes
  for (const [base, amp, color] of [[500, 150, '#3a2733'], [560, 110, '#2c1e28'], [640, 80, '#1e151d']]) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(0, FIELD.height);
    for (let x = 0; x <= FIELD.width; x += 80) {
      ctx.lineTo(x, base - Math.abs(Math.sin(x * 0.011 + base)) * amp - tileHash(x, base) * 30);
    }
    ctx.lineTo(FIELD.width, FIELD.height);
    ctx.closePath(); ctx.fill();
  }
  // drifting embers
  ctx.fillStyle = 'rgba(255,180,90,0.8)';
  for (let i = 0; i < 40; i++) {
    const ex = (tileHash(i, 7) * FIELD.width + time * (12 + i % 5 * 4)) % FIELD.width;
    const ey = FIELD.height - ((tileHash(i, 9) * FIELD.height + time * 26) % FIELD.height);
    ctx.beginPath(); ctx.arc(ex, ey, 1.6 + (i % 3), 0, Math.PI * 2); ctx.fill();
  }
}

function drawBannerFlag(ctx, cx, top, scale, time) {
  ctx.strokeStyle = '#17110b'; ctx.lineWidth = 7 * scale; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx, top); ctx.lineTo(cx, top + 300 * scale); ctx.stroke();
  const wave = Math.sin(time * 2.2) * 8 * scale;
  ctx.fillStyle = '#274e78';
  ctx.beginPath();
  ctx.moveTo(cx, top + 6 * scale);
  ctx.quadraticCurveTo(cx + 80 * scale, top - 6 * scale + wave, cx + 150 * scale, top + 26 * scale + wave);
  ctx.quadraticCurveTo(cx + 80 * scale, top + 52 * scale + wave, cx, top + 86 * scale);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 3 * scale; ctx.stroke();
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath(); ctx.arc(cx + 52 * scale, top + 40 * scale + wave * 0.5, 13 * scale, 0, Math.PI * 2); ctx.fill();
}

export function drawTitle(ctx, time, best) {
  buttons = [];
  drawBackdrop(ctx, time);
  drawBannerFlag(ctx, 118, 235, 1.05, time);
  drawBannerFlag(ctx, 1062, 255, 0.85, time + 1.4);
  text(ctx, 'ASHEN BANNER', 640, 205, 96, PALETTE.parchment, 'center', FONT, 'bold');
  text(ctx, 'Tactics of the Ninth Ford', 640, 272, 34, PALETTE.gold, 'center', FONT, 'italic');
  text(ctx, 'Five heroes. One bridge. Captain Varg\'s raiders hold the far bank —', 640, 345, 21, PALETTE.text, 'center');
  text(ctx, 'use pinewood, high ground and the watchtower to rout them all.', 640, 376, 21, PALETTE.text, 'center');
  // hero roster chips
  const roster = [['knight', 'Sera'], ['archer', 'Wren'], ['mage', 'Mira'], ['cleric', 'Tomas'], ['rogue', 'Pip']];
  roster.forEach(([cls, name], i) => {
    const cx = 640 + (i - 2) * 128, cy = 462;
    ctx.fillStyle = PALETTE.heroDark;
    ctx.beginPath(); ctx.arc(cx, cy, 34, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#dceeff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, 34, 0, Math.PI * 2); ctx.stroke();
    drawClassIcon(ctx, cls, cx, cy, 1.5, '#fff8e8');
    text(ctx, name, cx, cy + 56, 17, PALETTE.parchment, 'center', FONT, 'bold');
    text(ctx, CLASSES[cls].label, cx, cy + 78, 13, PALETTE.muted, 'center');
  });
  button(ctx, 'start', 490, 580, 300, 58, '⚔  To battle', { primary: true, size: 22 });
  text(ctx, 'Click a hero, click a blue tile, then strike. E ends the turn.', 640, 672, 15, PALETTE.muted, 'center');
  if (best) text(ctx, `Fastest victory: ${best} rounds`, 640, 696, 14, PALETTE.gold, 'center');
}

export function drawOver(ctx, s, time, best) {
  drawPlay(ctx, s, { hoverUnit: null, forecast: null, muted: false }, time);
  ctx.fillStyle = 'rgba(18,13,9,0.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const win = s.result === 'victory';
  text(ctx, win ? 'THE FORD IS HELD' : 'THE BANNER FALLS', 640, 215, 72,
    win ? PALETTE.gold : '#e8836a', 'center', FONT, 'bold');
  text(ctx, win ? `Captain Varg's raiders are routed in ${s.round} rounds.` : 'The raiders take the crossing — this time.',
    640, 282, 23, PALETTE.text, 'center');
  const rows = [
    ['Rounds', String(s.round)],
    ['Damage dealt', String(s.stats.dealt)],
    ['Damage taken', String(s.stats.taken)],
    ['Raiders felled', String(s.stats.kills)],
    ['Healing done', String(s.stats.heals)],
    ['Heroes standing', `${s.units.filter((u) => u.team === 'hero' && u.alive).length} / 5`],
  ];
  rows.forEach(([k, v], i) => {
    const y = 345 + i * 40;
    text(ctx, k, 520, y, 19, PALETTE.muted, 'right');
    text(ctx, v, 545, y, 19, PALETTE.parchment, 'left', FONT_UI, 'bold');
  });
  if (best) text(ctx, `Fastest victory: ${best} rounds`, 640, 345 + rows.length * 40 + 6, 15, PALETTE.gold, 'center');
  button(ctx, 'restart', 490, 640, 300, 54, '↻  Play again', { primary: true, size: 20 });
}

export function drawPlay(ctx, s, ui, time) {
  buttons = [];
  ctx.fillStyle = '#20180f';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  text(ctx, 'ASHEN BANNER', 28, 34, 30, PALETTE.gold, 'left', FONT, 'bold');
  text(ctx, 'the ninth ford', 268, 38, 17, PALETTE.muted, 'left', FONT, 'italic');
  const foeCount = s.units.filter((u) => u.team === 'foe' && u.alive).length;
  const heroCount = s.units.filter((u) => u.team === 'hero' && u.alive).length;
  text(ctx, `Heroes ${heroCount}   ·   Raiders ${foeCount}`, FIELD.width - 28, 36, 18, PALETTE.parchment, 'right', FONT_UI, 'bold');
  text(ctx, s.phase === 'player' ? 'Your phase — every hero acts once' : s.phase === 'enemy' ? 'Raiders are moving…' : '',
    28, 68, 15, PALETTE.muted);

  // board frame
  ctx.fillStyle = '#17110b';
  roundRect(ctx, BOARD.x - 8, BOARD.y - 8, BOARD.cols * BOARD.tile + 16, BOARD.rows * BOARD.tile + 16, 12); ctx.fill();

  for (let y = 0; y < BOARD.rows; y++) for (let x = 0; x < BOARD.cols; x++) drawTile(ctx, x, y, time);

  const sel = byId(s, s.selectedId);
  // movement overlay
  if (sel && s.mode === 'move') {
    for (const t of s.reachable.values()) {
      const [px, py] = tilePx(t.x, t.y);
      ctx.fillStyle = PALETTE.move;
      roundRect(ctx, px + 3, py + 3, BOARD.tile - 6, BOARD.tile - 6, 8); ctx.fill();
    }
    // path preview
    ctx.fillStyle = '#fff8e8';
    for (const p of s.pathPreview) {
      const [px, py] = tilePx(p.x, p.y);
      ctx.beginPath(); ctx.arc(px + BOARD.tile / 2, py + BOARD.tile / 2, 5, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (sel && (s.mode === 'target' || s.mode === 'abilityTarget')) {
    for (const t of attackTiles(s, sel)) {
      const [px, py] = tilePx(t.x, t.y);
      ctx.fillStyle = PALETTE.attack;
      roundRect(ctx, px + 3, py + 3, BOARD.tile - 6, BOARD.tile - 6, 8); ctx.fill();
    }
  }
  if (sel && s.mode === 'healTarget') {
    for (const t of attackTiles(s, sel)) {
      const [px, py] = tilePx(t.x, t.y);
      ctx.fillStyle = PALETTE.heal;
      roundRect(ctx, px + 3, py + 3, BOARD.tile - 6, BOARD.tile - 6, 8); ctx.fill();
    }
  }
  if (sel && s.mode === 'shadowTarget') {
    for (let y = 0; y < BOARD.rows; y++) for (let x = 0; x < BOARD.cols; x++) {
      if (Math.abs(x - sel.x) + Math.abs(y - sel.y) <= 4 && Number.isFinite(terrainAt(x, y).cost)) {
        const [px, py] = tilePx(x, y);
        ctx.fillStyle = 'rgba(170,130,230,0.4)';
        roundRect(ctx, px + 3, py + 3, BOARD.tile - 6, BOARD.tile - 6, 8); ctx.fill();
      }
    }
  }
  if (s.hover) {
    const [px, py] = tilePx(s.hover.x, s.hover.y);
    ctx.strokeStyle = 'rgba(255,248,232,0.85)'; ctx.lineWidth = 2.4;
    roundRect(ctx, px + 2, py + 2, BOARD.tile - 4, BOARD.tile - 4, 8); ctx.stroke();
  }
  if (sel) {
    const [px, py] = tilePx(sel.x, sel.y);
    ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 3;
    const pulse = 3 + Math.sin(time * 5) * 1.4;
    roundRect(ctx, px + pulse, py + pulse, BOARD.tile - pulse * 2, BOARD.tile - pulse * 2, 9); ctx.stroke();
  }

  // units, back row first so fronts overlap correctly
  const alive = s.units.filter((u) => u.alive).sort((a, b) => a.py - b.py);
  for (const u of alive) drawUnit(ctx, s, u, time);

  // fx
  for (const fx of s.fx) {
    const [px, py] = tilePx(fx.x, fx.y);
    const cx = px + BOARD.tile / 2, cy = py + BOARD.tile / 2;
    const k = fx.t / fx.life;
    if (fx.kind === 'number') {
      ctx.globalAlpha = 1 - k;
      text(ctx, fx.text, cx, cy - 26 - k * 30, 21, fx.color, 'center', FONT_UI, 'bold');
      ctx.globalAlpha = 1;
    } else if (fx.kind === 'burst') {
      ctx.globalAlpha = 1 - k;
      ctx.fillStyle = fx.color;
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + fx.x;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * k * 34, cy + Math.sin(a) * k * 34, 3.2 * (1 - k) + 1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (fx.kind === 'ring' || fx.kind === 'nova') {
      ctx.globalAlpha = (1 - k) * 0.9;
      ctx.strokeStyle = fx.color; ctx.lineWidth = fx.kind === 'nova' ? 7 : 4;
      ctx.beginPath(); ctx.arc(cx, cy, 14 + k * (fx.kind === 'nova' ? 110 : 40), 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  drawPanel(ctx, s, ui);

  if (s.banner && s.bannerT > 0) {
    const a = Math.min(1, s.bannerT / 0.35, (1.1 - s.bannerT) / 0.2 + 0.2);
    ctx.globalAlpha = Math.max(0, Math.min(1, a));
    ctx.fillStyle = 'rgba(24,17,11,0.82)';
    roundRect(ctx, 190, 320, 560, 84, 14); ctx.fill();
    ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 2;
    roundRect(ctx, 190, 320, 560, 84, 14); ctx.stroke();
    text(ctx, s.banner.toUpperCase(), 470, 363, 40, PALETTE.parchment, 'center', FONT, 'bold');
    ctx.globalAlpha = 1;
  }
}
