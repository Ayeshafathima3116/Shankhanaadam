import fs from 'node:fs/promises';
import PDFDocument from 'pdfkit';
import { env } from '../config/env.js';
import { loadPhotoBuffer } from './storageService.js';
import {
  generateQrPngBuffer,
  reconstructQrPayload,
} from './qrTokenService.js';
import {
  normalizePdfLang,
  PDF_TRANSLATIONS,
  registerPdfFonts,
} from '../i18n/pdfTranslations.js';

async function loadAssetSafe(filePath) {
  try {
    return await fs.readFile(filePath);
  } catch {
    return null;
  }
}

function formatDateDisplay(value, locale = 'en-IN') {
  if (!value) return 'N/A';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  try {
    return d.toLocaleDateString(locale, {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return d.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }
}

function mapGender(tr, val) {
  if (val === 'Male') return tr.common.male;
  if (val === 'Female') return tr.common.female;
  if (val === 'Other') return tr.common.other;
  return val;
}

function mapStatus(tr, val) {
  if (val === 'Confirmed') return tr.common.confirmed;
  if (val === 'Pending Review') return tr.common.pendingReview;
  if (val === 'Cancelled') return tr.common.cancelled;
  return val;
}

/**
 * Draws single-line or bounded text with automatic font-size shrink-to-fit
 * so dynamic participant values fit cleanly within template cells.
 */
function drawFittedText(
  doc,
  text,
  x,
  y,
  maxWidth,
  fontName,
  preferredSize,
  minSize = 6.5,
  options = {}
) {
  const str = String(text ?? '—').trim() || '—';
  let fontSize = preferredSize;
  doc.font(fontName).fontSize(fontSize);
  while (fontSize > minSize && doc.widthOfString(str) > maxWidth) {
    fontSize -= 0.4;
    doc.fontSize(fontSize);
  }
  const yOffset = (preferredSize - fontSize) * 0.45;
  doc.text(str, x, y + yOffset, {
    width: maxWidth,
    lineBreak: false,
    ellipsis: true,
    ...options,
  });
}

/**
 * Generates an official Registration Confirmation Slip + Day-1/Day-2 Attendance Ticket PDF
 * using the master visual template (682x1024 scaled to 595.28x893.80pt).
 */
export async function generateRegistrationPdfBuffer(
  participant,
  eventInfo = null,
  lang = 'en',
  qrPayloadOverride = null
) {
  const langCode = normalizePdfLang(lang);
  const tr = PDF_TRANSLATIONS[langCode] || PDF_TRANSLATIONS.en;

  const qrPayload = qrPayloadOverride || reconstructQrPayload(participant);

  const [templateBuffer, photoBuffer, qrBuffer] = await Promise.all([
    loadAssetSafe(env.confirmationSlipTemplatePath),
    loadPhotoBuffer(participant.photo),
    qrPayload ? generateQrPngBuffer(qrPayload).catch(() => null) : Promise.resolve(null),
  ]);

  return new Promise((resolve, reject) => {
    const templateW = 733;
    const templateH = 1024;
    const pageW = 595.28;
    const scale = pageW / templateW;
    const pageH = Math.round(templateH * scale * 100) / 100;
    const px = (v) => v * scale;

    const doc = new PDFDocument({
      size: [pageW, pageH],
      margin: 0,
      info: {
        Title: `${tr.reg.docTitle} - ${participant.participantId}`,
        Author: 'Shankha Naadam 2027 Coordination Desk',
        Subject: tr.reg.docSubject,
      },
    });

    const fonts = registerPdfFonts(doc);

    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // 1. Background Confirmation Slip & Attendance Ticket Template
    if (templateBuffer) {
      doc.image(templateBuffer, 0, 0, { width: pageW, height: pageH });
    } else {
      doc.rect(0, 0, pageW, pageH).fill('#FCF5DF');
    }

    // 2. Top-Right Header Badge: Highlighted Unique Participant ID & Registration Status
    // 2. Top-Right Header Badge: Highlighted Unique Participant ID
    doc.save();
    doc
      .roundedRect(px(560), px(63), px(136), px(20), 4)
      .lineWidth(0.9)
      .fillAndStroke('#FFE066', '#C49B43');
    doc.restore();
    doc.fillColor('#520810');
    drawFittedText(
      doc,
      participant.participantId,
      px(562),
      px(66),
      px(132),
      fonts.bold,
      12.5,
      8.0,
      { align: 'center' }
    );

    // 3. Official Confirmation Slip Table Values (aligned right of template colons)
    const fullDisplayName = `${participant.surname || ''} ${participant.fullName || ''}`.trim();
    const dobAgeText = `${formatDateDisplay(participant.dateOfBirth, tr.locale)} (${participant.age} ${tr.common.years})`;
    const genderText = `${mapGender(tr, participant.gender)}${participant.bloodGroup ? ` (${participant.bloodGroup})` : ''}`;
    const locationText = [participant.city, participant.district, participant.state]
      .filter(Boolean)
      .join(', ');

    const slipRows = [
      { y: 155, val: participant.surname || '—' },
      { y: 170.5, val: participant.fullName || '—' },
      { y: 186, val: dobAgeText },
      { y: 201.5, val: genderText },
      { y: 217, val: participant.mobileNumber || '—' },
      { y: 232.5, val: participant.email || '—' },
      { y: 248, val: locationText || '—' },
    ];

    doc.fillColor('#2B160C');
    for (const row of slipRows) {
      drawFittedText(doc, row.val, px(244), px(row.y), px(248), fonts.regular, 8.2, 5.8);
    }

    // 4. Participant Photograph inside Gold Frame (x=537..697, y=158..248)
    if (photoBuffer) {
      try {
        doc.image(photoBuffer, px(543), px(162), {
          fit: [px(148), px(82)],
          align: 'center',
          valign: 'center',
        });
      } catch {
        doc
          .fillColor('#691726')
          .font(fonts.regular)
          .fontSize(7.5)
          .text(tr.reg.photoUnavailable, px(543), px(198), {
            width: px(148),
            align: 'center',
          });
      }
    } else {
      doc
        .fillColor('#691726')
        .font(fonts.regular)
        .fontSize(7.5)
        .text(tr.reg.photoUnavailable, px(543), px(198), {
          width: px(148),
          align: 'center',
        });
    }

    // 5. Day - 2 & Day - 1 Attendance Tickets
    const tickets = [
      {
        rowsStartY: 699,
        qrX: 606,
        qrY: 642,
        pillY: 704,
      },
      {
        rowsStartY: 851,
        qrX: 606,
        qrY: 797,
        pillY: 858,
      },
    ];

    for (const ticket of tickets) {
      const ticketRows = [
        { y: ticket.rowsStartY, val: fullDisplayName || participant.fullName || '—' },
        { y: ticket.rowsStartY + 12, val: participant.mobileNumber || '—' },
        { y: ticket.rowsStartY + 24, val: dobAgeText },
        { y: ticket.rowsStartY + 36, val: locationText || '—' },
      ];

      doc.fillColor('#2B160C');
      for (const r of ticketRows) {
        drawFittedText(doc, r.val, px(326), px(r.y), px(190), fonts.regular, 7.8, 5.5);
      }

      if (qrBuffer) {
        try {
          doc.image(qrBuffer, px(ticket.qrX), px(ticket.qrY), {
            fit: [px(49), px(49)],
            align: 'center',
            valign: 'center',
          });
        } catch {
          // Skip gracefully if QR buffer fails
        }
      }

      doc.fillColor('#FFE066');
      drawFittedText(
        doc,
        participant.participantId,
        px(570),
        px(ticket.pillY),
        px(123),
        fonts.bold,
        10.0,
        7.0,
        { align: 'center' }
      );
    }

    doc.end();
  });
}
