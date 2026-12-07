// Keyboard + mouse input, translated into a small intent object the world
// reads each step: a movement vector, sprint, shoot, pass and menu keys.

export function makeInput(canvas) {
  const keys = new Set();
  const state = {
    moveX: 0,
    moveY: 0,
    sprint: false,
    shootPressed: false,
    passPressed: false,
    mouseX: 0,
    mouseY: 0,
    mouseInside: false,
  };
  let shootQueued = false;
  let passQueued = false;

  function keyOf(event) {
    return event.key.length === 1 ? event.key.toLowerCase() : event.key;
  }

  window.addEventListener('keydown', (event) => {
    const key = keyOf(event);
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(key)) {
      event.preventDefault();
    }
    if (key === ' ' && !event.repeat) shootQueued = true;
    if ((key === 'x' || key === 'e') && !event.repeat) passQueued = true;
    keys.add(key);
  });
  window.addEventListener('keyup', (event) => keys.delete(keyOf(event)));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    state.mouseX = ((event.clientX - rect.left) / rect.width) * 1280;
    state.mouseY = ((event.clientY - rect.top) / rect.height) * 720;
    state.mouseInside = true;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    state.mouseX = ((event.clientX - rect.left) / rect.width) * 1280;
    state.mouseY = ((event.clientY - rect.top) / rect.height) * 720;
    state.mouseInside = true;
    shootQueued = true;
  });

  function read() {
    const left = keys.has('a') || keys.has('ArrowLeft');
    const right = keys.has('d') || keys.has('ArrowRight');
    const up = keys.has('w') || keys.has('ArrowUp');
    const down = keys.has('s') || keys.has('ArrowDown');
    let x = (right ? 1 : 0) - (left ? 1 : 0);
    let y = (down ? 1 : 0) - (up ? 1 : 0);
    const len = Math.hypot(x, y);
    if (len > 0) {
      x /= len;
      y /= len;
    }
    state.moveX = x;
    state.moveY = y;
    state.sprint = keys.has('Shift');
    state.shootPressed = shootQueued;
    state.passPressed = passQueued;
    shootQueued = false;
    passQueued = false;
    return state;
  }

  function pressed(key) {
    return keys.has(key);
  }

  function consume(key) {
    if (keys.has(key)) {
      keys.delete(key);
      return true;
    }
    return false;
  }

  return { read, pressed, consume };
}
