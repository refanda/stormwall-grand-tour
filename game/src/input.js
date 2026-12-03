// input.js — keyboard and mouse state, polled by the game loop. Driving keys
// map to the same {steer, throttle, brake, handbrake} shape the AI produces,
// so the player and the rivals run through one physics path.

export function createInput(canvas) {
  const keys = new Set();
  const taps = new Set();
  const mouse = { x: 0, y: 0, clicked: false, down: false };

  addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (!keys.has(key)) taps.add(key);
    keys.add(key);
  });
  addEventListener('keyup', (e) => {
    keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
  });
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
    mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
  });
  canvas.addEventListener('mousedown', () => { mouse.down = true; mouse.clicked = true; });
  addEventListener('mouseup', () => { mouse.down = false; });

  return {
    // The player's driving input this frame.
    drive() {
      const left = keys.has('ArrowLeft') || keys.has('a');
      const right = keys.has('ArrowRight') || keys.has('d');
      return {
        steer: (left ? -1 : 0) + (right ? 1 : 0),
        throttle: keys.has('ArrowUp') || keys.has('w') ? 1 : 0,
        brake: keys.has('ArrowDown') || keys.has('s') ? 1 : 0,
        handbrake: keys.has(' '),
      };
    },
    pressed(key) {
      return keys.has(key);
    },
    // A key pressed since the last ask, even if it was released again before
    // the frame polled: menu keys are taps, not holds.
    takeTap(key) {
      const t = taps.has(key);
      taps.delete(key);
      return t;
    },
    mouse,
    // Clicks are consumed once per frame by whoever asks first.
    takeClick() {
      const c = mouse.clicked;
      mouse.clicked = false;
      return c;
    },
  };
}
