import { createShard, discard } from '../graphics/shapes.js';

// The shard a beaten boss leaves behind, rising and spinning over where it fell.
export function createReward(scene, at, { size = 1, top = 5, seconds = 3.5 } = {}) {
  const shard = createShard();
  shard.scale.multiplyScalar(size);
  shard.position.set(at.x, 1, at.z);
  scene.add(shard);
  let age = 0;
  return {
    // True once it has been on show long enough for the level to end.
    update(dt) {
      age += dt;
      shard.position.y = Math.min(top, 1 + age * 2);
      shard.rotation.y += dt * 2;
      return age >= seconds;
    },
    remove: () => discard(shard),
  };
}
