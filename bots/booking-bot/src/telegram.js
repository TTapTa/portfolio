// Тонкая обёртка над Telegram Bot API. Без библиотек — только https из Node.
//
// Особенность: в РФ api.telegram.org часто блокируется, причём DNS отдаёт
// «мёртвый» IP. Поэтому можно прибить запросы к рабочему IP (apiHostIp в config.json):
// TLS-сертификат при этом проверяется по имени api.telegram.org, так что это безопасно.

import https from 'node:https';

const agent = new https.Agent({ keepAlive: true, maxSockets: 4 });

const API_HOST = 'api.telegram.org';

export function call(token, method, payload = {}, options = {}) {
  const { hostIp, timeoutMs = 40000 } = options;

  return new Promise((resolve, reject) => {
    const body = Buffer.from(JSON.stringify(payload), 'utf8');

    const req = https.request(
      {
        method: 'POST',
        // если IP заблокирован по DNS — идём напрямую на рабочий адрес,
        // но сертификат по-прежнему проверяем по имени api.telegram.org
        host: hostIp || API_HOST,
        port: 443,
        servername: API_HOST,
        path: `/bot${token}/${method}`,
        headers: {
          host: API_HOST,
          'content-type': 'application/json',
          'content-length': body.length,
        },
        agent,
        timeout: timeoutMs,
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          let data;
          try {
            data = JSON.parse(text);
          } catch {
            return reject(new Error(`${method}: некорректный ответ (${res.statusCode})`));
          }
          if (!data.ok) {
            const err = new Error(`${method}: ${data.description || res.statusCode}`);
            err.code = data.error_code;
            return reject(err);
          }
          resolve(data.result);
        });
      }
    );

    req.on('timeout', () => req.destroy(new Error(`${method}: таймаут`)));
    req.on('error', reject);
    req.end(body);
  });
}

export function createApi(token, options = {}) {
  const call_ = (method, payload) => call(token, method, payload, options);

  return {
    sendMessage(chatId, text, keyboard) {
      return call_('sendMessage', {
        chat_id: chatId,
        text,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
        reply_markup: keyboard,
      });
    },
    answerCallback(id, text) {
      return call_('answerCallbackQuery', { callback_query_id: id, text }).catch(() => {});
    },
    editMessage(chatId, messageId, text, keyboard) {
      return call_('editMessageText', {
        chat_id: chatId,
        message_id: messageId,
        text,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
        reply_markup: keyboard,
      }).catch((e) => {
        if (!/not modified/i.test(e.message)) throw e;
      });
    },
    getUpdates(offset, timeout = 30) {
      // long polling: ждём дольше, чем просит сервер
      return call(
        token,
        'getUpdates',
        { offset, timeout, allowed_updates: ['message', 'callback_query'] },
        { ...options, timeoutMs: (timeout + 20) * 1000 }
      );
    },
  };
}
