// Все тексты бота в одном месте — чтобы правки не лезли в логику.

const esc = (s) =>
  String(s == null ? '' : s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

export { esc };

export const money = (n) => (n == null ? '' : `${n} ₽`);

export const texts = {
  start: ({ name, master }) => `Привет, ${esc(name)}! 👋

Я бот записи к мастеру <b>${esc(master)}</b>. Всё как в мессенджере, только без переписок: выбираешь услугу, время — и готово.

За день до визита напомню.`,

  services: (services) =>
    `Выбери услугу:\n\n` +
    services
      .map((s) => `• <b>${esc(s.title)}</b> — ${s.durationMinutes} мин, ${money(s.price)}`)
      .join('\n'),

  noDates: () => `Свободных окон на ближайшие две недели нет 😔

Напиши мастеру напрямую — может, найдётся местечко.`,

  dates: (service) => `<b>${esc(service.title)}</b> · ${service.durationMinutes} мин · ${money(service.price)}

На какую дату тебе удобно?`,

  times: (dateLabel, service) =>
    `<b>${esc(dateLabel)}</b> · ${esc(service.title)} · ${service.durationMinutes} мин · ${money(service.price)}

Свободное время:`,

  confirm: ({ service, dateLabel, time }) => `Проверь, всё верно?

Услуга: <b>${esc(service.title)}</b>
Когда: <b>${esc(dateLabel)} в ${time}</b>
Длительность: ${service.durationMinutes} мин
Стоимость: ${money(service.price)}`,

  booked: ({ service, dateLabel, time, master }) => `Запись оформлена ✅

<b>${esc(service.title)}</b>
${esc(dateLabel)} в <b>${time}</b>
Мастер: ${esc(master)}

За день до визита я напомню. Если планы поменяются — зайди в «Мои записи».`,

  mineEmpty: () => `У тебя пока нет записей.

Нажми «Записаться» — выберем время.`,

  mine: () => `Твои записи:`

  ,

  cancelled: (label, time) => `Запись отменена: ${esc(label)} в ${time}.

Если захочешь — выбери другое время.`,

  masterNew: ({ name, username, service, dateLabel, time, price }) =>
    `🆕 Новая запись

${esc(service.title)} — ${esc(dateLabel)} в <b>${time}</b>
Клиент: ${esc(name)}${username ? ` (@${esc(username)})` : ''}
Стоимость: ${money(price)}`,

  masterCancelled: ({ name, service, dateLabel, time }) =>
    `❌ Клиент отменил запись

${esc(service.title)} — ${esc(dateLabel)} в ${time}
Клиент: ${esc(name)}`,

  reminderClient: ({ service, dateLabel, time, master }) =>
    `🔔 Напоминание

Завтра в <b>${time}</b> у тебя <b>${esc(service.title)}</b> (${esc(dateLabel)}).
Мастер: ${esc(master)}`,

  reminderMaster: ({ name, service, dateLabel, time }) =>
    `🔔 Напоминание о записи

${esc(service.title)} — ${esc(dateLabel)} в ${time}
Клиент: ${esc(name)}`,

  admin: ({ todayCount, activeCount }) =>
    `⚙️ <b>Админка</b>

Записей сегодня: <b>${todayCount}</b>
Активных всего: <b>${activeCount}</b>`,

  adminEmpty: () => `Записей нет.`,

  dayoffPrompt: () =>
    `Напиши дату выходного в формате <code>ДД.ММ.ГГГГ</code>.

Например: <code>25.12.2026</code>`,

  dayoffDone: (dateLabel) => `Готово: ${esc(dateLabel)} — выходной.`,

  dayoffBad: () => `Не понял дату. Формат: <code>25.12.2026</code>`,

  unknown: () => `Не понял. Нажми /start и начнём заново.`,

  chatId: (id) => `Твой chat_id: <code>${id}</code>`,

  help: () =>
    `Что умею:
/start — меню
/id — показать твой chat_id

Записаться — кнопка в меню.`,

  /* ---------- админка: настройки ---------- */

  adminServices: () => `🛠 <b>Услуги</b>

Нажми на услугу, чтобы изменить, или добавь новую.`,

  askServiceLine: () => `Отправь услугу одной строкой:

<code>Название; цена; минуты</code>

Например: <code>Педикюр; 3000; 90</code>`,

  serviceCard: (s) => `<b>${esc(s.title)}</b>
${money(s.price)} · ${s.durationMinutes} мин`,

  askPrice: (s) => `Новая цена для «${esc(s.title)}» в рублях. Например: <code>3500</code>`,

  askDuration: (s) => `Новая длительность для «${esc(s.title)}» в минутах. Например: <code>90</code>`,

  delConfirm: (s) => `Удалить услугу «${esc(s.title)}»?

Уже созданные записи останутся, но записаться на неё будет нельзя.`,

  adminSchedule: () => `🕐 <b>График</b>

Нажми на день, чтобы поменять часы.`,

  askHours: (day, current) => `Часы на <b>${esc(day)}</b>.
Сейчас: ${current ? esc(`${current[0]}–${current[1]}`) : 'выходной'}

Отправь <code>10:00-19:00</code> или слово <code>выходной</code>.`,

  askBuffer: (current) => `Сколько минут оставлять между клиентами?
Сейчас: <b>${current}</b> мин.

Буфер работает <b>только между записями</b>: если после клиента сразу идёт следующий, это время резервируется под уборку и перерыв. На пустом дне разницы не увидишь — нужно две записи рядом.

Отправь число от 0 до 120.`,

  adminDayoffs: (lines) => `🚫 <b>Выходные</b>

${lines.length ? lines.join('\n') : 'Выходных нет.'}

Нажми на дату, чтобы снять её.`,

  noDayoffs: () => `Выходных нет.

Добавить можно кнопкой «➕ Добавить».`,

  askName: (current) => `Как тебя показывать клиентам?
Сейчас: «${esc(current)}».

Отправь новое имя.`,

  saved: () => `Сохранено ✅`,

  bufferSaved: (n) => `Готово: буфер <b>${n}</b> мин.`,

  nameSaved: (n) => `Готово. Клиенты видят имя «${esc(n)}».`,
};
