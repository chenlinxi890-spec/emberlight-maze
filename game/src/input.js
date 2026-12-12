// Keyboard + mouse input. Keys drive movement; the mouse aims the click-to-walk
// path preview and presses the on-canvas buttons (hit-testing lives in main.js).
export function createInput(canvas, view, onAction) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, down: false, clicked: null };

  function toView(event) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / view.width, rect.height / view.height);
    const offsetX = (rect.width - view.width * scale) / 2;
    const offsetY = (rect.height - view.height * scale) / 2;
    return {
      x: (event.clientX - rect.left - offsetX) / scale,
      y: (event.clientY - rect.top - offsetY) / scale,
    };
  }

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
    if (!event.repeat) onAction(key);
    keys.add(key);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointermove', (event) => {
    const point = toView(event);
    mouse.x = point.x; mouse.y = point.y;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const point = toView(event);
    mouse.x = point.x; mouse.y = point.y;
    mouse.down = true;
    mouse.clicked = point;
    onAction('pointer');
  });
  window.addEventListener('pointerup', () => { mouse.down = false; });

  return {
    mouse,
    takeClick() {
      const click = mouse.clicked;
      mouse.clicked = null;
      return click;
    },
    axis() {
      let dx = 0; let dy = 0;
      if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
      if (keys.has('d') || keys.has('arrowright')) dx += 1;
      if (keys.has('w') || keys.has('arrowup')) dy -= 1;
      if (keys.has('s') || keys.has('arrowdown')) dy += 1;
      return { dx, dy, sprint: keys.has('shift') };
    },
  };
}
