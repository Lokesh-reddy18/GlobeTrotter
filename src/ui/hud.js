import { WEAPONS } from '../config/tuning.js';

const $ = (id) => document.getElementById(id);

export function createUi(actions) {
  for (const button of document.querySelectorAll('[data-action]')) {
    button.addEventListener('click', () => {
      button.blur();
      actions[button.dataset.action](button.dataset.arg);
    });
  }
  const slots = [...document.querySelectorAll('[data-action="weapon"]')];
  let bannerTime = 0;

  return {
    show(screen) {
      for (const element of document.querySelectorAll('.screen')) element.hidden = element.id !== screen;
      $('hud').hidden = screen !== 'playing' && screen !== 'paused';
    },
    // The parts of the screen that stay the same for a whole level.
    level({ boss, hint, touchHint, weapons }) {
      $('boss-name').textContent = boss;
      $('hint').textContent = matchMedia('(pointer: coarse)').matches ? touchHint : hint;
      $('weapons').hidden = weapons.length < 2;
      slots.forEach((button, i) => {
        button.dataset.weapon = weapons[i] ?? '';
        button.textContent = weapons[i] ? `${i + 1} ${WEAPONS[weapons[i]].label}` : '';
      });
      $('banner').hidden = true;
    },
    wince() {
      $('wound').animate([{ opacity: 0.9 }, { opacity: 0 }], 450);
    },
    banner(text) {
      $('banner').textContent = text;
      $('banner').hidden = false;
      bannerTime = 2.2;
    },
    update(dt, { health, label, boss, weapon, ammo, guard, crouch }) {
      $('health-fill').style.width = `${health * 100}%`;
      $('wave').textContent = label;
      $('boss').hidden = boss === null;
      if (boss !== null) $('boss-fill').style.width = `${boss * 100}%`;
      for (const button of slots) button.setAttribute('aria-pressed', String(button.dataset.weapon === weapon));
      $('ammo').textContent = ammo;
      $('guard').hidden = !guard;
      $('guard').textContent = guard;
      $('crouch').hidden = !crouch;
      bannerTime -= dt;
      if (bannerTime <= 0) $('banner').hidden = true;
    },
  };
}
