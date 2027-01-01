const STICK_RANGE = 50;
const DEAD_ZONE = 12;
const KEYS = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};

// x/z use world axes: +x is screen right, -z is screen up.
export function createInput(surface, moveStick, aimStick, { guardButton, crouchButton }) {
  const held = new Set();
  const sticks = { move: null, aim: null };
  const mouse = { x: 0, y: -0.2, down: false };
  const guard = { mouse: false, key: false, touch: false, pressed: false };
  let crouchKey = false;
  let crouchToggle = false;

  const stickVector = (stick) => {
    const dx = stick.x - stick.startX;
    const dy = stick.y - stick.startY;
    const length = Math.hypot(dx, dy);
    if (length < DEAD_ZONE) return null;
    const scale = Math.min(1, length / STICK_RANGE) / length;
    return { x: dx * scale, z: dy * scale };
  };

  const draw = (element, stick) => {
    element.hidden = !stick;
    if (!stick) return;
    element.style.left = `${stick.startX}px`;
    element.style.top = `${stick.startY}px`;
    const v = stickVector(stick) ?? { x: 0, z: 0 };
    element.firstElementChild.style.transform = `translate(${v.x * STICK_RANGE}px, ${v.z * STICK_RANGE}px)`;
  };

  const trackMouse = (e) => {
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
  };

  const release = () => {
    held.clear();
    mouse.down = guard.mouse = guard.key = guard.touch = guard.pressed = false;
    crouchKey = crouchToggle = false;
    crouchButton.setAttribute('aria-pressed', 'false');
    sticks.move = sticks.aim = null;
    draw(moveStick, null);
    draw(aimStick, null);
  };

  const press = (source) => {
    guard[source] = true;
    guard.pressed = true;
  };

  window.addEventListener('keydown', (e) => {
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') crouchKey = true;
    else if (e.code === 'Space') {
      // Leave it to a focused button, so menus work from the keyboard.
      if (e.target.closest?.('button')) return;
      e.preventDefault();
      if (!e.repeat) press('key');
    } else if (KEYS[e.code]) {
      e.preventDefault();
      held.add(e.code);
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') crouchKey = false;
    if (e.code === 'Space') guard.key = false;
    held.delete(e.code);
  });
  window.addEventListener('blur', release);
  surface.addEventListener('contextmenu', (e) => e.preventDefault());

  guardButton.addEventListener('pointerdown', () => press('touch'));
  for (const type of ['pointerup', 'pointercancel', 'pointerleave'])
    guardButton.addEventListener(type, () => (guard.touch = false));
  crouchButton.addEventListener('click', () => {
    crouchToggle = !crouchToggle;
    crouchButton.setAttribute('aria-pressed', String(crouchToggle));
  });

  surface.addEventListener('pointerdown', (e) => {
    surface.setPointerCapture(e.pointerId);
    if (e.pointerType === 'mouse') {
      trackMouse(e);
      if (e.button === 2) press('mouse');
      else mouse.down = true;
      return;
    }
    const side = e.clientX < window.innerWidth / 2 ? 'move' : 'aim';
    if (sticks[side]) return;
    sticks[side] = { id: e.pointerId, startX: e.clientX, startY: e.clientY, x: e.clientX, y: e.clientY };
    draw(side === 'move' ? moveStick : aimStick, sticks[side]);
  });

  surface.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') {
      // A second button pressed while one is held arrives as a move, not a pointerdown.
      if (e.button === 2) {
        if (e.buttons & 2) press('mouse');
        else guard.mouse = false;
      }
      if (e.button === 0) mouse.down = Boolean(e.buttons & 1);
      return trackMouse(e);
    }
    for (const side of ['move', 'aim']) {
      if (sticks[side]?.id !== e.pointerId) continue;
      sticks[side].x = e.clientX;
      sticks[side].y = e.clientY;
      draw(side === 'move' ? moveStick : aimStick, sticks[side]);
    }
  });

  const lift = (e) => {
    if (e.pointerType === 'mouse') mouse.down = guard.mouse = false;
    for (const side of ['move', 'aim']) {
      if (sticks[side]?.id !== e.pointerId) continue;
      sticks[side] = null;
      draw(side === 'move' ? moveStick : aimStick, null);
    }
  };
  surface.addEventListener('pointerup', lift);
  surface.addEventListener('pointercancel', lift);

  let usingTouch = false;
  window.addEventListener('pointerdown', (e) => (usingTouch = e.pointerType !== 'mouse'), true);

  return {
    release,
    move() {
      if (sticks.move) return stickVector(sticks.move) ?? { x: 0, z: 0 };
      let x = 0;
      let z = 0;
      for (const code of held) {
        x += KEYS[code][0];
        z += KEYS[code][1];
      }
      const length = Math.hypot(x, z) || 1;
      return { x: x / length, z: z / length };
    },
    // Mouse gives a screen point; touch gives a direction (null = auto-aim).
    aim() {
      if (!usingTouch) return { shooting: mouse.down, pointer: mouse };
      return { shooting: Boolean(sticks.aim), direction: sticks.aim && stickVector(sticks.aim) };
    },
    // `held` keeps a shield up; `pressed` is true once per press and starts a dodge.
    guard() {
      const pressed = guard.pressed;
      guard.pressed = false;
      return { held: guard.mouse || guard.key || guard.touch, pressed };
    },
    crouch: () => crouchKey || crouchToggle,
  };
}
