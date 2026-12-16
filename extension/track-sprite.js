// Hiker that climbs the .aero-track course (popup.js and dashboard.js). Draw it with the canvas
// origin on the track point (+y down). `ang` is the track slope there (negative = uphill), `ph` the
// gait phase in radians. Above ~55 degrees the pole fades out and the hand reaches for the rock.
function drawTrackHiker(ctx, ang, ph, ink, packInk, lw) {
  const tan = Math.tan(ang), k = Math.min(1, Math.max(0, -ang / 0.95));
  const line = function (x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
  ctx.save();
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const stride = 2.4 * (1 - 0.45 * k);
  const foot = function (s) {
    const fx = s * Math.sin(ph) * stride;
    return { x: fx, y: fx * tan - Math.max(0, s * Math.cos(ph)) * 0.9 };
  };
  const fA = foot(1), fB = foot(-1);
  const hip = { x: 0.3 * k, y: (fA.y + fB.y) / 2 - 4.9 };
  // Two-bone leg (2.9 + 2.9) with the knee bent forward
  const leg = function (f) {
    const dx = f.x - hip.x, dy = f.y - hip.y, D = Math.hypot(dx, dy) || 1, d = Math.min(5.7, D);
    const ex = hip.x + dx / D * d, ey = hip.y + dy / D * d, h = Math.sqrt(Math.max(0, 2.9 * 2.9 - d * d / 4));
    const kx = (hip.x + ex) / 2 + dy / D * h, ky = (hip.y + ey) / 2 - dx / D * h;
    ctx.beginPath(); ctx.moveTo(hip.x, hip.y); ctx.lineTo(kx, ky); ctx.lineTo(ex, ey); ctx.stroke();
  };
  ctx.globalAlpha = 0.55; leg(fB);
  ctx.globalAlpha = 1; leg(fA);

  const lean = Math.max(-0.1, Math.min(0.5, 0.12 - ang * 0.4));
  const sh = { x: hip.x + Math.sin(lean) * 4.4, y: hip.y - Math.cos(lean) * 4.4 };
  ctx.save();
  ctx.translate((hip.x + sh.x) / 2, (hip.y + sh.y) / 2);
  ctx.rotate(lean);
  ctx.fillStyle = packInk;
  ctx.beginPath(); ctx.roundRect(-3.3, -2.6, 2.5, 4.8, 0.8); ctx.fill();
  ctx.restore();
  line(hip.x, hip.y, sh.x, sh.y);
  ctx.beginPath(); ctx.arc(sh.x + Math.sin(lean) * 1.9 + 0.3, sh.y - Math.cos(lean) * 1.9, 1.5, 0, Math.PI * 2); ctx.stroke();

  const hand = { x: sh.x + 2.0 - 0.6 * k, y: sh.y + 2.2 - 1.4 * k + Math.sin(ph) * 0.3 * (1 - k) };
  line(sh.x, sh.y + 0.3, hand.x, hand.y);
  if (k < 1) {
    let tipX = hand.x + 1.2 + Math.sin(ph + 1.2) * 1.3;
    if (tan < 0) tipX = Math.min(tipX, (hand.y + 1.5) / tan);
    ctx.globalAlpha = 0.85 * (1 - k);
    ctx.lineWidth = lw * 0.67;
    line(hand.x, hand.y - 1.6, tipX, tipX * tan);
  }
  ctx.restore();
}
