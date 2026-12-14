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
  pickPdfFont,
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
      { y: 165.0, val: participant.surname || '—' },
      { y: 180.5, val: participant.fullName || '—' },
      { y: 196.0, val: dobAgeText },
      { y: 212.0, val: genderText },
      { y: 227.5, val: participant.mobileNumber || '—' },
      { y: 243.0, val: participant.email || '—' },
      { y: 258.5, val: locationText || '—' },
    ];

    doc.fillColor('#2B160C');
    for (const row of slipRows) {
      const fontName = pickPdfFont(row.val, fonts, true);
      drawFittedText(doc, row.val, px(247), px(row.y), px(268), fontName, 8.0, 5.6);
    }

    // 4. Participant Photograph inside Gold Frame
    if (photoBuffer) {
      try {
        doc.image(photoBuffer, px(543), px(166), {
          fit: [px(148), px(86)],
          align: 'center',
          valign: 'center',
        });
      } catch {
        doc
          .fillColor('#691726')
          .font(fonts.regular)
          .fontSize(7.5)
          .text(tr.reg.photoUnavailable, px(543), px(202), {
            width: px(148),
            align: 'center',
          });
      }
    } else {
      doc
        .fillColor('#691726')
        .font(fonts.regular)
        .fontSize(7.5)
        .text(tr.reg.photoUnavailable, px(543), px(202), {
          width: px(148),
          align: 'center',
        });
    }

    // 5. Day - 2 & Day - 1 Attendance Tickets
    const tickets = [
      {
        rowYs: [718.5, 730.5, 741.5, 753.0],
        qrX: 606.5,
        qrY: 652.0,
        pillY: 716.5,
      },
      {
        rowYs: [873.5, 885.0, 896.5, 908.0],
        qrX: 607.0,
        qrY: 806.5,
        pillY: 870.5,
      },
    ];

    for (const ticket of tickets) {
      const ticketRows = [
        { y: ticket.rowYs[0], val: fullDisplayName || participant.fullName || '—' },
        { y: ticket.rowYs[1], val: participant.mobileNumber || '—' },
        { y: ticket.rowYs[2], val: dobAgeText },
        { y: ticket.rowYs[3], val: locationText || '—' },
      ];

      doc.fillColor('#2B160C');
      for (const r of ticketRows) {
        const fontName = pickPdfFont(r.val, fonts, true);
        drawFittedText(doc, r.val, px(334), px(r.y), px(182), fontName, 7.4, 5.2);
      }

      if (qrBuffer) {
        try {
          doc.image(qrBuffer, px(ticket.qrX), px(ticket.qrY), {
            fit: [px(50), px(50)],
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
        px(125),
        fonts.bold,
        8.5,
        6.5,
        { align: 'center' }
      );
    }

    doc.end();
  });
}
