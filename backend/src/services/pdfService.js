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
    const templateW = 682;
    const templateH = 1064;
    const pageW = 595.28;
    const scale = pageW / templateW;
    const pageH = Math.round(templateH * scale * 100) / 100; // 928.71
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
    doc.fillColor('#520810');
    drawFittedText(
      doc,
      participant.participantId,
      px(541),
      px(48.5),
      px(116),
      fonts.bold,
      15.8,
      9.0,
      { align: 'center' }
    );

    const statusLine = `${tr.reg.statusPrefix} ${mapStatus(tr, participant.registrationStatus)}`;
    doc.fillColor('#F7E1A0');
    drawFittedText(
      doc,
      statusLine,
      px(540),
      px(80.5),
      px(118),
      fonts.regular,
      8.0,
      5.8,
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
      { y: 179, val: participant.surname || '—' },
      { y: 200, val: participant.fullName || '—' },
      { y: 221, val: dobAgeText },
      { y: 242, val: genderText },
      { y: 263, val: participant.mobileNumber || '—' },
      { y: 284, val: participant.email || '—' },
      { y: 305, val: locationText || '—' },
    ];

    doc.fillColor('#2B160C');
    for (const row of slipRows) {
      drawFittedText(doc, row.val, px(239), px(row.y), px(234), fonts.regular, 8.8, 6.2);
    }

    // 4. Participant Photograph inside Gold Frame (x=515..639, y=174..290)
    if (photoBuffer) {
      try {
        doc.image(photoBuffer, px(517), px(176), {
          fit: [px(120), px(112)],
          align: 'center',
          valign: 'center',
        });
      } catch {
        doc
          .fillColor('#691726')
          .font(fonts.regular)
          .fontSize(7.5)
          .text(tr.reg.photoUnavailable, px(518), px(226), {
            width: px(118),
            align: 'center',
          });
      }
    } else {
      doc
        .fillColor('#691726')
        .font(fonts.regular)
        .fontSize(7.5)
        .text(tr.reg.photoUnavailable, px(518), px(226), {
          width: px(118),
          align: 'center',
        });
    }

    // 5. Instructions Bullet #3 Highlighted Inline Unique ID
    doc.save();
    doc
      .roundedRect(px(274.5), px(416), px(76), px(13.5), 3)
      .lineWidth(0.85)
      .fillAndStroke('#FFE066', '#B57B00');
    doc.restore();
    doc.fillColor('#520810');
    drawFittedText(
      doc,
      `(${participant.participantId})`,
      px(276),
      px(419),
      px(73),
      fonts.bold,
      7.7,
      5.5,
      { align: 'center' }
    );

    // 6. Day - 2 & Day - 1 Attendance Tickets (shifted +64px to accommodate clear partner logos row)
    const tickets = [
      {
        rowsStartY: 659,
        qrX: 551,
        qrY: 545,
        pillY: 651,
      },
      {
        rowsStartY: 883,
        qrX: 551,
        qrY: 769,
        pillY: 875,
      },
    ];

    for (const ticket of tickets) {
      const ticketRows = [
        { y: ticket.rowsStartY, val: fullDisplayName || participant.fullName || '—' },
        { y: ticket.rowsStartY + 20, val: participant.mobileNumber || '—' },
        { y: ticket.rowsStartY + 40, val: dobAgeText },
        { y: ticket.rowsStartY + 60, val: locationText || '—' },
      ];

      doc.fillColor('#2B160C');
      for (const r of ticketRows) {
        drawFittedText(doc, r.val, px(326), px(r.y), px(173), fonts.regular, 8.6, 6.0);
      }

      if (qrBuffer) {
        try {
          doc.image(qrBuffer, px(ticket.qrX), px(ticket.qrY), {
            fit: [px(90), px(90)],
            align: 'center',
            valign: 'center',
          });
        } catch {
          // Skip gracefully if QR buffer fails
        }
      }

      doc.fillColor('#520810');
      drawFittedText(
        doc,
        participant.participantId,
        px(542),
        px(ticket.pillY),
        px(110),
        fonts.bold,
        11.8,
        7.5,
        { align: 'center' }
      );
    }

    doc.end();
  });
}
