// Чтение/запись настроек мастера (услуги, график) и разбор ввода из сообщений.

import fs from 'node:fs';

export function loadServices(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8')).services;
}

export function saveServices(file, list) {
  fs.writeFileSync(file, JSON.stringify({ services: list }, null, 2), 'utf8');
}

export function loadSchedule(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

export function saveSchedule(file, schedule) {
  fs.writeFileSync(file, JSON.stringify(schedule, null, 2), 'utf8');
}

export const newServiceId = () => 's' + Date.now().toString(36);

const clean = (s) => String(s || '').trim();

/** «Педикюр; 3000; 90» → { title, price, durationMinutes } */
export function parseServiceLine(text) {
  const parts = String(text).split(';').map(clean).filter(Boolean);
  if (parts.length < 3) {
    return { error: 'Нужно три части через точку с запятой: название; цена; минуты\nНапример: <code>Педикюр; 3000; 90</code>' };
  }

  const title = parts[0];
  if (title.length < 2 || title.length > 60) return { error: 'Название должно быть от 2 до 60 символов.' };

  const price = Number(parts[1].replace(/\s/g, '').replace(',', '.'));
  if (!Number.isFinite(price) || price < 0 || price > 1_000_000) return { error: 'Цена должна быть числом.' };

  const durationMinutes = Number(parts[2].replace(/\s/g, ''));
  if (!Number.isInteger(durationMinutes) || durationMinutes < 10 || durationMinutes > 480) {
    return { error: 'Длительность — целое число минут от 10 до 480.' };
  }
  if (durationMinutes % 5 !== 0) return { error: 'Длительность должна делиться на 5 минут.' };

  return { value: { title, price, durationMinutes } };
}

/** «3500» → 3500 */
export function parsePrice(text) {
  const price = Number(String(text).replace(/\s/g, '').replace(',', '.'));
  if (!Number.isFinite(price) || price < 0 || price > 1_000_000) return { error: 'Цена должна быть числом.' };
  return { value: price };
}

/** «90» → 90 */
export function parseDuration(text) {
  const n = Number(String(text).trim());
  if (!Number.isInteger(n) || n < 10 || n > 480) return { error: 'Длительность — целое число минут от 10 до 480.' };
  if (n % 5 !== 0) return { error: 'Длительность должна делиться на 5 минут.' };
  return { value: n };
}

/** «10:00-19:00» → ['10:00','19:00']  ·  «9-18» → ['09:00','18:00']  ·  «выходной» → 'dayoff' */
export function parseHours(text) {
  const raw = String(text).trim().toLowerCase();
  if (raw === 'выходной' || raw === 'нет' || raw === 'вых') return { value: 'dayoff' };

  const normalized = raw.replace(/[–—]/g, '-').replace(/\s/g, '');
  const pad = (h, mi = '00') => `${String(h).padStart(2, '0')}:${mi}`;

  let open;
  let close;

  const full = /^(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})$/.exec(normalized);
  if (full) {
    open = pad(full[1], full[2]);
    close = pad(full[3], full[4]);
  } else {
    const short = /^(\d{1,2})-(\d{1,2})$/.exec(normalized);
    if (!short) return { error: 'Формат: <code>10:00-19:00</code> (или <code>9-18</code>) либо слово <code>выходной</code>' };
    open = pad(short[1]);
    close = pad(short[2]);
  }

  const [oh, om] = open.split(':').map(Number);
  const [ch, cm] = close.split(':').map(Number);
  if (oh > 23 || ch > 23 || om > 59 || cm > 59) return { error: 'Такого времени не существует.' };
  if (open >= close) return { error: 'Начало должно быть раньше конца.' };

  return { value: [open, close] };
}

/** «15» → 15 минут буфера */
export function parseBuffer(text) {
  const n = Number(String(text).trim());
  if (!Number.isInteger(n) || n < 0 || n > 120) return { error: 'Буфер — целое число минут от 0 до 120.' };
  return { value: n };
}
