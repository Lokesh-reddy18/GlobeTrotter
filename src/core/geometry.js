export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// Boulders are solid for everyone who walks.
export function keepOffRocks(p, rocks = [], pad) {
  for (const rock of rocks) {
    const dx = p.x - rock.x;
    const dz = p.z - rock.z;
    const gap = Math.hypot(dx, dz);
    const need = rock.r + pad;
    if (gap >= need || gap === 0) continue;
    p.x = rock.x + (dx / gap) * need;
    p.z = rock.z + (dz / gap) * need;
  }
}

// Is `point` inside the swing that starts at `from`, faces `dir` and reaches `range`?
export function inSweep(from, dir, point, range, arc) {
  const dx = point.x - from.x;
  const dz = point.z - from.z;
  const gap = Math.hypot(dx, dz);
  if (gap > range) return false;
  return gap < 0.5 || Math.acos(Math.min(1, (dx * dir.x + dz * dir.y) / gap)) <= arc;
}

// Smoothed ground velocity and acceleration of a moving point, for leaning and spray.
export function createMotion(limit = 30) {
  const motion = { vx: 0, vz: 0, ax: 0, az: 0 };
  let last = null;
  return (dt, { x, z }) => {
    if (dt <= 0) return motion;
    // A jump this far is a reset, not movement.
    if (!last || Math.hypot(x - last.x, z - last.z) > 3) {
      last = { x, z };
      return Object.assign(motion, { vx: 0, vz: 0, ax: 0, az: 0 });
    }
    const k = 1 - Math.exp(-10 * dt);
    const vx = motion.vx + ((x - last.x) / dt - motion.vx) * k;
    const vz = motion.vz + ((z - last.z) / dt - motion.vz) * k;
    const clamp = (value) => Math.max(-limit, Math.min(limit, value));
    motion.ax += (clamp((vx - motion.vx) / dt) - motion.ax) * k;
    motion.az += (clamp((vz - motion.vz) / dt) - motion.az) * k;
    motion.vx = vx;
    motion.vz = vz;
    last = { x, z };
    return motion;
  };
}
