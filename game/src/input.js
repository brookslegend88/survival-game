// Emberwood input: keyboard and mouse, one shared object. Keys are kept
// lowercase so WASD and the arrows read the same; the mouse reports canvas
// coordinates for gathering clicks and build placement.
//
// Edge-triggered keys use a `pressed` set: a keydown records the press even
// if the key is released before the next frame runs, so a quick tap is never
// lost between a keydown and a keyup. Holding a key keeps it in `keys`.
function makeInput(canvas) {
  const input = {
    keys: {},
    pressed: {},
    mouse: { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 },
  };

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (!input.keys[k]) input.pressed[k] = true;
    input.keys[k] = true;
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
      e.preventDefault();
    }
  });
  window.addEventListener('keyup', (e) => {
    input.keys[e.key.toLowerCase()] = false;
  });

  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.x = ((e.clientX - r.left) / r.width) * EMBERWOOD_CONFIG.worldWidth;
    input.mouse.y = ((e.clientY - r.top) / r.height) * EMBERWOOD_CONFIG.worldHeight;
  });
  canvas.addEventListener('pointerdown', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.x = ((e.clientX - r.left) / r.width) * EMBERWOOD_CONFIG.worldWidth;
    input.mouse.y = ((e.clientY - r.top) / r.height) * EMBERWOOD_CONFIG.worldHeight;
    input.mouse.clicked = true;
    input.mouse.clickX = input.mouse.x;
    input.mouse.clickY = input.mouse.y;
  });

  return input;
}

// True once when a key goes down, not while it is held. The press is
// recorded on keydown, so it survives even a keyup before the next frame.
function keyPressed(input, key) {
  if (input.pressed[key]) {
    input.pressed[key] = false;
    return true;
  }
  return false;
}
