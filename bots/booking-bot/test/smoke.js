// Быстрые проверки логики — без Telegram и без интернета.
// Настройки берём из фикстуры, а не из рабочих файлов: их мастер меняет живьём,
// и тесты не должны от этого ломаться.

import assert from 'node:assert/strict';
import * as S from '../src/schedule.js';
import {
  parseServiceLine,
  parsePrice,
  parseDuration,
  parseHours,
  parseBuffer,
} from '../src/settings.js';

const cfg = {
  masterName: 'Тест',
  timezone: 'Europe/Moscow',
  stepMinutes: 30,
  horizonDays: 14,
  minLeadMinutes: 120,
  bufferMinutes: 0,
  workingHours: {
    0: null,
    1: ['10:00', '19:00'],
    2: ['10:00', '19:00'],
    3: ['10:00', '19:00'],
    4: ['10:00', '19:00'],
    5: ['10:00', '19:00'],
    6: ['11:00', '16:00'],
  },
  daysOff: [],
};

const manicure = { id: 'test', title: 'Маникюр', durationMinutes: 90, price: 2500 };

let passed = 0;
function ok(name, fn) {
  fn();
  passed++;
  console.log('  ✓', name);
}

console.log('Время');

ok('addMinutes переходит через полночь', () => {
  assert.equal(S.addMinutes('2026-12-11T23:30', 60), '2026-12-12T00:30');
});

ok('addMinutes переходит через месяц', () => {
  assert.equal(S.addMinutes('2026-12-31T22:00', 200), '2027-01-01T01:20');
});

ok('addDays корректно шагает', () => {
  assert.equal(S.addDays('2026-02-28', 1), '2026-03-01');
});

ok('dateLabel даёт день недели', () => {
  assert.equal(S.dateLabel('2026-12-18'), 'пт, 18.12'); // пятница
});

// понедельник подальше, чтобы не мешало «не раньше чем через 2 часа»
let monday = S.addDays(S.todayLocal(cfg.timezone), 30);
while (S.dowOf(monday) !== 1) monday = S.addDays(monday, 1);

console.log('Слоты');

ok('в рабочий день есть слоты', () => {
  assert.ok(S.freeSlots(monday, manicure, [], cfg).length > 0);
});

ok('слоты идут с шагом', () => {
  assert.deepEqual(S.freeSlots(monday, manicure, [], cfg).slice(0, 3), ['10:00', '10:30', '11:00']);
});

ok('последний слот влезает до закрытия', () => {
  assert.equal(S.freeSlots(monday, manicure, [], cfg).at(-1), '17:30'); // 17:30 + 90 = 19:00
});

ok('в воскресенье слотов нет', () => {
  const sunday = S.addDays(monday, -1);
  assert.equal(S.dowOf(sunday), 0);
  assert.deepEqual(S.freeSlots(sunday, manicure, [], cfg), []);
});

ok('занятое время выпадает из слотов', () => {
  const busy = [{ status: 'active', start: `${monday}T11:00`, durationMinutes: 90 }];
  const free = S.freeSlots(monday, manicure, busy, cfg);
  assert.ok(!free.includes('11:00'));
  assert.ok(!free.includes('10:30'));
  assert.ok(!free.includes('10:00')); // 10:00 + 90 = 11:30, пересекается
  assert.ok(free.includes('12:30')); // ровно в момент окончания
});

ok('отменённая запись не занимает время', () => {
  const cancelled = [{ status: 'cancelled', start: `${monday}T11:00`, durationMinutes: 90 }];
  assert.ok(S.freeSlots(monday, manicure, cancelled, cfg).includes('11:00'));
});

ok('isBusy ловит overlap и не ловит соседний слот', () => {
  const busy = [{ status: 'active', start: `${monday}T11:00`, durationMinutes: 90 }];
  assert.equal(S.isBusy(`${monday}T12:00`, 30, busy), true);
  assert.equal(S.isBusy(`${monday}T12:30`, 30, busy), false);
  assert.equal(S.isBusy(`${monday}T09:00`, 90, busy), false);
});

ok('выходной день перекрывает рабочие часы', () => {
  assert.deepEqual(S.freeSlots(monday, manicure, [], { ...cfg, daysOff: [monday] }), []);
});

ok('availableDates отдаёт только дни со слотами', () => {
  const dates = S.availableDates(manicure, [], cfg).map((d) => d.date);
  assert.ok(dates.length > 0);
  for (const d of dates) assert.notEqual(S.dowOf(d), 0, `воскресенье попало: ${d}`);
});

ok('лид-тайм отсекает слишком близкие слоты', () => {
  const today = S.todayLocal(cfg.timezone);
  const minStart = S.addMinutes(S.nowLocal(cfg.timezone), cfg.minLeadMinutes);
  for (const t of S.freeSlots(today, manicure, [], cfg)) assert.ok(`${today}T${t}` > minStart);
});

ok('буфер после записи сдвигает следующий слот', () => {
  const busy = [{ status: 'active', start: `${monday}T11:00`, durationMinutes: 90 }]; // 11:00–12:30
  assert.equal(S.isBusy(`${monday}T12:30`, 30, busy, 15), true); // нет 15 минут на уборку
  assert.equal(S.isBusy(`${monday}T12:45`, 30, busy, 15), false);

  const withBuffer = { ...cfg, bufferMinutes: 15 };
  const free = S.freeSlots(monday, manicure, busy, withBuffer);
  assert.ok(!free.includes('12:30'));
  assert.ok(free.includes('13:00'));
});

ok('буфер работает и до записи', () => {
  const busy = [{ status: 'active', start: `${monday}T11:00`, durationMinutes: 90 }];

  // 60 минут, заканчиваются в 11:00 — не хватает 15 минут до клиента
  assert.equal(S.isBusy(`${monday}T10:00`, 60, busy, 15), true);
  // заканчиваются в 10:45 — ровно 15 минут зазора
  assert.equal(S.isBusy(`${monday}T09:45`, 60, busy, 15), false);

  const withBuffer = { ...cfg, bufferMinutes: 15 };
  const free = S.freeSlots(monday, manicure, busy, withBuffer); // 90 мин
  assert.ok(!free.includes('10:00')); // 10:00 + 90 = 11:30, налезает
  assert.ok(!free.includes('09:30')); // 09:30 + 90 = 11:00, но нет зазора
  assert.ok(!free.includes('09:00')); // 09:00 + 90 = 10:30, до открытия всё равно нет
});

ok('буфер не трогает пустой день', () => {
  assert.deepEqual(
    S.freeSlots(monday, manicure, [], { ...cfg, bufferMinutes: 45 }),
    S.freeSlots(monday, manicure, [], cfg)
  );
});

ok('более длинная услуга съедает поздние слоты', () => {
  const long = { ...manicure, durationMinutes: 240 };
  assert.equal(S.freeSlots(monday, long, [], cfg).at(-1), '15:00'); // 15:00 + 4 ч = 19:00
});

console.log('Ввод настроек');

ok('услуга из строки', () => {
  const r = parseServiceLine('Педикюр; 3000; 90');
  assert.equal(r.error, undefined);
  assert.equal(r.value.title, 'Педикюр');
  assert.equal(r.value.price, 3000);
  assert.equal(r.value.durationMinutes, 90);
});

ok('услуга с лишними пробелами', () => {
  const r = parseServiceLine('  Стрижка ;  1 500 ; 45 ');
  assert.equal(r.value.price, 1500);
  assert.equal(r.value.durationMinutes, 45);
});

ok('кривая услуга не проходит', () => {
  assert.ok(parseServiceLine('Педикюр; 3000').error);
  assert.ok(parseServiceLine('X; 3000; 90').error); // слишком короткое имя
  assert.ok(parseServiceLine('Педикюр; abc; 90').error);
  assert.ok(parseServiceLine('Педикюр; 3000; 7').error); // меньше 10 минут
  assert.ok(parseServiceLine('Педикюр; 3000; 92').error); // не кратно 5
});

ok('цена и длительность', () => {
  assert.equal(parsePrice('3500').value, 3500);
  assert.equal(parsePrice('3 500').value, 3500);
  assert.equal(parseDuration('90').value, 90);
  assert.ok(parsePrice('-5').error);
  assert.ok(parseDuration('0').error);
});

ok('часы работы', () => {
  assert.deepEqual(parseHours('10:00-19:00').value, ['10:00', '19:00']);
  assert.deepEqual(parseHours('9-18').value, ['09:00', '18:00']);
  assert.deepEqual(parseHours('10:00–19:00').value, ['10:00', '19:00']); // типографский тире
  assert.equal(parseHours('выходной').value, 'dayoff');
  assert.ok(parseHours('10:00-09:00').error);
  assert.ok(parseHours('каша').error);
});

ok('буфер', () => {
  assert.equal(parseBuffer('15').value, 15);
  assert.ok(parseBuffer('500').error);
  assert.ok(parseBuffer('-1').error);
});

console.log(`\nВсё прошло: ${passed} проверок ✅`);
