// Keyboard and mouse controls. The mouse acts as the stick when held down
// or moved over the canvas; arrow keys and WASD always work.
export function createInput(canvas) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, active: false };
  const pressed = new Set();

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (!keys.has(e.key.toLowerCase())) pressed.add(e.key.toLowerCase());
    keys.add(e.key.toLowerCase());
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    mouse.y = ((e.clientY - r.top) / r.height) * 2 - 1;
    mouse.active = true;
  });
  canvas.addEventListener('mouseleave', () => { mouse.active = false; });
  canvas.addEventListener('wheel', (e) => {
    pressed.add(e.deltaY < 0 ? 'wheelup' : 'wheeldown');
  }, { passive: true });

  const has = (...names) => names.some((n) => keys.has(n));

  return {
    read() {
      let pitch = 0, roll = 0, yaw = 0, throttleDelta = 0;
      // Stick convention: pull back (Down arrow / mouse down) to climb.
      if (has('arrowdown')) pitch += 1;
      if (has('arrowup')) pitch -= 1;
      if (has('arrowleft')) roll -= 1;
      if (has('arrowright')) roll += 1;
      if (has('a')) yaw -= 1;
      if (has('d')) yaw += 1;
      if (has('w', 'shift')) throttleDelta += 0.55;
      if (has('s', 'control')) throttleDelta -= 0.55;
      if (mouse.active) {
        roll += mouse.x * 0.9;
        pitch += mouse.y * 0.75;
      }
      if (pressed.has('wheelup')) throttleDelta += 2.2;
      if (pressed.has('wheeldown')) throttleDelta -= 2.2;
      return {
        pitch: Math.max(-1, Math.min(1, pitch)),
        roll: Math.max(-1, Math.min(1, roll)),
        yaw,
        throttleDelta,
        brake: has(' '),
      };
    },
    wasPressed(name) {
      return pressed.has(name);
    },
    endFrame() {
      pressed.clear();
    },
  };
}
