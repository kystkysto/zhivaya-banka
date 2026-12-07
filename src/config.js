/**
 * Главный конфиг проекта «Живая банка» (Вика).
 * Вся персональная настройка, тарифы, ссылки и коды доступа — в этом файле.
 */
export const CONFIG = {
  // Бренд и автор
  brandName: 'Живая банка',
  lessonBadge: 'Закваска с нуля · Первый хлеб',
  lessonTitle: 'Выводим свою закваску и печём первый тартин',
  authorName: 'Вика',
  authorSignature: 'Тихий ритуал и запах свежего хлеба по утрам',
  authorQuote:
    '«10 минут утром и вечером с банкой — твой личный якорь спокойствия. А если на 4-й день она затихнет, я подскажу ровно тот шаг назад с ржаной мукой, который возвращает её к жизни.»',

  // Тарифы (РФ)
  tiers: {
    base: {
      id: 'base',
      name: 'Базовый: Закваска с нуля',
      priceRub: 990,
      oldPriceRub: 1590,
      paymentUrl: 'https://t.me/your_payment_bot?start=base',
    },
    pro: {
      id: 'pro',
      name: 'Расширенный: Закваска + Первый хлеб и бонусы',
      priceRub: 2490,
      oldPriceRub: 3490,
      paymentUrl: 'https://t.me/your_payment_bot?start=pro',
    },
  },

  // Подарочный сертификат
  giftPaymentUrl: 'https://t.me/your_payment_bot?start=gift',

  // Каналы и соцсети
  telegramChannelName: 'Тёплая кухня · Хлеб и ритуалы',
  telegramHandle: '@teplaya_banka',
  telegramChannelUrl: 'https://t.me/teplaya_banka',
  instagramHandle: '@teplaya_banka',
  instagramUrl: 'https://instagram.com/teplaya_banka',

  // Уровни доступа по коду или ссылке ?key=...
  // Базовый открывает Модуль 1 (Закваска + Анти-паника + Вопросы).
  // Расширенный открывает всё: Модуль 1 + Модуль 2 (Первый тартин) + Бонусы (багет, заморозка, остатки).
  accessCodes: {
    base: ['ZHIVAYA2026', 'BASE2026', 'BANKA'],
    pro: ['TARTINE2026', 'PRO2026', 'HLEB7', 'GIFT2026'],
  },

  // Включает кнопки быстрого демо-просмотра (открывает Расширенный тариф) и скачивание примера сертификата.
  // Перед публичным запуском продаж переключите на false!
  demoMode: true,

  // URL Cloudflare Worker для пересылки вопросов в личный Telegram-бот автора (см. worker/telegram-intake-worker.js)
  questionWebhookUrl: '',
};
