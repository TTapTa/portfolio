// Работа со временем без библиотек.
// Всё внутри — локальное «настенное» время мастера в формате 'YYYY-MM-DDTHH:mm'.
// Строки такого вида сравниваются лексикографически, поэтому сравнения простые.

const pad = (n) => String(n).padStart(2, '0');

/** Текущее время в часовом поясе мастера, 'YYYY-MM-DDTHH:mm' */
export function nowLocal(tz) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date());

  const get = (t) => parts.find((p) => p.type === t).value;
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}`;
}

export const todayLocal = (tz) => nowLocal(tz).slice(0, 10);

export const toMin = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

export const fromMin = (min) => `${pad(Math.floor(min / 60) % 24)}:${pad(min % 60)}`;

/** 'YYYY-MM-DDTHH:mm' + минуты */
export function addMinutes(stamp, minutes) {
  const [date, time] = stamp.split('T');
  const total = toMin(time) + minutes;
  const days = Math.floor(total / 1440);
  const rest = ((total % 1440) + 1440) % 1440;
  const d = addDays(date, days);
  return `${d}T${fromMin(rest)}`;
}

/** 'YYYY-MM-DD' + дни (без часовых поясов, чистые сутки) */
export function addDays(date, days) {
  const [y, m, d] = date.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

/** День недели: 0 — воскресенье */
export function dowOf(date) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

const WEEKDAYS = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];

/** «пт, 12.12» */
export function dateLabel(date) {
  const [, m, d] = date.split('-');
  return `${WEEKDAYS[dowOf(date)]}, ${d}.${m}`;
}

export function isBookingsDayoff(date, cfg) {
  return (cfg.daysOff || []).includes(date);
}

/** Пересечение с буфером: минимум gap минут между двумя записями */
export function isBusy(start, durationMinutes, bookings, bufferMinutes = 0) {
  const end = addMinutes(start, durationMinutes);

  return bookings.some((b) => {
    if (b.status !== 'active') return false;
    const bEnd = addMinutes(b.start, b.durationMinutes);

    // новая запись позже существующей — нужен буфер после неё
    if (start >= bEnd) return start < addMinutes(bEnd, bufferMinutes);

    // новая запись раньше существующей — нужен буфер до неё
    if (b.start >= end) return b.start < addMinutes(end, bufferMinutes);

    // интервалы пересекаются
    return true;
  });
}

/** Свободные слоты на дату для услуги */
export function freeSlots(date, service, bookings, cfg) {
  const hours = cfg.workingHours[String(dowOf(date))];
  if (!hours || isBookingsDayoff(date, cfg)) return [];

  const minStart = addMinutes(nowLocal(cfg.timezone), cfg.minLeadMinutes || 0);
  const open = toMin(hours[0]);
  const close = toMin(hours[1]);
  const step = cfg.stepMinutes || 30;
  const buffer = cfg.bufferMinutes || 0;

  const slots = [];
  for (let m = open; m + service.durationMinutes <= close; m += step) {
    const stamp = `${date}T${fromMin(m)}`;
    if (stamp <= minStart) continue;
    if (isBusy(stamp, service.durationMinutes, bookings, buffer)) continue;
    slots.push(fromMin(m));
  }
  return slots;
}

/** Даты, где есть хотя бы один свободный слот */
export function availableDates(service, bookings, cfg) {
  const today = todayLocal(cfg.timezone);
  const horizon = cfg.horizonDays || 14;
  const result = [];

  for (let i = 0; i < horizon; i++) {
    const date = addDays(today, i);
    const slots = freeSlots(date, service, bookings, cfg);
    if (slots.length) result.push({ date, slots });
  }
  return result;
}
