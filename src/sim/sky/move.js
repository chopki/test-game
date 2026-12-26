/** Walk `u` towards (x, z); true once it's there. Sets which way it faces, for the pictures. */
export function walk(u, x, z, speed, dt, near = 0.08) {
  const dx = x - u.x, dz = z - u.z, d = Math.hypot(dx, dz);
  if (d <= near) return (u.moving = false), true;
  const step = Math.min(d, speed * dt);
  u.x += (dx / d) * step;
  u.z += (dz / d) * step;
  u.moving = true;
  look(u, dx, dz);
  return d - step <= near;
}

export function look(u, dx, dz) {
  if (Math.abs(dx) > 0.05) u.face = Math.sign(dx);
  u.away = dz < -0.25 * Math.abs(dx) - 0.02;
}

export const apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** In the same place: both at home, or on the same islet of an expedition. */
export const together = (a, b) => a.at === b.at && (a.at !== 'isle' || a.node === b.node);

/** How far `u` must be from `t` to strike it: its reach, and how big they both are. */
export const reach = (u, t, range = u.def.range) => range + 0.22 * ((t.def.size ?? 1) + (u.def.size ?? 1) - 2) + (t.plot !== undefined ? (t.type === 'hall' ? 1.3 : 0.85) : 0);
