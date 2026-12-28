// Keyboard, touch buttons and gamepad, merged into one set of driving controls.
const GAME_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter']);

export class Input {
  constructor({ key, gesture }) {
    this.keys = new Set();
    this.touches = new Map(); // pointerId -> button name
    this.touch = matchMedia('(pointer: coarse)').matches;
    this.pad = null;
    this.padWas = {};
    this.manual = false;       // manual gearbox: RB shifts instead of pulling the handbrake
    this.key = key;

    addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      gesture();
      if (GAME_KEYS.has(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      key(e.code);
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => this.release());
    addEventListener('click', gesture);
    addEventListener('pointerup', gesture); // on touch screens only the release may start audio
    addEventListener('contextmenu', e => { if (this.touch) e.preventDefault(); });

    const pad = document.getElementById('pad');
    const at = e => document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-btn]')?.dataset.btn;
    pad.addEventListener('pointerdown', e => {
      const b = at(e);
      if (!b) return;
      e.preventDefault();
      gesture();
      const tap = { pause: 'Escape', up: 'KeyE', down: 'KeyQ', view: 'KeyC', reset: 'KeyR', radio: 'KeyT', left2: 'KeyZ', right2: 'KeyX', hazard: 'KeyF' }[b];
      if (tap) { key(tap); return; }
      this.touches.set(e.pointerId, b);
      this.paint();
    });
    // Sliding a thumb from one button to the next should just work
    addEventListener('pointermove', e => {
      if (!this.touches.has(e.pointerId)) return;
      const b = at(e);
      if (b && !['pause', 'up', 'down', 'view', 'reset', 'radio', 'left2', 'right2', 'hazard'].includes(b)) this.touches.set(e.pointerId, b);
      this.paint();
    });
    for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { this.touches.delete(e.pointerId); this.paint(); });
  }

  paint() {
    const on = new Set(this.touches.values());
    for (const b of document.querySelectorAll('[data-btn]')) b.classList.toggle('on', on.has(b.dataset.btn));
  }

  release() { this.keys.clear(); this.touches.clear(); this.paint(); }
  pressed(b) { return [...this.touches.values()].includes(b); }
  held(...codes) { return codes.some(c => this.keys.has(c)); }

  poll() {
    this.pad = [...(navigator.getGamepads?.() || [])].find(p => p && p.mapping === 'standard') || null;
    if (!this.pad) return;
    const b = this.pad.buttons;
    for (const [i, code] of [[0, 'Enter'], [2, 'KeyR'], [9, 'Escape'], [3, 'KeyC'], [8, 'KeyM'], [10, 'KeyT'], [11, 'KeyL'], [4, 'KeyQ'], [5, 'KeyE'], [14, 'ArrowLeft'], [15, 'ArrowRight'], [12, 'ArrowUp'], [13, 'ArrowDown']]) {
      if (b[i]?.pressed && !this.padWas[i]) this.key(code);
      this.padWas[i] = b[i]?.pressed;
    }
  }

  drive() {
    const t = new Set(this.touches.values()), g = this.pad;
    let throttle = (this.held('ArrowUp', 'KeyW') || t.has('gas') ? 1 : 0) - (this.held('ArrowDown', 'KeyS') || t.has('brake') ? 1 : 0);
    let steer = (this.held('ArrowRight', 'KeyD') || t.has('right') ? 1 : 0) - (this.held('ArrowLeft', 'KeyA') || t.has('left') ? 1 : 0);
    let handbrake = this.held('Space') || t.has('drift');
    if (g) {
      const x = g.axes[0];
      if (Math.abs(x) > 0.15) steer = x;
      const pedal = (g.buttons[7]?.value || 0) - (g.buttons[6]?.value || 0);
      if (Math.abs(pedal) > 0.05) throttle = pedal;
      handbrake ||= !!g.buttons[1]?.pressed || (!this.manual && !!g.buttons[5]?.pressed);
    }
    return { throttle, steer, handbrake };
  }
}
