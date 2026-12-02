// Keyboard and mouse: arrows / WASD to drive, Space or Down to brake.

const held = new Set();
const pressed = [];

export function listen(target, canvas, onClick) {
  target.addEventListener('keydown', (e) => {
    if (!held.has(e.code)) pressed.push(e.code);
    held.add(e.code);
    if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
  });
  target.addEventListener('keyup', (e) => held.delete(e.code));
  canvas.addEventListener('mousedown', (e) => {
    const box = canvas.getBoundingClientRect();
    onClick(((e.clientX - box.left) / box.width) * 1280, ((e.clientY - box.top) / box.height) * 720);
  });
}

export function takePresses() {
  return pressed.splice(0, pressed.length);
}

export function driveInput() {
  const left = held.has('ArrowLeft') || held.has('KeyA');
  const right = held.has('ArrowRight') || held.has('KeyD');
  return {
    throttle: held.has('ArrowUp') || held.has('KeyW'),
    brake: held.has('ArrowDown') || held.has('KeyS') || held.has('Space'),
    steer: (right ? 1 : 0) - (left ? 1 : 0),
  };
}
