/**
 * Главный конфиг проекта «Бонвиван» (Вика).
 * Вся персональная настройка, тарифы, ссылки и коды доступа — в этом файле.
 */
export const CONFIG = {
  // Бренд и автор
  brandName: 'Бонвиван',
  lessonBadge: 'Закваска с нуля · Первый хлеб',
  lessonTitle: 'Выводим свою закваску и печём первый тартин',
  authorName: 'Вика',
  authorSignature: 'Тихий ритуал и запах свежего хлеба по утрам',
  authorQuote:
    '«10 минут утром и вечером с банкой — твой личный якорь спокойствия. А если на 4-й день она затихнет, я подскажу ровно тот шаг назад с ржаной мукой, который возвращает её к жизни.»',

  // Тарифы (РФ)
  // После подключения Tribute / Prodamus / ЮKassa замените ссылки ниже на платёжные
  tiers: {
    base: {
      id: 'base',
      name: 'Базовый: Закваска с нуля',
      priceRub: 990,
      oldPriceRub: 1590,
      paymentUrl: 'https://t.me/bonvivant_19',
    },
    pro: {
      id: 'pro',
      name: 'Расширенный: Закваска + Первый хлеб и бонусы',
      priceRub: 2490,
      oldPriceRub: 3490,
      paymentUrl: 'https://t.me/bonvivant_19',
    },
  },

  // Подарочный сертификат
  giftPaymentUrl: 'https://t.me/bonvivant_19',

  // Каналы и соцсети
  telegramChannelName: 'Бонвиван · Хлеб и ритуалы',
  telegramHandle: '@bonvivant_19',
  telegramChannelUrl: 'https://t.me/bonvivant_19',
  instagramHandle: '',
  instagramUrl: '', // Вставьте ссылку на Instagram, и кнопка появится автоматически

  // Уровни доступа по коду или ссылке ?key=...
  accessCodes: {
    base: ['ZHIVAYA2026', 'BASE2026', 'BONVIVANT'],
    pro: ['TARTINE2026', 'PRO2026', 'HLEB7', 'GIFT2026'],
  },

  // Включает кнопки быстрого демо-просмотра и скачивание примера сертификата.
  // Перед публичным запуском продаж переключите на false!
  demoMode: true,

  // URL Cloudflare Worker для пересылки вопросов в личный Telegram-бот автора
  questionWebhookUrl: '',
};
