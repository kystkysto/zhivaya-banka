/**
 * Cloudflare Worker: безопасный приёмник вопросов из блока «Вопросы в общий котёл»
 * в личный Telegram-бот автора.
 *
 * Переменные окружения (Settings -> Variables and Secrets):
 * - TELEGRAM_BOT_TOKEN (Secret): токен от @BotFather
 * - TELEGRAM_CHAT_ID (Text): ваш Telegram chat_id (или ID приватного чата для сбора вопросов)
 * - ALLOWED_ORIGIN (Text, опционально): домен вашего сайта, например https://banka.ru (по умолчанию *)
 */
export default {
  async fetch(request, env) {
    const allowedOrigin = env.ALLOWED_ORIGIN || '*';
    const corsHeaders = {
      'Access-Control-Allow-Origin': allowedOrigin,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (request.method !== 'POST') {
      return jsonResponse({ ok: false, error: 'Method not allowed' }, 405, corsHeaders);
    }

    try {
      const body = await request.json();
      const name = clean(body.name, 80) || 'Без имени';
      const day = clean(body.day, 20) || 'Не указан';
      const temp = clean(body.temp, 20) || '—';
      const question = clean(body.question, 1500);

      if (!question || question.length < 5) {
        return jsonResponse({ ok: false, error: 'Слишком короткий вопрос' }, 400, corsHeaders);
      }

      if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) {
        return jsonResponse({ ok: false, error: 'Worker не настроен (нет токена/chat_id)' }, 500, corsHeaders);
      }

      const text = [
        '🫙 <b>Новый вопрос в «Общий котёл»</b>',
        '',
        `👤 <b>От:</b> ${escapeHtml(name)}`,
        `📅 <b>День:</b> ${escapeHtml(day)}`,
        `🌡 <b>Кухня:</b> ${escapeHtml(temp)}`,
        '',
        `💬 ${escapeHtml(question)}`,
      ].join('\n');

      const tgRes = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: env.TELEGRAM_CHAT_ID,
          text,
          parse_mode: 'HTML',
        }),
      });

      const tgData = await tgRes.json();
      if (!tgRes.ok || !tgData.ok) {
        return jsonResponse({ ok: false, error: 'Ошибка отправки в Telegram' }, 502, corsHeaders);
      }

      return jsonResponse({ ok: true }, 200, corsHeaders);
    } catch (err) {
      return jsonResponse({ ok: false, error: 'Некорректный запрос' }, 400, corsHeaders);
    }
  },
};

function clean(value, maxLen) {
  return String(value ?? '').trim().slice(0, maxLen);
}

function escapeHtml(str) {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function jsonResponse(payload, status, headers) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...headers },
  });
}
