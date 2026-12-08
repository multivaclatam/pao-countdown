export const TIME_ZONE = 'America/Santiago';
export const TARGET_DATE = '2027-06-12';
export const TARGET_TIME = '00:00:00';

const UNIT_LABELS = {
  months: ['mes', 'meses'],
  days: ['día', 'días'],
  hours: ['hora', 'horas'],
  minutes: ['minuto', 'minutos'],
  seconds: ['segundo', 'segundos'],
};

const ORDERED_UNITS = ['months', 'days', 'hours', 'minutes', 'seconds'];

export async function ensureTemporal() {
  if (typeof globalThis.Temporal !== 'undefined') {
    return globalThis.Temporal;
  }

  let polyfillModule;
  try {
    polyfillModule = await import('https://esm.sh/temporal-polyfill');
  } catch {
    polyfillModule = await import('https://cdn.jsdelivr.net/npm/temporal-polyfill/+esm');
  }

  globalThis.Temporal = polyfillModule.Temporal;
  if (polyfillModule.toTemporalInstant && !Date.prototype.toTemporalInstant) {
    Date.prototype.toTemporalInstant = polyfillModule.toTemporalInstant;
  }

  return globalThis.Temporal;
}

export function getTargetZonedDateTime(TemporalApi = globalThis.Temporal) {
  return TemporalApi.PlainDate.from(TARGET_DATE)
    .toPlainDateTime(TARGET_TIME)
    .toZonedDateTime(TIME_ZONE, { disambiguation: 'compatible' });
}

export function computeCountdownState(now, target, TemporalApi = globalThis.Temporal) {
  if (TemporalApi.ZonedDateTime.compare(now, target) >= 0) {
    return {
      completed: true,
      months: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      isoDuration: 'PT0S',
      duration: TemporalApi.Duration.from({ seconds: 0 }),
      leadVerb: 'Te quedan',
    };
  }

  const duration = now.until(target, {
    largestUnit: 'month',
    smallestUnit: 'second',
    roundingMode: 'ceil',
  });

  const values = [
    duration.months,
    duration.days,
    duration.hours,
    duration.minutes,
    duration.seconds,
  ];
  const nonZeroValues = values.filter((value) => value !== 0);
  const leadVerb =
    nonZeroValues.length === 1 && nonZeroValues[0] === 1 ? 'Te queda' : 'Te quedan';

  return {
    completed: false,
    months: duration.months,
    days: duration.days,
    hours: duration.hours,
    minutes: duration.minutes,
    seconds: duration.seconds,
    isoDuration: duration.toString(),
    duration,
    leadVerb,
  };
}

export function getUnitLabel(unit, value) {
  const pair = UNIT_LABELS[unit];
  if (!pair) {
    return '';
  }
  return value === 1 ? pair[0] : pair[1];
}

export function formatAccessibleDuration(state) {
  if (state.completed) {
    return '0 segundos';
  }

  const parts = ORDERED_UNITS.filter((unit) => state[unit] > 0);
  if (parts.length === 0) {
    return '0 segundos';
  }

  if (typeof Intl !== 'undefined' && typeof Intl.DurationFormat === 'function') {
    const formatter = new Intl.DurationFormat('es-CL', { style: 'long' });
    return formatter.format({
      months: state.months,
      days: state.days,
      hours: state.hours,
      minutes: state.minutes,
      seconds: state.seconds,
    });
  }

  return parts.map((unit) => `${state[unit]} ${getUnitLabel(unit, state[unit])}`).join(', ');
}
