import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { createApi } from './telegram.js';
import { createStore } from './store.js';
import * as S from './schedule.js';
import { texts, money } from './texts.js';
import {
  loadServices,
  saveServices,
  loadSchedule,
  saveSchedule,
  parseServiceLine,
  parsePrice,
  parseDuration,
  parseHours,
  parseBuffer,
  newServiceId,
} from './settings.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/* ----------------------------- конфиг ----------------------------- */

const configPath = path.join(ROOT, 'config.json');
if (!fs.existsSync(configPath)) {
  console.error(
    '\n⚠️  Нет файла config.json.\n\n' +
      'Скопируй config.example.json в config.json и вставь токен от @BotFather:\n' +
      '  copy config.example.json config.json\n'
  );
  process.exit(1);
}

const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
if (!config.token || config.token === 'PASTE_TOKEN_HERE') {
  console.error('\n⚠️  В config.json не указан токен бота. Получи его у @BotFather.\n');
  process.exit(1);
}

const servicesFile = path.join(ROOT, 'data', 'services.json');
const scheduleFile = path.join(ROOT, 'data', 'schedule.json');

const services = loadServices(servicesFile);
const schedule = loadSchedule(scheduleFile);

const api = createApi(config.token, { hostIp: config.apiHostIp });
const store = createStore(path.join(ROOT, 'data', 'bookings.json'));

let masterName = schedule.masterName || 'мастер';
const tz = schedule.timezone || 'Europe/Moscow';
const adminIds = new Set([config.masterChatId].filter(Boolean).map(Number));

const adminState = new Map(); // userId -> { type, ... }

const log = (...args) => console.log(new Date().toISOString().slice(11, 19), ...args);

const DAYS = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0]; // с понедельника

/* ----------------------------- клавиатуры ----------------------------- */
// callback_data: части разделяем символом |, потому что во времени есть двоеточие

const kb = (rows) => ({ inline_keyboard: rows });
const btn = (text, data) => ({ text, callback_data: data });

const isAdmin = (userId) => adminIds.has(Number(userId));

function mainMenu(userId) {
  const rows = [[btn('📅 Записаться', 'book')], [btn('🗂 Мои записи', 'mine')]];
  if (isAdmin(userId)) rows.push([btn('⚙️ Админка', 'adm')]);
  return kb(rows);
}

function servicesKb() {
  return kb([
    ...services.map((s) => [btn(`${s.title} · ${money(s.price)}`, `svc|${s.id}`)]),
    [btn('← Назад', 'menu')],
  ]);
}

function datesKb(serviceId, dates) {
  if (!dates.length) return kb([[btn('← Назад', 'menu')]]);
  const rows = [];
  for (let i = 0; i < dates.length; i += 3) {
    rows.push(dates.slice(i, i + 3).map((d) => btn(S.dateLabel(d.date), `date|${serviceId}|${d.date}`)));
  }
  rows.push([btn('← Назад', 'book')]);
  return kb(rows);
}

function timesKb(serviceId, date, slots) {
  if (!slots.length) return kb([[btn('← Другая дата', `svc|${serviceId}`)]]);
  const rows = [];
  for (let i = 0; i < slots.length; i += 4) {
    rows.push(slots.slice(i, i + 4).map((t) => btn(t, `slot|${serviceId}|${date}|${t}`)));
  }
  rows.push([btn('← Другая дата', `svc|${serviceId}`)]);
  return kb(rows);
}

function confirmKb(serviceId, date, time) {
  return kb([
    [btn('✅ Подтвердить', `yes|${serviceId}|${date}|${time}`)],
    [btn('← Выбрать другое время', `date|${serviceId}|${date}`)],
  ]);
}

function mineKb(bookings) {
  const rows = bookings.map((b) => [
    btn(`❌ ${S.dateLabel(b.start.slice(0, 10))}, ${b.start.slice(11)} — ${b.serviceTitle}`, `cancel|${b.id}`),
  ]);
  rows.push([btn('← В меню', 'menu')]);
  return kb(rows);
}

function adminKb() {
  return kb([
    [btn('📆 Записи на сегодня', 'adm|today'), btn('📋 Все записи', 'adm|all')],
    [btn('🛠 Услуги', 'slist'), btn('🕐 График', 'sched')],
    [btn('👤 Моё имя', 'sname'), btn('⏱ Буфер', 'sbuf')],
    [btn('🚫 Выходные', 'doff')],
    [btn('← В меню', 'menu')],
  ]);
}

function servicesAdminKb() {
  return kb([
    ...services.map((s) => [btn(`${s.title} · ${money(s.price)}`, `asvc|${s.id}`)]),
    [btn('➕ Добавить услугу', 'sadd')],
    [btn('← Назад', 'adm')],
  ]);
}

function serviceAdminKb(id) {
  return kb([
    [btn('💰 Цена', `sprice|${id}`), btn('⏱ Длительность', `sdur|${id}`)],
    [btn('🗑 Удалить', `sdel|${id}`)],
    [btn('← К услугам', 'slist')],
  ]);
}

function scheduleKb() {
  const rows = DAY_ORDER.map((dow) => {
    const hours = schedule.workingHours[String(dow)];
    const label = `${DAYS[dow]} — ${hours ? `${hours[0]}–${hours[1]}` : 'выходной'}`;
    return [btn(label, `shday|${dow}`)];
  });
  rows.push([btn('← Назад', 'adm')]);
  return kb(rows);
}

const dayoffDates = () => [...schedule.daysOff].sort();

function dayoffsText() {
  return texts.adminDayoffs(dayoffDates().map((d) => `• ${S.dateLabel(d)}`));
}

function dayoffsKb() {
  const dates = dayoffDates();
  const rows = [];
  for (let i = 0; i < dates.length; i += 2) {
    rows.push(dates.slice(i, i + 2).map((d) => btn(`❌ ${S.dateLabel(d)}`, `doffdel|${d}`)));
  }
  rows.push([btn('➕ Добавить выходной', 'adm|dayoff')]);
  rows.push([btn('← Назад', 'adm')]);
  return kb(rows);
}

/* ----------------------------- утилиты ----------------------------- */

const findService = (id) => services.find((s) => s.id === id);
const active = () => store.active().sort((a, b) => a.start.localeCompare(b.start));

const bookingLine = (b) =>
  `• ${S.dateLabel(b.start.slice(0, 10))} в ${b.start.slice(11)} — ${b.serviceTitle} (${money(b.price)})`;

const TIME_RE = /^\d{2}:\d{2}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const saveServicesNow = () => saveServices(servicesFile, services);
const saveScheduleNow = () => saveSchedule(scheduleFile, schedule);

/* ----------------------------- сообщения ----------------------------- */

async function onStart(msg) {
  const name = msg.from.first_name || 'друг';
  await api.sendMessage(msg.chat.id, texts.start({ name, master: masterName }), mainMenu(msg.from.id));
}

async function handleText(msg) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const text = (msg.text || '').trim();

  // мастер что-то вводит в режиме редактирования
  const st = adminState.get(userId);
  if (st) return handleAdminInput(msg, st);

  if (text === '/start') return onStart(msg);
  if (text === '/id') return api.sendMessage(chatId, texts.chatId(chatId));
  if (text === '/help') return api.sendMessage(chatId, texts.help());

  return api.sendMessage(chatId, texts.unknown(), mainMenu(userId));
}

async function handleAdminInput(msg, st) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const text = (msg.text || '').trim();
  adminState.delete(userId);

  const retry = (error) => {
    adminState.set(userId, st);
    return api.sendMessage(chatId, error);
  };

  switch (st.type) {
    case 'dayoff': {
      const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(text);
      if (!m) return retry(texts.dayoffBad());
      const [, d, mo, y] = m;
      const date = `${y}-${mo.padStart(2, '0')}-${d.padStart(2, '0')}`;
      if (!schedule.daysOff.includes(date)) schedule.daysOff.push(date);
      saveScheduleNow();
      return api.sendMessage(chatId, texts.dayoffDone(S.dateLabel(date)), dayoffsKb());
    }

    case 'service:add': {
      const r = parseServiceLine(text);
      if (r.error) return retry(r.error);
      services.push({ id: newServiceId(), ...r.value });
      saveServicesNow();
      return api.sendMessage(chatId, texts.saved(), servicesAdminKb());
    }

    case 'service:price': {
      const service = findService(st.id);
      if (!service) return api.sendMessage(chatId, 'Услуга не найдена.', adminKb());
      const r = parsePrice(text);
      if (r.error) return retry(r.error);
      service.price = r.value;
      saveServicesNow();
      return api.sendMessage(chatId, texts.serviceCard(service), serviceAdminKb(service.id));
    }

    case 'service:duration': {
      const service = findService(st.id);
      if (!service) return api.sendMessage(chatId, 'Услуга не найдена.', adminKb());
      const r = parseDuration(text);
      if (r.error) return retry(r.error);
      service.durationMinutes = r.value;
      saveServicesNow();
      return api.sendMessage(chatId, texts.serviceCard(service), serviceAdminKb(service.id));
    }

    case 'hours': {
      const r = parseHours(text);
      if (r.error) return retry(r.error);
      schedule.workingHours[String(st.dow)] = r.value === 'dayoff' ? null : r.value;
      saveScheduleNow();
      return api.sendMessage(chatId, texts.saved(), scheduleKb());
    }

    case 'buffer': {
      const r = parseBuffer(text);
      if (r.error) return retry(r.error);
      schedule.bufferMinutes = r.value;
      saveScheduleNow();
      return api.sendMessage(chatId, texts.bufferSaved(r.value), adminKb());
    }

    case 'name': {
      if (text.length < 2 || text.length > 40) return retry('Имя — от 2 до 40 символов.');
      schedule.masterName = text;
      masterName = text;
      saveScheduleNow();
      return api.sendMessage(chatId, texts.nameSaved(text), adminKb());
    }

    default:
      return api.sendMessage(chatId, texts.unknown(), mainMenu(userId));
  }
}

/* ----------------------------- кнопки ----------------------------- */

async function handleCallback(cb) {
  const chatId = cb.message.chat.id;
  const messageId = cb.message.message_id;
  const userId = cb.from.id;
  const data = cb.data || '';

  api.answerCallback(cb.id);

  const [action, arg1, arg2, arg3] = data.split('|');
  const edit = (text, keyboard) => api.editMessage(chatId, messageId, text, keyboard);

  // ---- админка и настройки ----
  if (action === 'adm') {
    if (!isAdmin(userId)) return edit('Эта кнопка для мастера.', mainMenu(userId));

    if (arg1 === 'dayoff') {
      adminState.set(userId, { type: 'dayoff' });
      return edit(texts.dayoffPrompt(), kb([[btn('← Отмена', 'adm')]]));
    }

    const today = S.todayLocal(tz);
    if (arg1 === 'today' || arg1 === 'all') {
      const list = arg1 === 'today' ? active().filter((b) => b.start.slice(0, 10) === today) : active();
      if (!list.length) return edit(texts.adminEmpty(), kb([[btn('← Назад', 'adm')]]));
      const title = arg1 === 'today' ? '📆 Записи на сегодня' : '📋 Все активные записи';
      return edit(`${title}:\n\n${list.map(bookingLine).join('\n')}`, kb([[btn('← Назад', 'adm')]]));
    }

    return edit(
      texts.admin({
        todayCount: active().filter((b) => b.start.slice(0, 10) === today).length,
        activeCount: active().length,
      }),
      adminKb()
    );
  }

  if (action === 'slist' || action === 'sadd' || action === 'asvc' || action === 'sprice' || action === 'sdur' || action === 'sdel' || action === 'sdelok' || action === 'sched' || action === 'shday' || action === 'sbuf' || action === 'sname' || action === 'doff' || action === 'doffdel') {
    if (!isAdmin(userId)) return edit('Эта кнопка для мастера.', mainMenu(userId));
  }

  switch (action) {
    case 'doff':
      return edit(dayoffsText(), dayoffsKb());

    case 'doffdel': {
      const before = schedule.daysOff.length;
      schedule.daysOff = schedule.daysOff.filter((d) => d !== arg1);
      if (schedule.daysOff.length === before) return edit('Такой даты в списке нет.', dayoffsKb());
      saveScheduleNow();
      log(`выходной снят: ${arg1}`);
      return edit(dayoffsText(), dayoffsKb());
    }

    case 'slist':
      return edit(texts.adminServices(), servicesAdminKb());

    case 'sadd':
      adminState.set(userId, { type: 'service:add' });
      return edit(texts.askServiceLine(), kb([[btn('← Отмена', 'slist')]]));

    case 'asvc': {
      const service = findService(arg1);
      if (!service) return edit('Услуга не найдена.', servicesAdminKb());
      return edit(texts.serviceCard(service), serviceAdminKb(service.id));
    }

    case 'sprice': {
      const service = findService(arg1);
      if (!service) return edit('Услуга не найдена.', servicesAdminKb());
      adminState.set(userId, { type: 'service:price', id: service.id });
      return edit(texts.askPrice(service), kb([[btn('← Отмена', `asvc|${service.id}`)]]));
    }

    case 'sdur': {
      const service = findService(arg1);
      if (!service) return edit('Услуга не найдена.', servicesAdminKb());
      adminState.set(userId, { type: 'service:duration', id: service.id });
      return edit(texts.askDuration(service), kb([[btn('← Отмена', `asvc|${service.id}`)]]));
    }

    case 'sdel': {
      const service = findService(arg1);
      if (!service) return edit('Услуга не найдена.', servicesAdminKb());
      return edit(texts.delConfirm(service), kb([
        [btn('🗑 Да, удалить', `sdelok|${service.id}`)],
        [btn('← Нет', `asvc|${service.id}`)],
      ]));
    }

    case 'sdelok': {
      const idx = services.findIndex((s) => s.id === arg1);
      if (idx === -1) return edit('Услуга уже удалена.', servicesAdminKb());
      const [removed] = services.splice(idx, 1);
      saveServicesNow();
      log(`услуга удалена: ${removed.title}`);
      return edit('Удалено. Осталось услуг: ' + services.length, servicesAdminKb());
    }

    case 'sched':
      return edit(texts.adminSchedule(), scheduleKb());

    case 'shday': {
      const dow = Number(arg1);
      const hours = schedule.workingHours[String(dow)];
      adminState.set(userId, { type: 'hours', dow });
      return edit(texts.askHours(DAYS[dow], hours), kb([[btn('← Отмена', 'sched')]]));
    }

    case 'sbuf':
      adminState.set(userId, { type: 'buffer' });
      return edit(texts.askBuffer(schedule.bufferMinutes || 0), kb([[btn('← Отмена', 'adm')]]));

    case 'sname':
      adminState.set(userId, { type: 'name' });
      return edit(texts.askName(masterName), kb([[btn('← Отмена', 'adm')]]));

    // ---- клиентские шаги ----
    case 'menu':
      return edit(
        texts.start({ name: cb.from.first_name || 'друг', master: masterName }),
        mainMenu(userId)
      );

    case 'book': {
      if (!services.length) return edit('Услуги пока не настроены.', mainMenu(userId));
      return edit(texts.services(services), servicesKb());
    }

    case 'svc': {
      const service = findService(arg1);
      if (!service) return edit('Услуга не найдена.', servicesKb());
      const dates = S.availableDates(service, active(), schedule);
      if (!dates.length) return edit(texts.noDates(), kb([[btn('← Назад', 'book')]]));
      return edit(texts.dates(service), datesKb(service.id, dates));
    }

    case 'date': {
      const service = findService(arg1);
      const date = arg2;
      if (!service || !DATE_RE.test(date || '')) return edit('Что-то пошло не так.', servicesKb());
      const slots = S.freeSlots(date, service, active(), schedule);
      if (!slots.length) {
        const dates = S.availableDates(service, active(), schedule);
        return edit('На эту дату уже всё заняли. Вот другие дни:', datesKb(service.id, dates));
      }
      return edit(texts.times(S.dateLabel(date), service), timesKb(service.id, date, slots));
    }

    case 'slot': {
      const service = findService(arg1);
      const date = arg2;
      const time = arg3;
      if (!service || !DATE_RE.test(date || '') || !TIME_RE.test(time || '')) {
        return edit('Что-то пошло не так, начнём заново.', mainMenu(userId));
      }
      const start = `${date}T${time}`;
      if (S.isBusy(start, service.durationMinutes, active(), schedule.bufferMinutes || 0)) {
        const slots = S.freeSlots(date, service, active(), schedule);
        return edit('Ой, это время только что заняли. Выбери другое.', timesKb(service.id, date, slots));
      }
      return edit(texts.confirm({ service, dateLabel: S.dateLabel(date), time }), confirmKb(service.id, date, time));
    }

    case 'yes': {
      const service = findService(arg1);
      const date = arg2;
      const time = arg3;
      if (!service || !DATE_RE.test(date || '') || !TIME_RE.test(time || '')) {
        return edit('Что-то пошло не так, начнём заново.', mainMenu(userId));
      }

      const start = `${date}T${time}`;
      if (S.isBusy(start, service.durationMinutes, active(), schedule.bufferMinutes || 0)) {
        const slots = S.freeSlots(date, service, active(), schedule);
        return edit('Увы, время уже заняли. Вот что свободно:', timesKb(service.id, date, slots));
      }

      const now = S.nowLocal(tz);
      const booking = store.create({
        userId: Number(userId),
        userName: cb.from.first_name || '',
        username: cb.from.username || '',
        serviceId: service.id,
        serviceTitle: service.title,
        price: service.price,
        durationMinutes: service.durationMinutes,
        start,
        reminded: start <= S.addMinutes(now, 1440),
      });

      log(`новая запись #${booking.id}: ${service.title} ${start}`);

      const dateLabel = S.dateLabel(date);
      await edit(texts.booked({ service, dateLabel, time, master: masterName }), mainMenu(userId));

      if (config.masterChatId) {
        api
          .sendMessage(
            config.masterChatId,
            texts.masterNew({ name: booking.userName, username: booking.username, service, dateLabel, time, price: service.price })
          )
          .catch((e) => log('не смог уведомить мастера:', e.message));
      }
      return;
    }

    case 'mine': {
      const list = store.byUser(Number(userId));
      if (!list.length) return edit(texts.mineEmpty(), mainMenu(userId));
      const body = list.map(bookingLine).join('\n');
      return edit(`${texts.mine()}\n\n${body}\n\nНажми на запись, чтобы отменить.`, mineKb(list));
    }

    case 'cancel': {
      const b = store.cancel(Number(arg1));
      if (!b) return edit('Эта запись уже отменена.', mainMenu(userId));

      log(`отмена записи #${b.id}`);
      await edit(texts.cancelled(S.dateLabel(b.start.slice(0, 10)), b.start.slice(11)), mainMenu(userId));

      if (config.masterChatId) {
        api
          .sendMessage(
            config.masterChatId,
            texts.masterCancelled({
              name: b.userName,
              service: { title: b.serviceTitle },
              dateLabel: S.dateLabel(b.start.slice(0, 10)),
              time: b.start.slice(11),
            })
          )
          .catch(() => {});
      }
      return;
    }

    default:
      return edit('Не понял команду.', mainMenu(userId));
  }
}

/* ----------------------------- напоминания ----------------------------- */

function runReminders() {
  const now = S.nowLocal(tz);
  const horizon = S.addMinutes(now, 1440);

  for (const b of active()) {
    if (b.reminded) continue;
    if (b.start > horizon || b.start <= now) continue;

    const payload = {
      service: { title: b.serviceTitle },
      dateLabel: S.dateLabel(b.start.slice(0, 10)),
      time: b.start.slice(11),
      master: masterName,
      name: b.userName,
    };

    api.sendMessage(b.userId, texts.reminderClient(payload)).catch(() => {});
    if (config.masterChatId) {
      api.sendMessage(config.masterChatId, texts.reminderMaster(payload)).catch(() => {});
    }
    store.markReminded(b.id);
    log(`напоминание #${b.id}`);
  }
}

/* ----------------------------- цикл ----------------------------- */

let offsetGlobal = 0;

async function poll() {
  for (;;) {
    try {
      const updates = await api.getUpdates(offsetGlobal, 25);
      for (const u of updates) {
        offsetGlobal = u.update_id + 1;
        if (u.message) handleText(u.message).catch((e) => log('ошибка в сообщении:', e.message));
        else if (u.callback_query) handleCallback(u.callback_query).catch((e) => log('ошибка в кнопке:', e.message));
      }
    } catch (e) {
      log('ошибка опроса:', e.message);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
}

log(`бот запущен · мастер: ${masterName} · часовой пояс: ${tz}`);
if (!config.masterChatId) {
  log('⚠️  masterChatId не указан — уведомления мастеру отключены. Отправь боту /id, чтобы узнать свой chat_id.');
}

setInterval(runReminders, 5 * 60 * 1000);
setTimeout(runReminders, 10 * 1000);
poll();
