import {
  TIME_ZONE,
  ensureTemporal,
  getTargetZonedDateTime,
  computeCountdownState,
  getUnitLabel,
  formatAccessibleDuration,
} from './countdown.js';

const UNITS = ['months', 'days', 'hours', 'minutes', 'seconds'];

function padValue(value) {
  return String(value).padStart(2, '0');
}

function formatSummaryTitle(state) {
  if (state.completed) {
    return '¡PAO Finalizado! · SSMOcc';
  }

  const nonZeroSummary = UNITS.filter((unit) => state[unit] > 0)
    .slice(0, 2)
    .map((unit) => `${state[unit]} ${getUnitLabel(unit, state[unit])}`)
    .join(', ');

  if (!nonZeroSummary) {
    return 'Cuenta regresiva PAO · SSMOcc';
  }

  return `${state.leadVerb} ${nonZeroSummary} · Cuenta regresiva PAO`;
}

async function initializeApp() {
  const mainEl = document.getElementById('main-stage');
  const leadVerbEl = document.getElementById('lead-verb');
  const trailTextEl = document.getElementById('trail-text');
  const countdownEl = document.getElementById('countdown');
  const completedSubEl = document.getElementById('completed-sub');
  const errorNoteEl = document.getElementById('error-note');
  const statusEl = document.getElementById('status-announcement');

  const unitEls = Object.fromEntries(
    UNITS.map((unit) => [
      unit,
      {
        value: document.getElementById(unit),
        label: document.getElementById(`${unit}-label`),
      },
    ])
  );

  let TemporalApi;
  try {
    TemporalApi = await ensureTemporal();
  } catch (error) {
    console.error('No se pudo inicializar Temporal para la cuenta regresiva:', error);
    errorNoteEl.textContent =
      'No fue posible cargar el motor de cálculo horario en este navegador. Intenta recargar la página.';
    errorNoteEl.hidden = false;
    return;
  }

  const target = getTargetZonedDateTime(TemporalApi);
  let timerId = null;
  let wasCounting = false;
  let lastMinuteKey = null;

  function render() {
    const now = TemporalApi.Now.zonedDateTimeISO(TIME_ZONE);
    const state = computeCountdownState(now, target, TemporalApi);

    if (state.completed) {
      mainEl.dataset.state = 'completed';
      leadVerbEl.textContent = '¡Felicidades!';
      trailTextEl.textContent = 'Has finalizado tu PAO';
      countdownEl.hidden = true;
      countdownEl.setAttribute('datetime', state.isoDuration);
      completedSubEl.hidden = false;
      document.title = formatSummaryTitle(state);

      if (wasCounting) {
        statusEl.textContent = '¡Felicidades! Has finalizado tu PAO.';
        wasCounting = false;
      }
      return false;
    }

    wasCounting = true;
    mainEl.dataset.state = 'counting';
    leadVerbEl.textContent = state.leadVerb;
    trailTextEl.textContent = 'para finalizar el PAO';
    countdownEl.hidden = false;
    completedSubEl.hidden = true;
    countdownEl.setAttribute('datetime', state.isoDuration);

    for (const unit of UNITS) {
      const value = state[unit];
      unitEls[unit].value.textContent = padValue(value);
      unitEls[unit].label.textContent = getUnitLabel(unit, value);
    }

    const minuteKey = `${state.months}-${state.days}-${state.hours}-${state.minutes}`;
    if (minuteKey !== lastMinuteKey) {
      lastMinuteKey = minuteKey;
      countdownEl.setAttribute('aria-label', formatAccessibleDuration(state));
      document.title = formatSummaryTitle(state);
    }

    return true;
  }

  function scheduleNextTick() {
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }

    const shouldContinue = render();
    if (!shouldContinue) {
      return;
    }

    const msRemainder = TemporalApi.Now.instant().epochMilliseconds % 1000;
    const msUntilNextSecond = 1000 - msRemainder + 20;
    timerId = setTimeout(scheduleNextTick, msUntilNextSecond);
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      scheduleNextTick();
    } else if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
  });

  scheduleNextTick();
}

initializeApp();
