import { CONFIG } from '../config.js?v=7';

/**
 * Генератор подарочного сертификата (1080x1920 PNG) в эстетике «тихая роскошь»:
 * кашемирово-бежевый фон, тонкая золотистая рамка, антиква Lora/Georgia, имя получателя,
 * личное пожелание и промокод доступа.
 */
export function downloadGiftCertificate({ tierId, recipientName, senderNote, promoCode }) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  const tier = tierId === 'base' ? CONFIG.tiers.base : CONFIG.tiers.pro;
  const toName = (recipientName || 'Кате').trim().slice(0, 32);
  const note =
    (senderNote || 'Пусть на твоей кухне всегда пахнет домом, уютом и свежим хлебом по утрам.').trim().slice(0, 140);
  const code = (promoCode || (tierId === 'base' ? 'ZHIVAYA2026' : 'GIFT2026')).toUpperCase();

  // Кашемирово-бежевый градиент
  const grad = ctx.createLinearGradient(0, 0, 1080, 1920);
  grad.addColorStop(0, '#F5EDE1');
  grad.addColorStop(0.55, '#ECE0CE');
  grad.addColorStop(1, '#E2D2BC');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1080, 1920);

  // Внешняя тонкая кашемировая рамка
  ctx.strokeStyle = '#C7B091';
  ctx.lineWidth = 3;
  roundRect(ctx, 54, 54, 972, 1812, 36);
  ctx.stroke();

  // Центральная карточка цвета тёплого шёлка
  ctx.fillStyle = '#FCF8F0';
  roundRect(ctx, 96, 118, 888, 1684, 30);
  ctx.fill();
  ctx.strokeStyle = '#DFCDBA';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Тонкий золотистый декор сверху
  ctx.fillStyle = '#9C7B52';
  ctx.font = '600 24px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ПОДАРОЧНЫЙ СЕРТИФИКАТ', 540, 224);

  ctx.strokeStyle = '#C7B091';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(410, 256);
  ctx.lineTo(670, 256);
  ctx.stroke();

  // Название бренда
  ctx.fillStyle = '#2A1F18';
  ctx.font = 'italic 600 84px Georgia, "Times New Roman", serif';
  ctx.fillText(CONFIG.brandName, 540, 384);

  ctx.fillStyle = '#7C6858';
  ctx.font = '400 30px Georgia, "Times New Roman", serif';
  ctx.fillText('Эстетичное хобби и ритуал свежего хлеба', 540, 444);

  // Минималистичная эмблема-колосок и банка в тонкой линии
  drawMinimalistEmblem(ctx, 540, 625);

  // Кому подарок
  ctx.fillStyle = '#9A8470';
  ctx.font = '600 22px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillText('ПОДАРОК К НОВОМУ ГОДУ · КОМУ:', 540, 845);

  ctx.fillStyle = '#2A1F18';
  setFittedFont(ctx, toName, 'italic 700', 'Georgia, "Times New Roman", serif', 66, 36, 760);
  ctx.fillText(toName, 540, 932);

  // Личное пожелание (перенос по строкам)
  ctx.fillStyle = '#5B4B3F';
  ctx.font = 'italic 400 32px Georgia, "Times New Roman", serif';
  drawWrappedText(ctx, `«${note}»`, 540, 1025, 720, 48);

  // Блок тарифа (с гарантированными отступами слева/справа)
  ctx.fillStyle = '#F5ECE0';
  roundRect(ctx, 148, 1208, 784, 156, 22);
  ctx.fill();
  ctx.strokeStyle = '#DFCDBA';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#9C7B52';
  ctx.font = '600 21px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillText('ОТКРЫВАЕТ ПОЛНЫЙ ДОСТУП', 540, 1260);

  ctx.fillStyle = '#2A1F18';
  setFittedFont(ctx, tier.name, '600', 'Georgia, "Times New Roman", serif', 28, 20, 710);
  ctx.fillText(tier.name, 540, 1318);

  // Блок промокода
  ctx.fillStyle = '#231A14';
  roundRect(ctx, 218, 1412, 644, 164, 24);
  ctx.fill();

  ctx.fillStyle = '#C7B9A7';
  ctx.font = '500 22px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillText('КОД АКТИВАЦИИ НА САЙТЕ', 540, 1468);

  ctx.fillStyle = '#F7EFE2';
  ctx.font = '700 50px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(code, 540, 1536);

  // Нижняя подпись
  ctx.fillStyle = '#7C6858';
  ctx.font = '500 25px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillText(`Открой сайт урока и введи код · ${CONFIG.telegramHandle}`, 540, 1666);

  ctx.fillStyle = '#9A8470';
  ctx.font = 'italic 400 26px Georgia, "Times New Roman", serif';
  ctx.fillText(`С теплом, ${CONFIG.authorName} · ${CONFIG.brandName}`, 540, 1732);

  const link = document.createElement('a');
  const slug = toName.toLowerCase().replace(/[^a-zа-яё0-9]+/gi, '-').replace(/^-|-$/g, '') || 'podarok';
  link.download = `sertifikat-${slug}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
  return true;
}

function drawMinimalistEmblem(ctx, cx, cy) {
  ctx.save();
  ctx.translate(cx, cy);

  // Мягкий кашемировый круг
  ctx.fillStyle = '#F2E7D6';
  ctx.beginPath();
  ctx.arc(0, 0, 128, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#C7B091';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 114, 0, Math.PI * 2);
  ctx.stroke();

  // Силуэт буханки и колоска в тонкой линии
  ctx.strokeStyle = '#2A1F18';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(-64, 36);
  ctx.quadraticCurveTo(-66, -34, 0, -40);
  ctx.quadraticCurveTo(66, -34, 64, 36);
  ctx.closePath();
  ctx.stroke();

  // Надрез-ушко на хлебе
  ctx.strokeStyle = '#B8562F';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-26, -12);
  ctx.quadraticCurveTo(4, -26, 30, -2);
  ctx.stroke();

  // 3 тонкие линии пара над тёплым хлебом
  ctx.strokeStyle = '#9C7B52';
  ctx.lineWidth = 3;
  [-22, 0, 22].forEach((x) => {
    ctx.beginPath();
    ctx.moveTo(x, -56);
    ctx.quadraticCurveTo(x - 6, -72, x + 2, -88);
    ctx.stroke();
  });

  ctx.restore();
}

function setFittedFont(ctx, text, weightStyle, family, maxPx, minPx, maxWidth) {
  let size = maxPx;
  while (size > minPx) {
    ctx.font = `${weightStyle} ${size}px ${family}`;
    if (ctx.measureText(text).width <= maxWidth) break;
    size -= 1;
  }
  ctx.font = `${weightStyle} ${size}px ${family}`;
}

function drawWrappedText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(/\s+/);
  let line = '';
  let currY = y;
  let lines = 0;

  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, currY);
      line = words[i];
      currY += lineHeight;
      lines += 1;
      if (lines >= 3) break;
    } else {
      line = test;
    }
  }
  if (line && lines < 3) {
    ctx.fillText(line, x, currY);
  }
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
