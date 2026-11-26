import { DoublePendulum } from './physics/doublePendulum.js';
import { CanvasRenderer } from './render/canvasRenderer.js';

const FIXED_DT = 1 / 240;
const MAX_FRAME_DT = 0.05;
const INITIAL_ANGLES = {
  theta1: Math.PI * 0.65,
  theta2: Math.PI * 0.85,
};

const canvas = document.getElementById('pendulum-canvas');
const pendulum = new DoublePendulum(INITIAL_ANGLES);
const renderer = new CanvasRenderer(canvas);

const ui = {
  btnToggle: document.getElementById('btn-toggle'),
  btnReset: document.getElementById('btn-reset'),
  btnClearTrail: document.getElementById('btn-clear-trail'),
  statusDot: document.getElementById('status-dot'),
  statusText: document.getElementById('status-text'),
  kinetic: document.getElementById('metric-kinetic'),
  potential: document.getElementById('metric-potential'),
  total: document.getElementById('metric-total'),
  theta1: document.getElementById('metric-theta1'),
  theta2: document.getElementById('metric-theta2'),
};

const state = {
  running: true,
  timeScale: 1.0,
  accumulator: 0,
  lastTimestamp: null,
  draggedBob: null,
  wasRunningBeforeDrag: true,
};

function normalizeDegrees(radians) {
  let deg = ((radians * 180) / Math.PI) % 360;
  if (deg > 180) deg -= 360;
  if (deg < -180) deg += 360;
  return deg;
}

function updateStatusUI() {
  ui.btnToggle.textContent = state.running ? 'Pausar' : 'Continuar';
  ui.statusText.textContent = state.draggedBob
    ? 'Posicionando'
    : state.running
      ? 'Em execução'
      : 'Pausado';
  ui.statusDot.classList.toggle('paused', !state.running || state.draggedBob !== null);
}

function updateMetricsUI() {
  const { kinetic, potential, total } = pendulum.getEnergies();
  const [theta1, , theta2] = pendulum.state;

  ui.kinetic.textContent = kinetic.toFixed(2);
  ui.potential.textContent = potential.toFixed(2);
  ui.total.textContent = total.toFixed(2);
  ui.theta1.textContent = `${normalizeDegrees(theta1).toFixed(1)}°`;
  ui.theta2.textContent = `${normalizeDegrees(theta2).toFixed(1)}°`;
}

function bindSlider(inputId, outputId, formatValue, onChange) {
  const input = document.getElementById(inputId);
  const output = document.getElementById(outputId);

  const sync = () => {
    const value = Number(input.value);
    output.textContent = formatValue(value);
    onChange(value);
  };

  input.addEventListener('input', sync);
  sync();
}

function setupControls() {
  const sliderConfigs = [
    ['input-m1', 'val-m1', (v) => `${v.toFixed(1)} kg`, (v) => { pendulum.params.m1 = v; }],
    ['input-m2', 'val-m2', (v) => `${v.toFixed(1)} kg`, (v) => { pendulum.params.m2 = v; }],
    ['input-l1', 'val-l1', (v) => `${v.toFixed(2)} m`, (v) => { pendulum.params.l1 = v; }],
    ['input-l2', 'val-l2', (v) => `${v.toFixed(2)} m`, (v) => { pendulum.params.l2 = v; }],
    ['input-g', 'val-g', (v) => `${v.toFixed(2)} m/s²`, (v) => { pendulum.params.g = v; }],
    ['input-damping', 'val-damping', (v) => v.toFixed(3), (v) => { pendulum.params.damping = v; }],
    ['input-speed', 'val-speed', (v) => `${v.toFixed(2)}x`, (v) => { state.timeScale = v; }],
    ['input-trail', 'val-trail', (v) => `${Math.round(v)} pts`, (v) => { renderer.setMaxTrailLength(v); }],
  ];

  for (const [inputId, outputId, formatter, handler] of sliderConfigs) {
    bindSlider(inputId, outputId, formatter, handler);
  }

  ui.btnToggle.addEventListener('click', () => {
    state.running = !state.running;
    state.accumulator = 0;
    updateStatusUI();
  });

  ui.btnReset.addEventListener('click', () => {
    pendulum.setState(INITIAL_ANGLES.theta1, INITIAL_ANGLES.theta2, 0, 0);
    renderer.clearTrail();
    state.accumulator = 0;
    updateMetricsUI();
    renderer.render(pendulum, state.draggedBob);
  });

  ui.btnClearTrail.addEventListener('click', () => {
    renderer.clearTrail();
    renderer.render(pendulum, state.draggedBob);
  });
}

function setupPointerInteraction() {
  const hitThresholdMeters = 0.28;

  const updateAngleFromPointer = (clientX, clientY) => {
    const world = renderer.screenToWorld(clientX, clientY, pendulum.params);
    const { x1, y1 } = pendulum.getPositions();

    if (state.draggedBob === 1) {
      pendulum.state[0] = Math.atan2(world.x, world.y);
      pendulum.state[1] = 0;
      pendulum.state[3] = 0;
    } else if (state.draggedBob === 2) {
      pendulum.state[2] = Math.atan2(world.x - x1, world.y - y1);
      pendulum.state[1] = 0;
      pendulum.state[3] = 0;
    }

    renderer.clearTrail();
    updateMetricsUI();
  };

  canvas.addEventListener('pointerdown', (event) => {
    const world = renderer.screenToWorld(event.clientX, event.clientY, pendulum.params);
    const { x1, y1, x2, y2 } = pendulum.getPositions();

    const dist2 = Math.hypot(world.x - x2, world.y - y2);
    const dist1 = Math.hypot(world.x - x1, world.y - y1);

    if (dist2 <= hitThresholdMeters && dist2 <= dist1 + 0.05) {
      state.draggedBob = 2;
    } else if (dist1 <= hitThresholdMeters) {
      state.draggedBob = 1;
    } else {
      return;
    }

    state.wasRunningBeforeDrag = state.running;
    state.running = false;
    state.accumulator = 0;
    canvas.classList.add('dragging');
    canvas.setPointerCapture(event.pointerId);
    updateAngleFromPointer(event.clientX, event.clientY);
    updateStatusUI();
  });

  canvas.addEventListener('pointermove', (event) => {
    if (!state.draggedBob) {
      return;
    }
    updateAngleFromPointer(event.clientX, event.clientY);
  });

  const endDrag = (event) => {
    if (!state.draggedBob) {
      return;
    }
    if (canvas.hasPointerCapture(event.pointerId)) {
      canvas.releasePointerCapture(event.pointerId);
    }
    state.draggedBob = null;
    state.running = state.wasRunningBeforeDrag;
    canvas.classList.remove('dragging');
    updateStatusUI();
  };

  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
}

function tick(timestamp) {
  if (state.lastTimestamp === null) {
    state.lastTimestamp = timestamp;
  }

  const rawDt = Math.min((timestamp - state.lastTimestamp) / 1000, MAX_FRAME_DT);
  state.lastTimestamp = timestamp;

  if (state.running && !state.draggedBob) {
    state.accumulator += rawDt * state.timeScale;
    let substeps = 0;

    while (state.accumulator >= FIXED_DT) {
      pendulum.step(FIXED_DT);
      state.accumulator -= FIXED_DT;
      substeps += 1;

      if (substeps % 2 === 0) {
        const { x2, y2 } = pendulum.getPositions();
        renderer.pushTrailPoint(x2, y2);
      }
    }

    const { x2, y2 } = pendulum.getPositions();
    renderer.pushTrailPoint(x2, y2);
    updateMetricsUI();
  }

  renderer.render(pendulum, state.draggedBob);
  window.requestAnimationFrame(tick);
}

setupControls();
setupPointerInteraction();
updateStatusUI();
updateMetricsUI();

window.addEventListener('resize', () => renderer.resize());
window.requestAnimationFrame(tick);
