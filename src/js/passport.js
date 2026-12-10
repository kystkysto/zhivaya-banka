import { CONFIG } from '../config.js?v=7';
import { formatFullDate } from './storage.js';

/**
 * Генерирует тёплую вертикальную открытку-паспорт закваски (1080x1920 PNG) для Stories / Telegram.
 */
export function downloadStarterPassport({ starterName, birthDate, tempC }) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  // Фон — тёплое льняное полотно
  const grad = ctx.createLinearGradient(0, 0, 1080, 1920);
  grad.addColorStop(0, '#F8F1E4');
  grad.addColorStop(1, '#ECDEC7');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1080, 1920);

  // Внутренняя тонкая рамка
  ctx.strokeStyle = '#D5C2A6';
  ctx.lineWidth = 4;
  roundRect(ctx, 56, 56, 968, 1808, 44);
  ctx.stroke();

  // Декоративная внутренняя карточка
  ctx.fillStyle = '#FFFBF3';
  roundRect(ctx, 100, 140, 880, 1520, 38);
  ctx.fill();
  ctx.strokeStyle = '#E4D6C0';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Верхний бейдж
  ctx.fillStyle = '#F7E5DA';
  roundRect(ctx, 310, 220, 460, 62, 31);
  ctx.fill();
  ctx.fillStyle = '#9B4320';
  ctx.font = '600 26px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ПАСПОРТ ЖИВОЙ ЗАКВАСКИ', 540, 260);

  // Иллюстрация банки с пузырьками и терракотовой резинкой
  drawJarIllustration(ctx, 540, 640);

  // Заголовок-имя закваски
  ctx.fillStyle = '#8A796B';
  ctx.font = '500 30px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillText('Официально родилась и окрепла:', 540, 995);

  const safeName = (starterName || 'Моя первая закваска').trim().slice(0, 26);
  ctx.fillStyle = '#2A1F18';
  ctx.font = 'italic 700 84px Georgia, "Times New Roman", serif';
  ctx.fillText(safeName, 540, 1100);

  // Разделитель
  ctx.strokeStyle = '#B8562F';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(430, 1150);
  ctx.lineTo(650, 1150);
  ctx.stroke();

  // Данные паспорта
  const stats = [
    ['Дата рождения', birthDate || formatFullDate()],
    ['Путь пройден', '7 дней без паники (и пережила День 4!)'],
    ['Климат кухни', `${tempC || 24} °C · статус: готова к первому хлебу`],
  ];

  let y = 1245;
  stats.forEach(([label, value]) => {
    ctx.fillStyle = '#8A796B';
    ctx.font = '600 24px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.fillText(label.toUpperCase(), 540, y);
    ctx.fillStyle = '#2A1F18';
    ctx.font = '500 34px Georgia, "Times New Roman", serif';
    ctx.fillText(value, 540, y + 46);
    y += 126;
  });

  // Подпись урока внизу
  ctx.fillStyle = '#625246';
  ctx.font = '600 28px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillText(`${CONFIG.brandName} · ${CONFIG.telegramHandle}`, 540, 1770);

  const link = document.createElement('a');
  link.download = `pasport-zakvaski-${safeName.toLowerCase().replace(/\s+/g, '-')}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
  return true;
}

function drawJarIllustration(ctx, cx, cy) {
  ctx.save();
  ctx.translate(cx, cy);

  // Мягкий солнечный круг позади
  ctx.fillStyle = '#F5E7D0';
  ctx.beginPath();
  ctx.arc(0, 10, 225, 0, Math.PI * 2);
  ctx.fill();

  // Крышка
  ctx.fillStyle = '#DFC9AB';
  roundRect(ctx, -110, -210, 220, 34, 14);
  ctx.fill();

  // Стекло банки
  ctx.fillStyle = '#FFFDF8';
  ctx.strokeStyle = '#2A1F18';
  ctx.lineWidth = 7;
  roundRect(ctx, -135, -172, 270, 360, 42);
  ctx.fill();
  ctx.stroke();

  // Купол и масса закваски внутри
  ctx.fillStyle = '#EFE0C6';
  ctx.beginPath();
  ctx.moveTo(-124, -18);
  ctx.quadraticCurveTo(0, -86, 124, -18);
  ctx.lineTo(124, 146);
  ctx.quadraticCurveTo(124, 178, 92, 178);
  ctx.lineTo(-92, 178);
  ctx.quadraticCurveTo(-124, 178, -124, 146);
  ctx.closePath();
  ctx.fill();

  // Пузырьки
  const bubbles = [
    [-68, 40, 13], [-24, 12, 18], [45, 32, 15], [82, 85, 11],
    [-40, 102, 16], [14, 78, 12], [-78, 130, 9], [52, 136, 14],
    [0, -14, 10], [-48, -10, 8], [58, -6, 9], [10, 132, 8],
  ];
  ctx.fillStyle = 'rgba(138, 107, 78, 0.36)';
  bubbles.forEach(([bx, by, r]) => {
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fill();
  });

  // Терракотовая резинка
  ctx.fillStyle = '#B8562F';
  roundRect(ctx, -144, 52, 288, 22, 11);
  ctx.fill();

  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
