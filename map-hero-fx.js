// Short-lived player attack accents. Coordinates are projected by the caller.
const TAU = Math.PI * 2;
const duration = 480;

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}
function ring(ctx, x, y, radius) {
  ctx.beginPath(); ctx.arc(x, y, radius, 0, TAU); ctx.stroke();
}
function sparks(ctx, x, y, phase, count = 7) {
  for (let i = 0; i < count; i++) {
    const a = i * TAU / count + .3, r = 5 + phase * (13 + i % 3 * 3);
    line(ctx, x + Math.cos(a) * r, y + Math.sin(a) * r,
      x + Math.cos(a) * (r + 4), y + Math.sin(a) * (r + 4));
  }
}

export function paintHeroStrike(ctx, strike, project, now) {
  if (!strike?.origin || !strike.target) return;
  const elapsed = now - (strike.releaseAt ?? strike.time);
  if (elapsed < 0 || elapsed >= duration) return;
  const t = elapsed / duration;
  const [ox, oy0] = project(strike.origin.x, strike.origin.y);
  const [tx, ty0] = project(strike.target.x, strike.target.y);
  const oy = oy0 - 25, ty = ty0 - 25;
  const angle = Math.atan2(ty - oy, tx - ox);
  const travel = Math.min(1, elapsed / Math.max(1, strike.flight || 190));
  const x = ox + (tx - ox) * travel, y = oy + (ty - oy) * travel;
  const impact = Math.max(0, (t - .35) / .65);
  ctx.save();
  ctx.globalAlpha = Math.min(1, (1 - t) * 2.5);
  ctx.strokeStyle = strike.color || '#f5df9c';
  ctx.fillStyle = strike.color || '#f5df9c';
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.lineWidth = 2.5;

  switch (strike.fx) {
    case 'slash':
    case 'iai':
    case 'twin': {
      ctx.translate(ox, oy); ctx.rotate(angle);
      const sweep = -1.05 + t * 1.7;
      ctx.lineWidth = strike.fx === 'iai' ? 4 : 3;
      ctx.beginPath(); ctx.arc(8, 0, strike.fx === 'iai' ? 38 : 30, sweep - .8, sweep + .45); ctx.stroke();
      if (strike.fx === 'twin' || strike.fx === 'iai') {
        ctx.globalAlpha *= .65; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(12, 0, strike.fx === 'iai' ? 32 : 23, -sweep - .5, -sweep + .65); ctx.stroke();
      }
      break;
    }
    case 'shield':
      ctx.save(); ctx.translate(ox + Math.cos(angle) * 23, oy + Math.sin(angle) * 23); ctx.rotate(angle);
      ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 17 + t * 8, -.9, .9); ctx.stroke();
      ctx.restore(); if (impact) sparks(ctx, tx, ty, impact, 5);
      break;
    case 'arrow':
      ctx.translate(x, y); ctx.rotate(angle);
      line(ctx, -18, 0, 7, 0); line(ctx, 7, 0, 1, -4); line(ctx, 7, 0, 1, 4);
      line(ctx, -13, 0, -18, -4); line(ctx, -13, 0, -18, 4);
      break;
    case 'talisman':
    case 'flask':
      ctx.save(); ctx.translate(x, y); ctx.rotate(t * (strike.fx === 'flask' ? 5 : 2));
      if (strike.fx === 'talisman') {
        ctx.strokeRect(-5, -8, 10, 16); line(ctx, -2, -3, 2, -3); line(ctx, 0, -5, 0, 4); line(ctx, -3, 2, 3, 2);
      } else {
        ctx.beginPath(); ctx.moveTo(-3, -8); ctx.lineTo(3, -8); ctx.lineTo(3, -3); ctx.lineTo(6, 3); ctx.lineTo(4, 7); ctx.lineTo(-4, 7); ctx.lineTo(-6, 3); ctx.lineTo(-3, -3); ctx.closePath(); ctx.stroke();
      }
      ctx.restore(); if (impact) sparks(ctx, tx, ty, impact); break;
    case 'curse':
    case 'sun':
    case 'frost': {
      const r = 8 + t * 17;
      ring(ctx, tx, ty, r);
      if (strike.fx === 'sun') {
        for (let i = 0; i < 8; i++) { const a = i * TAU / 8; line(ctx, tx + Math.cos(a) * (r + 3), ty + Math.sin(a) * (r + 3), tx + Math.cos(a) * (r + 9), ty + Math.sin(a) * (r + 9)); }
      } else if (strike.fx === 'frost') {
        for (let i = 0; i < 6; i++) { const a = i * TAU / 6; line(ctx, tx, ty, tx + Math.cos(a) * r, ty + Math.sin(a) * r); }
      } else {
        ctx.setLineDash([3, 4]); ring(ctx, tx, ty, r + 6); ctx.setLineDash([]);
        line(ctx, tx - 6, ty - 6, tx + 6, ty + 6); line(ctx, tx + 6, ty - 6, tx - 6, ty + 6);
      }
      break;
    }
    case 'hammers':
      ctx.save(); ctx.translate(tx, ty); ctx.rotate(-.8 + t * 1.8);
      ctx.lineWidth = 3; line(ctx, 0, -20, 0, 9); ctx.strokeRect(-9, -23, 18, 8); ctx.restore();
      if (impact) sparks(ctx, tx, ty + 8, impact, 6); break;
    default:
      sparks(ctx, tx, ty, t, 6);
  }
  ctx.restore();
}

