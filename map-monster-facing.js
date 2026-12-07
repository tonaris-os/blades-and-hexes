const sectors = 32;
const unit = Math.PI * 2 / sectors;

export function facingOf(dx, dy, fallback = 0) {
  if (Math.hypot(dx, dy) < .0001) return fallback;
  const angle = Math.atan2(dy - dx, dx + dy);
  return (Math.round(angle / unit) + sectors) % sectors;
}

export function facingVector(facing) {
  const angle = facing * unit;
  const right = Math.cos(angle), down = Math.sin(angle);
  return { x: (right - down) / Math.SQRT2, y: (right + down) / Math.SQRT2 };
}

