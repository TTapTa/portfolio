// Хранилище записей в JSON-файле. Для MVP хватает; при росте меняется на SQLite.

import fs from 'node:fs';
import path from 'node:path';

export function createStore(file) {
  fs.mkdirSync(path.dirname(file), { recursive: true });

  let data = { bookings: [], nextId: 1 };
  if (fs.existsSync(file)) {
    try {
      data = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch {
      console.warn('⚠️  bookings.json повреждён, начинаем с пустого');
    }
  }
  data.bookings ||= [];
  data.nextId ||= 1;

  function save() {
    const tmp = file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmp, file);
  }

  return {
    get all() {
      return data.bookings;
    },

    active() {
      return data.bookings.filter((b) => b.status === 'active');
    },

    byUser(userId) {
      return this.active()
        .filter((b) => b.userId === userId)
        .sort((a, b) => a.start.localeCompare(b.start));
    },

    create(booking) {
      const item = { id: data.nextId++, createdAt: new Date().toISOString(), status: 'active', reminded: false, ...booking };
      data.bookings.push(item);
      save();
      return item;
    },

    cancel(id) {
      const b = data.bookings.find((x) => x.id === Number(id));
      if (!b || b.status !== 'active') return null;
      b.status = 'cancelled';
      b.cancelledAt = new Date().toISOString();
      save();
      return b;
    },

    markReminded(id) {
      const b = data.bookings.find((x) => x.id === Number(id));
      if (!b) return;
      b.reminded = true;
      save();
    },
  };
}
