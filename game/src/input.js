// Keyboard + mouse, read fresh every frame. Clicking the canvas sets an
// autopilot waypoint; any thrust key cancels it. Keys are tracked by code so
// layouts do not matter.
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_SCAN = 'scan';
export const ACTION_BRAKE = 'brake';
export const ACTION_MUTE = 'mute';
export const ACTION_RESTART = 'restart';

const KEYMAP = {
  Enter: ACTION_CONFIRM,
  Space: ACTION_BRAKE,
  KeyE: ACTION_SCAN,
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  KeyM: ACTION_MUTE,
  KeyR: ACTION_RESTART,
};

export function createInput(canvas) {
  const held = new Set(); // action names currently held down
  const pressed = new Set(); // actions pressed since the last frame was read
  const thrust = { x: 0, y: 0 }; // -1..1 from WASD / arrows, recomputed on change
  let waypoint = null; // {x, y} world point the autopilot steers for, or null
  let waypointScreen = null; // where the click landed, for the marker

  function recomputeThrust() {
    const left = held.has('left') ? 1 : 0;
    const right = held.has('right') ? 1 : 0;
    const up = held.has('up') ? 1 : 0;
    const down = held.has('down') ? 1 : 0;
    thrust.x = right - left;
    thrust.y = down - up;
    if (thrust.x !== 0 || thrust.y !== 0) waypoint = null;
  }

  function onKeyDown(event) {
    if (event.repeat) return;
    const dir =
      event.code === 'ArrowLeft' || event.code === 'KeyA'
        ? 'left'
        : event.code === 'ArrowRight' || event.code === 'KeyD'
          ? 'right'
          : event.code === 'ArrowUp' || event.code === 'KeyW'
            ? 'up'
            : event.code === 'ArrowDown' || event.code === 'KeyS'
              ? 'down'
              : null;
    if (dir) {
      held.add(dir);
      recomputeThrust();
      event.preventDefault();
      return;
    }
    const action = KEYMAP[event.code];
    if (action) {
      held.add(action);
      pressed.add(action);
      if (action === ACTION_BRAKE) event.preventDefault();
    }
  }

  function onKeyUp(event) {
    const dir =
      event.code === 'ArrowLeft' || event.code === 'KeyA'
        ? 'left'
        : event.code === 'ArrowRight' || event.code === 'KeyD'
          ? 'right'
          : event.code === 'ArrowUp' || event.code === 'KeyW'
            ? 'up'
            : event.code === 'ArrowDown' || event.code === 'KeyS'
              ? 'down'
              : null;
    if (dir) {
      held.delete(dir);
      recomputeThrust();
      return;
    }
    const action = KEYMAP[event.code];
    if (action) held.delete(action);
  }

  function onClick(event) {
    const rect = canvas.getBoundingClientRect();
    waypointScreen = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    waypoint = { screenX: waypointScreen.x, screenY: waypointScreen.y };
    pressed.add(ACTION_CONFIRM);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousedown', onClick);

  return {
    /** Snapshot of this frame's input; call once per frame, then it clears. */
    read() {
      const snap = {
        thrustX: thrust.x,
        thrustY: thrust.y,
        brake: held.has(ACTION_BRAKE),
        scan: held.has(ACTION_SCAN),
        confirm: pressed.has(ACTION_CONFIRM),
        pause: pressed.has(ACTION_PAUSE),
        mute: pressed.has(ACTION_MUTE),
        restart: pressed.has(ACTION_RESTART),
        waypoint,
      };
      pressed.clear();
      return snap;
    },
    clearWaypoint() {
      waypoint = null;
      waypointScreen = null;
    },
    get waypointScreen() {
      return waypointScreen;
    },
  };
}
