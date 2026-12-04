/**
 * Главный конфиг проекта «Живая банка» (Урок №1: Выводим свою закваску за 7 дней).
 *
 * Чтобы настроить урок под себя, достаточно отредактировать значения в этом файле.
 * Подробная инструкция: docs/launch-guide.md
 */
export const CONFIG = {
  // Бренд и автор
  brandName: 'Живая банка',
  lessonBadge: 'Урок №1 · 7 дней',
  lessonTitle: 'Выводим свою закваску с нуля',
  authorName: 'Аня',
  authorSignature: 'Твой спокойный проводник на кухне',
  authorQuote:
    '«Я не буду читать лекцию про биохимию зерна с умным видом. Просто побуду рядом семь дней, чтобы ты не выкинула банку на четвёртый день из-за паники.»',

  // Цена и оплата
  priceRub: 990,
  oldPriceRub: 1690,
  paymentUrl: 'https://t.me/your_payment_bot', // Замените на ссылку Prodamus / ЮKassa / Tribute / Lava.top

  // Каналы и соцсети
  telegramChannelName: 'Тёплая кухня · Хлеб и мультики',
  telegramHandle: '@teplaya_banka',
  telegramChannelUrl: 'https://t.me/teplaya_banka',
  instagramHandle: '@teplaya_banka',
  instagramUrl: 'https://instagram.com/teplaya_banka',

  // Урок №2 (мостик в финале Дня 7)
  lesson2Title: 'Урок №2: Первый хлеб на своей закваске',
  lesson2Subtitle:
    'Тёплый, хрустящий, без тестомеса и без шаманства — в обычной домашней духовке. Пошаговый тайминг на выходные, чтобы ничего не перекисло и корка хрустела на всю кухню.',
  lesson2Url: 'https://t.me/teplaya_banka',
  lesson2Cta: 'Узнать про Урок №2 в канале',

  // Доступ к закрытой Рабочей зоне
  // Рабочая зона открывается по ссылке вида ?key=ZHIVAYA2026 или по ручному вводу любого кода из списка ниже.
  accessCodes: ['ZHIVAYA2026', 'HLEB7', 'BANKA'],
  // Включает кнопку «Посмотреть изнутри (демо)» на Витрине для быстрого просмотра перед релизом.
  // Перед публичным запуском продаж переключите на false!
  demoMode: true,

  // Форма «Вопросы в общий котёл»
  // Вставьте URL своего Cloudflare Worker (см. worker/telegram-intake-worker.js и docs/launch-guide.md).
  // Если оставить пустым — вопрос сохранится локально + появится кнопка отправки в Telegram в 1 клик.
  questionWebhookUrl: '',
};
