import { createVulture } from '../characters/monsters.js';

// Distant birds wheeling over the horizon.
export function createFlock(scene) {
  const birds = Array.from({ length: 7 }, (_, i) => {
    const bird = createVulture(i % 3 ? 'Glide' : 'Fly');
    bird.group.scale.setScalar(0.6 + (i % 3) * 0.1);
    scene.add(bird.group);
    return bird;
  });
  let time = 0;
  return {
    update(dt) {
      time += dt;
      birds.forEach(({ group, animate }, i) => {
        const angle = time * 0.12 + i * 0.5;
        group.position.set(
          Math.cos(angle) * (26 + i * 2),
          11 + (i % 4) * 1.4 + Math.sin(time + i),
          -68 + Math.sin(angle) * 14,
        );
        group.rotation.y = -angle;
        animate(time * (0.9 + (i % 3) * 0.08) + i);
      });
    },
  };
}
