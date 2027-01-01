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
