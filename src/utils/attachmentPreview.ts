import {
  ATTACHMENT_PDF_METADATA,
  SAMPLE_PDF_DATA_URL,
} from '../data/mandatoryAttachments';
import type { Attachment } from '../types';

const LEGACY_TEMPLATE_NAMES = new Set([
  'وثيقة_إثبات_الملكية.svg',
  'عقد_الإشراف_الهندسي.svg',
  'ترخيص_المكتب_الهندسي.svg',
  'تقرير_حساب_كميات_الحفر_والردم.svg',
  'المخطط_الكنتوري_الرقمي.svg',
  'الرفع_المساحي_الطبوغرافي_XYZ.csv',
  'بيانات_UTM_SANSRS.csv',
  'نموذج_سطحي_رقمي_TIN.svg',
  'Ground Level.shp',
  'أرصاد_حدود_الأرض.shp',
]);

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, data = ''] = dataUrl.split(',');
  const mimeMatch = header.match(/data:(.*?);/);
  const mime = mimeMatch?.[1] || 'application/octet-stream';
  const isBase64 = header.includes(';base64');

  if (isBase64) {
    const binary = atob(data);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes.buffer], { type: mime });
  }

  return new Blob([decodeURIComponent(data)], { type: mime });
}

function isBuiltInOrLegacyTemplate(attachment: Attachment): boolean {
  if (attachment.dataUrl === SAMPLE_PDF_DATA_URL) {
    return true;
  }
  if (LEGACY_TEMPLATE_NAMES.has(attachment.name)) {
    return true;
  }
  if (
    attachment.type === 'image/svg+xml' &&
    attachment.dataUrl.includes('svg') &&
    attachment.name.endsWith('.svg')
  ) {
    return true;
  }
  return false;
}

function toPdfFileName(fileName: string): string {
  const trimmed = (fileName || 'مرفق').trim();
  if (trimmed.toLowerCase().endsWith('.pdf')) {
    return trimmed;
  }
  const dotIndex = trimmed.lastIndexOf('.');
  const base = dotIndex > 0 ? trimmed.slice(0, dotIndex) : trimmed;
  return `${base.replace(/\s+/g, '_')}.pdf`;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const clean = text.trim();
  if (!clean) return ['—'];

  const paragraphs = clean.split(/\r?\n/);
  const lines: string[] = [];

  for (const paragraph of paragraphs) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;

    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) {
          lines.push(current);
          current = '';
        }
        // إذا كانت الكلمة الواحدة أطول من العرض المتاح نقسّمها حرفياً لمنع التجاوز
        if (ctx.measureText(word).width > maxWidth) {
          let chunk = '';
          for (const char of word) {
            const nextChunk = chunk + char;
            if (ctx.measureText(nextChunk).width <= maxWidth) {
              chunk = nextChunk;
            } else {
              if (chunk) lines.push(chunk);
              chunk = char;
            }
          }
          current = chunk;
        } else {
          current = word;
        }
      }
    }
    if (current) {
      lines.push(current);
    }
  }

  return lines.length > 0 ? lines : ['—'];
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function buildPdfFromJpegBytes(
  jpegBytes: Uint8Array,
  imgWidth: number,
  imgHeight: number,
): Blob {
  const encoder = new TextEncoder();
  const pageW = 595.28;
  const pageH = 841.89;
  const contentStream = `q\n${pageW} 0 0 ${pageH} 0 0 cm\n/Im0 Do\nQ\n`;
  const contentBytes = encoder.encode(contentStream);

  const chunks: Uint8Array[] = [];
  let offset = 0;

  const pushBytes = (bytes: Uint8Array) => {
    chunks.push(bytes);
    offset += bytes.length;
  };
  const pushStr = (text: string) => {
    pushBytes(encoder.encode(text));
  };

  pushBytes(
    new Uint8Array([
      0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25, 0xe2, 0xe3,
      0xcf, 0xd3, 0x0a,
    ]),
  );

  const objOffsets: number[] = [0];

  objOffsets[1] = offset;
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  objOffsets[2] = offset;
  pushStr('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

  objOffsets[3] = offset;
  pushStr(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`,
  );

  objOffsets[4] = offset;
  pushStr(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imgWidth} /Height ${imgHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`,
  );
  pushBytes(jpegBytes);
  pushStr('\nendstream\nendobj\n');

  objOffsets[5] = offset;
  pushStr(
    `5 0 obj\n<< /Length ${contentBytes.length} >>\nstream\n`,
  );
  pushBytes(contentBytes);
  pushStr('endstream\nendobj\n');

  const xrefOffset = offset;
  pushStr('xref\n0 6\n0000000000 65535 f \n');
  for (let i = 1; i <= 5; i += 1) {
    pushStr(`${String(objOffsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(
    `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`,
  );

  const combined = new Uint8Array(offset);
  let cursor = 0;
  for (const chunk of chunks) {
    combined.set(chunk, cursor);
    cursor += chunk.length;
  }

  return new Blob([combined.buffer], { type: 'application/pdf' });
}

function createFormattedPdfBlob(
  attachment: Attachment,
  pdfFileName: string,
): Blob | null {
  const canvas = document.createElement('canvas');
  const width = 1240;
  const height = 1754;
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const meta =
    ATTACHMENT_PDF_METADATA[pdfFileName] ??
    ATTACHMENT_PDF_METADATA[attachment.name];
  const titleText = attachment.description || pdfFileName;
  const categoryText = meta?.category ?? 'مرفق إلكتروني للطلب الزراعي';
  const summaryText =
    meta?.summary ??
    'نسخة إلكترونية معتمدة بصيغة PDF مرفقة ضمن متطلبات طلب استصلاح الأراضي الزراعية.';

  const rows: Array<{ label: string; value: string; ltrValue?: boolean }> = [
    { label: 'اسم الملف', value: pdfFileName, ltrValue: true },
    { label: 'تصنيف المرفق', value: categoryText },
    ...(meta?.details ?? [
      { label: 'صيغة الملف', value: 'PDF (Portable Document Format)' },
      { label: 'حالة المرفق', value: 'مرفق وجاهز للمعاينة' },
    ]),
  ];

  // خلفية الصفحة
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  // إطار خارجي أنيق للصفحة
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 36, 36, width - 72, height - 72, 18);
  ctx.stroke();

  // الترويسة العلوية الرسمية
  drawRoundedRect(ctx, 36, 36, width - 72, 176, 18);
  ctx.fillStyle = '#006847';
  ctx.fill();
  ctx.fillRect(36, 176, width - 72, 36);

  // شارة PDF في أعلى اليسار
  drawRoundedRect(ctx, 84, 86, 230, 56, 28);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.direction = 'rtl';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 22px Cairo, Tahoma, Arial, sans-serif';
  ctx.fillText('مستند PDF معتمد', 199, 114);

  // عنوان الجهة في أعلى اليمين
  ctx.textAlign = 'right';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 30px Cairo, Tahoma, Arial, sans-serif';
  ctx.fillText('منصة نما — خدمة استصلاح الأراضي الزراعية', width - 84, 98);
  ctx.fillStyle = '#D1FAE5';
  ctx.font = '600 21px Cairo, Tahoma, Arial, sans-serif';
  ctx.fillText('نموذج معاينة المرفقات الإلزامية للطلب', width - 84, 146);

  // عنوان المرفق الرئيسي مع التفاف تلقائي منضبط
  let cursorY = 278;
  const contentLeft = 84;
  const contentRight = width - 84;
  const contentWidth = contentRight - contentLeft;

  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 32px Cairo, Tahoma, Arial, sans-serif';
  const titleLines = wrapCanvasText(ctx, titleText, contentWidth);
  for (const line of titleLines) {
    ctx.fillText(line, contentRight, cursorY);
    cursorY += 48;
  }

  cursorY += 8;
  ctx.fillStyle = '#006847';
  ctx.font = '600 23px Cairo, Tahoma, Arial, sans-serif';
  const categoryLines = wrapCanvasText(ctx, categoryText, contentWidth);
  for (const line of categoryLines) {
    ctx.fillText(line, contentRight, cursorY);
    cursorY += 34;
  }

  cursorY += 16;
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(contentLeft, cursorY);
  ctx.lineTo(contentRight, cursorY);
  ctx.stroke();

  cursorY += 42;

  // عنوان جدول البيانات
  ctx.fillStyle = '#006847';
  ctx.font = '700 25px Cairo, Tahoma, Arial, sans-serif';
  ctx.fillText('بيانات المرفق الأساسية', contentRight, cursorY);
  cursorY += 24;

  // حساب أبعاد الصفوف أولاً لمنع أي تداخل أو قص
  const labelColWidth = 340;
  const colGap = 36;
  const rowPadX = 28;
  const rowPadY = 22;
  const valueColWidth = contentWidth - rowPadX * 2 - labelColWidth - colGap;
  const lineHeight = 34;

  const measuredRows = rows.map((row) => {
    ctx.font = '700 22px Cairo, Tahoma, Arial, sans-serif';
    const labelLines = wrapCanvasText(ctx, row.label, labelColWidth);
    ctx.font = '600 22px Cairo, Tahoma, Arial, sans-serif';
    const valueLines = wrapCanvasText(ctx, row.value, valueColWidth);
    const maxLines = Math.max(labelLines.length, valueLines.length);
    const rowHeight = rowPadY * 2 + maxLines * lineHeight;
    return { ...row, labelLines, valueLines, rowHeight };
  });

  const tableHeight = measuredRows.reduce((sum, r) => sum + r.rowHeight, 0);

  // رسم إطار الجدول
  drawRoundedRect(ctx, contentLeft, cursorY, contentWidth, tableHeight, 14);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  let rowY = cursorY;
  measuredRows.forEach((row, index) => {
    if (index % 2 === 0) {
      ctx.save();
      drawRoundedRect(ctx, contentLeft, cursorY, contentWidth, tableHeight, 14);
      ctx.clip();
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(contentLeft, rowY, contentWidth, row.rowHeight);
      ctx.restore();
    }

    if (index > 0) {
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(contentLeft, rowY);
      ctx.lineTo(contentRight, rowY);
      ctx.stroke();
    }

    // عمود التسمية (يمين)
    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#475569';
    ctx.font = '700 22px Cairo, Tahoma, Arial, sans-serif';
    row.labelLines.forEach((line, lineIdx) => {
      ctx.fillText(
        line,
        contentRight - rowPadX,
        rowY + rowPadY + lineIdx * lineHeight,
      );
    });

    // عمود القيمة (يسار)
    ctx.fillStyle = '#0F172A';
    ctx.font = '600 22px Cairo, Tahoma, Arial, sans-serif';
    if (row.ltrValue) {
      ctx.direction = 'ltr';
      ctx.textAlign = 'left';
      row.valueLines.forEach((line, lineIdx) => {
        ctx.fillText(
          line,
          contentLeft + rowPadX,
          rowY + rowPadY + lineIdx * lineHeight,
        );
      });
    } else {
      ctx.direction = 'rtl';
      ctx.textAlign = 'right';
      const valueRightX = contentRight - rowPadX - labelColWidth - colGap;
      row.valueLines.forEach((line, lineIdx) => {
        ctx.fillText(
          line,
          valueRightX,
          rowY + rowPadY + lineIdx * lineHeight,
        );
      });
    }

    rowY += row.rowHeight;
  });

  cursorY = rowY + 42;

  // صندوق الوصف والاعتماد
  ctx.direction = 'rtl';
  ctx.font = '600 22px Cairo, Tahoma, Arial, sans-serif';
  const summaryLines = wrapCanvasText(ctx, summaryText, contentWidth - 64);
  const summaryBoxHeight = 68 + summaryLines.length * 36;

  drawRoundedRect(ctx, contentLeft, cursorY, contentWidth, summaryBoxHeight, 14);
  ctx.fillStyle = '#ECFDF5';
  ctx.fill();
  ctx.strokeStyle = '#A7F3D0';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#065F46';
  ctx.font = '700 23px Cairo, Tahoma, Arial, sans-serif';
  ctx.fillText('وصف المرفق', contentRight - 32, cursorY + 22);

  ctx.fillStyle = '#064E3B';
  ctx.font = '500 21px Cairo, Tahoma, Arial, sans-serif';
  summaryLines.forEach((line, idx) => {
    ctx.fillText(line, contentRight - 32, cursorY + 60 + idx * 34);
  });

  // تذييل الصفحة
  const footerY = height - 110;
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(contentLeft, footerY - 26);
  ctx.lineTo(contentRight, footerY - 26);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#64748B';
  ctx.font = '600 20px Cairo, Tahoma, Arial, sans-serif';
  ctx.fillText(
    'مستند إلكتروني مرفق بصيغة PDF — بوابة استصلاح الأراضي الزراعية',
    width / 2,
    footerY + 6,
  );

  const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.92);
  const base64 = jpegDataUrl.split(',')[1] ?? '';
  const binary = atob(base64);
  const jpegBytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    jpegBytes[i] = binary.charCodeAt(i);
  }

  return buildPdfFromJpegBytes(jpegBytes, width, height);
}

/**
 * يفتح المرفق في تبويب جديد ويعرضه بشكل منضبط (PDF أو صورة أو رابط تنزيل).
 */
export function openAttachmentInNewTab(attachment: Attachment): void {
  const isTemplate = isBuiltInOrLegacyTemplate(attachment);
  const downloadName = isTemplate
    ? toPdfFileName(attachment.name)
    : attachment.name || 'attachment.pdf';

  const generatedPdf = isTemplate
    ? createFormattedPdfBlob(attachment, downloadName)
    : null;

  const blob = generatedPdf ?? dataUrlToBlob(attachment.dataUrl);
  const objectUrl = URL.createObjectURL(blob);

  const isPdf =
    Boolean(generatedPdf) ||
    attachment.type === 'application/pdf' ||
    downloadName.toLowerCase().endsWith('.pdf');
  const isImage = !isPdf && attachment.type.startsWith('image/');

  const previewWindow = window.open('', '_blank');
  if (!previewWindow) {
    window.open(objectUrl, '_blank', 'noopener,noreferrer');
    return;
  }

  const rawTitle = attachment.description || downloadName || 'معاينة المرفق';
  const safeTitle = escapeHtml(rawTitle);
  const safeDownloadName = escapeHtml(downloadName);

  const bodyContent = isPdf
    ? `<iframe src="${objectUrl}#view=FitH" title="${safeTitle}" class="pdf-frame"></iframe>`
    : isImage
      ? `<div class="image-card"><img src="${objectUrl}" alt="${safeTitle}" /></div>`
      : `<div class="fallback-card">
           <p>لا يمكن عرض هذا النوع من الملفات مباشرة داخل الصفحة.</p>
           <a href="${objectUrl}" download="${safeDownloadName}" class="fallback-btn">تحميل الملف</a>
         </div>`;

  previewWindow.document.write(`<!doctype html>
<html lang="ar" dir="rtl">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${safeTitle}</title>
    <style>
      * { box-sizing: border-box; }
      html, body {
        margin: 0;
        padding: 0;
        height: 100%;
      }
      body {
        display: flex;
        flex-direction: column;
        font-family: Cairo, Tahoma, Arial, sans-serif;
        background: #F1F5F9;
        color: #1E293B;
        overflow: hidden;
      }
      header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        padding: 12px 20px;
        background: #006847;
        color: #FFFFFF;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.12);
        flex-shrink: 0;
      }
      header h1 {
        margin: 0;
        flex: 1;
        min-width: 0;
        font-size: 0.98rem;
        font-weight: 700;
        line-height: 1.5;
        word-break: break-word;
      }
      header a {
        flex-shrink: 0;
        white-space: nowrap;
        color: #FFFFFF;
        text-decoration: none;
        background: rgba(255, 255, 255, 0.16);
        border: 1px solid rgba(255, 255, 255, 0.3);
        padding: 8px 14px;
        border-radius: 8px;
        font-size: 0.85rem;
        font-weight: 700;
        transition: background 0.15s ease;
      }
      header a:hover {
        background: rgba(255, 255, 255, 0.26);
      }
      main {
        flex: 1;
        min-height: 0;
        padding: 14px;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .pdf-frame {
        width: min(1180px, 100%);
        height: 100%;
        border: 1px solid #CBD5E1;
        border-radius: 10px;
        background: #FFFFFF;
        box-shadow: 0 6px 24px rgba(15, 23, 42, 0.08);
      }
      .image-card {
        max-width: min(1180px, 100%);
        max-height: 100%;
        padding: 16px;
        background: #FFFFFF;
        border: 1px solid #CBD5E1;
        border-radius: 12px;
        box-shadow: 0 6px 24px rgba(15, 23, 42, 0.08);
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .image-card img {
        max-width: 100%;
        max-height: calc(100vh - 110px);
        width: auto;
        height: auto;
        display: block;
        object-fit: contain;
        border-radius: 6px;
      }
      .fallback-card {
        background: #FFFFFF;
        border: 1px solid #CBD5E1;
        border-radius: 12px;
        padding: 36px 28px;
        text-align: center;
        box-shadow: 0 6px 24px rgba(15, 23, 42, 0.06);
      }
      .fallback-card p {
        margin: 0 0 18px;
        font-weight: 600;
      }
      .fallback-btn {
        display: inline-block;
        background: #006847;
        color: #FFFFFF;
        padding: 10px 20px;
        border-radius: 8px;
        text-decoration: none;
        font-weight: 700;
      }
    </style>
  </head>
  <body>
    <header>
      <h1>${safeTitle}</h1>
      <a href="${objectUrl}" download="${safeDownloadName}">${isPdf ? 'تحميل الملف (PDF)' : 'تحميل الملف'}</a>
    </header>
    <main>${bodyContent}</main>
  </body>
</html>`);
  previewWindow.document.close();

  // تحرير الذاكرة لاحقاً بعد فتح التبويب
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 120_000);
}
