import fs from 'node:fs/promises';
import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import { env } from '../config/env.js';
import { loadPhotoBuffer } from './storageService.js';
import {
  interpolate,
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

function formatAttendedDates(dates = [], tr) {
  if (!Array.isArray(dates) || dates.length === 0) return tr.eventDates;
  const formatted = [...dates]
    .sort()
    .map((d) => {
      const dt = new Date(`${d}T00:00:00+05:30`);
      if (Number.isNaN(dt.getTime())) return d;
      try {
        return dt.toLocaleDateString(tr.locale, {
          day: '2-digit',
          month: 'long',
          year: 'numeric',
        });
      } catch {
        return dt.toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'long',
          year: 'numeric',
        });
      }
    });
  return formatted.join(' & ');
}

function containsNonLatin1(str = '') {
  // eslint-disable-next-line no-control-regex
  return /[^\u0000-\u00FF]/.test(str);
}

/**
 * Renders a participant-personalized certificate PDF onto the official
 * full-bleed Shankha Naadam template image (1024x682 -> 842x561 pt).
 */
function renderImageTemplateCertificate({
  templateBuffer,
  certificate,
  participant,
  tr,
  langCode,
  nameOverride = '',
}) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: [842, 561],
      margin: 0,
      info: {
        Title: `${tr.cert.docTitle} - ${certificate.certificateNumber}`,
        Author: 'Shankha Naadam 2027 Organizers',
        Subject: tr.cert.docSubject,
      },
    });

    const fonts = registerPdfFonts(doc);
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Full-bleed background template artwork
    doc.image(templateBuffer, 0, 0, { width: 842, height: 561 });

    // Center participant full name cleanly right above the horizontal name rule (y = 345.5 pt)
    const fullName = (
      String(nameOverride || '').trim() ||
      `${participant.surname || ''} ${participant.fullName || ''}`
    )
      .replace(/\s+/g, ' ')
      .trim();

    const nameBoxWidth = 430;
    const nameBoxX = (842 - nameBoxWidth) / 2;
    let nameFontSize = 23;
    if (fullName.length > 36) nameFontSize = 15;
    else if (fullName.length > 28) nameFontSize = 17.5;
    else if (fullName.length > 22) nameFontSize = 20;

    const useUnicodeNameFont = containsNonLatin1(fullName);
    const nameY = nameFontSize >= 22 ? 310.5 : nameFontSize >= 19 ? 313.5 : nameFontSize >= 17 ? 316 : 318.5;

    doc
      .fillColor('#711917')
      .font(useUnicodeNameFont ? fonts.bold : 'Times-Bold')
      .fontSize(nameFontSize)
      .text(fullName, nameBoxX, nameY, {
        width: nameBoxWidth,
        align: 'center',
        lineBreak: false,
      });

    // Open parchment band around the centered Om emblem (Om spans x=399..443 pt, rule at y=458.9 pt)
    const locationParts = [participant.district, participant.state]
      .map((s) => String(s || '').trim())
      .filter(Boolean);
    const districtStateText = locationParts.join(', ');
    const representingLine = districtStateText
      ? `Representing ${districtStateText}`
      : '';

    if (representingLine) {
      const useUnicodeRepFont = containsNonLatin1(representingLine);
      const repFontSize = representingLine.length > 52 ? 9.5 : 10.5;
      doc
        .fillColor('#3B150E')
        .font(useUnicodeRepFont ? fonts.regular : 'Times-Italic')
        .fontSize(repFontSize)
        .text(representingLine, 190, 337.5, {
          width: 462,
          align: 'center',
          lineBreak: false,
        });
    }

    const certNumber = String(certificate.certificateNumber || '').trim();
    const participantId = String(participant.participantId || '').trim();

    if (certNumber) {
      doc
        .fillColor('#5A2821')
        .font('Times-Bold')
        .fontSize(8.4)
        .text(`Certificate No: ${certNumber}`, 185, 447.5, {
          width: 205,
          align: 'right',
          lineBreak: false,
        });
    }

    if (participantId) {
      doc
        .fillColor('#5A2821')
        .font('Times-Bold')
        .fontSize(8.4)
        .text(`Participant ID: ${participantId}`, 452, 447.5, {
          width: 205,
          align: 'left',
          lineBreak: false,
        });
    }

    doc.end();
  });
}

/**
 * Generates a Devotional Participation Certificate PDF using the official
 * template image, falling back to vector layout only if the template image
 * asset is missing.
 */
export async function generateCertificatePdfBuffer(
  certificate,
  participant,
  eventInfo = null,
  lang = 'en',
  nameOverride = ''
) {
  const langCode = normalizePdfLang(lang);
  const tr = PDF_TRANSLATIONS[langCode] || PDF_TRANSLATIONS.en;

  const templateBuffer = await loadAssetSafe(env.certificateTemplatePath);
  if (templateBuffer) {
    return renderImageTemplateCertificate({
      templateBuffer,
      certificate,
      participant,
      tr,
      langCode,
      nameOverride,
    });
  }

  const frontendOrigin =
    (env.frontendUrl || 'http://localhost:5173').split(',')[0].trim() ||
    'http://localhost:5173';
  const verifyUrl = `${frontendOrigin}/verify-certificate/${certificate.verificationCode}`;

  const [logoBuffer, photoBuffer, qrBuffer] = await Promise.all([
    loadAssetSafe(env.templeLogoPath),
    loadPhotoBuffer(participant.photo),
    QRCode.toBuffer(verifyUrl, {
      type: 'png',
      width: 240,
      margin: 1,
      color: {
        dark: '#0B1633',
        light: '#FFFFFF',
      },
    }),
  ]);

  const eventTitle = tr.eventTitle;
  const eventSubtitle =
    langCode === 'en' && eventInfo?.eventName ? eventInfo.eventName : tr.eventSubtitle;
  const eventVenue =
    langCode === 'en' && eventInfo?.venue ? eventInfo.venue : tr.eventVenue;
  const attendedText = formatAttendedDates(certificate.attendedDates, tr);

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      layout: 'landscape',
      margin: 32,
      info: {
        Title: `${tr.cert.docTitle} - ${certificate.certificateNumber}`,
        Author: 'Shankha Naadam 2027 Organizers',
        Subject: tr.cert.docSubject,
      },
    });

    const fonts = registerPdfFonts(doc);

    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageW = doc.page.width;
    const pageH = doc.page.height;

    doc.rect(0, 0, pageW, pageH).fill('#FCF9F2');
    doc.lineWidth(5).strokeColor('#4A0E19').rect(18, 18, pageW - 36, pageH - 36).stroke();
    doc.lineWidth(1.8).strokeColor('#C99632').rect(26, 26, pageW - 52, pageH - 52).stroke();
    doc.lineWidth(0.8).strokeColor('#0B1633').rect(32, 32, pageW - 64, pageH - 64).stroke();

    const corners = [
      [26, 26],
      [pageW - 26, 26],
      [26, pageH - 26],
      [pageW - 26, pageH - 26],
    ];
    for (const [cx, cy] of corners) {
      doc.circle(cx, cy, 5).fill('#C99632');
    }

    doc.rect(38, 38, pageW - 76, 94).fill('#0B1633');
    doc.lineWidth(1.2).strokeColor('#C99632').rect(38, 38, pageW - 76, 94).stroke();

    if (logoBuffer) {
      try {
        doc.circle(90, 85, 34).fill('#FFFFFF');
        doc.image(logoBuffer, 58, 53, {
          fit: [64, 64],
          align: 'center',
          valign: 'center',
        });
      } catch {
        // Ignore logo error gracefully
      }
    }

    doc
      .fillColor('#F7E1A0')
      .font(fonts.bold)
      .fontSize(langCode === 'en' ? 21 : 17)
      .text(eventTitle, 140, 47, { width: 540, align: 'center' });

    doc
      .fillColor('#FCF9F2')
      .font(fonts.bold)
      .fontSize(11.5)
      .text(eventSubtitle, 140, 75, { width: 540, align: 'center' });

    doc
      .fillColor('#EECA6D')
      .font(fonts.regular)
      .fontSize(8.8)
      .text(`${tr.cert.heldAtPrefix} ${eventVenue}  •  ${tr.coordinatedLine}`, 140, 96, {
        width: 540,
        align: 'center',
      });

    doc.roundedRect(688, 52, 108, 66, 5).fill('#4A0E19');
    doc.lineWidth(1).strokeColor('#DFB14B').roundedRect(688, 52, 108, 66, 5).stroke();

    doc
      .fillColor('#F7E1A0')
      .font(fonts.bold)
      .fontSize(6.8)
      .text(tr.cert.certNoLabel, 692, 61, { width: 100, align: 'center' });
    doc
      .fillColor('#FFFFFF')
      .font(fonts.bold)
      .fontSize(10)
      .text(certificate.certificateNumber, 692, 77, { width: 100, align: 'center' });
    doc
      .fillColor('#EECA6D')
      .font(fonts.regular)
      .fontSize(7)
      .text(`${tr.cert.idPrefix} ${participant.participantId}`, 692, 97, {
        width: 100,
        align: 'center',
      });

    doc
      .fillColor('#4A0E19')
      .font(fonts.bold)
      .fontSize(langCode === 'en' ? 23 : 20)
      .text(tr.cert.ribbonTitle, 40, 148, { width: pageW - 80, align: 'center' });

    doc.lineWidth(1.5).strokeColor('#C99632').moveTo(270, 182).lineTo(pageW - 270, 182).stroke();

    const photoX = 56;
    const photoY = 205;
    const photoW = 110;
    const photoH = 136;

    doc.rect(photoX, photoY, photoW, photoH).fill('#FFFFFF');
    doc.lineWidth(1.8).strokeColor('#C99632').rect(photoX, photoY, photoW, photoH).stroke();

    if (photoBuffer) {
      try {
        doc.image(photoBuffer, photoX + 4, photoY + 4, {
          fit: [photoW - 8, photoH - 8],
          align: 'center',
          valign: 'center',
        });
      } catch {
        doc
          .fillColor('#691726')
          .font(fonts.regular)
          .fontSize(8)
          .text(tr.cert.photoUnavailable, photoX + 8, photoY + 60, {
            width: photoW - 16,
            align: 'center',
          });
      }
    }

    doc
      .fillColor('#4A0E19')
      .font(fonts.bold)
      .fontSize(7.5)
      .text(`${tr.cert.idPrefix} ${participant.participantId}`, photoX, photoY + photoH + 6, {
        width: photoW,
        align: 'center',
      });

    const bodyX = 186;
    const bodyW = 470;

    doc
      .fillColor('#16295A')
      .font(fonts.regular)
      .fontSize(11.5)
      .text(tr.cert.certifyIntro, bodyX, 204, { width: bodyW, align: 'center' });

    doc
      .fillColor('#4A0E19')
      .font(fonts.bold)
      .fontSize(21)
      .text(
        String(nameOverride || '').trim() || `${participant.surname} ${participant.fullName}`,
        bodyX,
        232,
        {
          width: bodyW,
          align: 'center',
        }
      );

    doc
      .fillColor('#7D5714')
      .font(fonts.bold)
      .fontSize(10.5)
      .text(
        interpolate(tr.cert.representing, {
          district: participant.district,
          state: participant.state,
        }),
        bodyX,
        265,
        { width: bodyW, align: 'center' }
      );

    const citationText = interpolate(tr.cert.citationBody, {
      event: eventSubtitle,
      venue: eventVenue,
      dates: attendedText,
    });

    doc
      .fillColor('#070E22')
      .font(fonts.regular)
      .fontSize(10.8)
      .text(citationText, bodyX, 292, { width: bodyW, align: 'center', lineGap: 3.5 });

    doc
      .fillColor('#4A0E19')
      .font(fonts.italic)
      .fontSize(10)
      .text(tr.cert.recognitionLine, bodyX, 366, { width: bodyW, align: 'center' });

    const qrX = 678;
    const qrY = 205;
    const qrSize = 108;

    doc.rect(qrX, qrY, qrSize, qrSize).fill('#FFFFFF');
    doc.lineWidth(1.5).strokeColor('#0B1633').rect(qrX, qrY, qrSize, qrSize).stroke();

    if (qrBuffer) {
      doc.image(qrBuffer, qrX + 4, qrY + 4, { fit: [qrSize - 8, qrSize - 8] });
    }

    doc
      .fillColor('#0B1633')
      .font(fonts.bold)
      .fontSize(7.2)
      .text(tr.cert.scanToVerify, qrX - 10, qrY + qrSize + 6, {
        width: qrSize + 20,
        align: 'center',
      });

    doc
      .fillColor('#7D5714')
      .font(fonts.regular)
      .fontSize(6.8)
      .text(`${tr.cert.codePrefix} ${certificate.verificationCode}`, qrX - 10, qrY + qrSize + 20, {
        width: qrSize + 20,
        align: 'center',
      });

    const sigY = 468;
    doc
      .lineWidth(0.9)
      .strokeColor('#4A0E19')
      .moveTo(85, sigY)
      .lineTo(290, sigY)
      .stroke()
      .moveTo(550, sigY)
      .lineTo(755, sigY)
      .stroke();

    doc
      .fillColor('#0B1633')
      .font(fonts.bold)
      .fontSize(8.6)
      .text(tr.cert.signatory1, 75, sigY + 6, { width: 225, align: 'center' })
      .text(tr.cert.signatory2, 520, sigY + 6, { width: 265, align: 'center' });

    let issuedStr;
    try {
      issuedStr = new Date(certificate.issuedAt || Date.now()).toLocaleDateString(tr.locale, {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      issuedStr = new Date(certificate.issuedAt || Date.now()).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    }

    doc
      .fillColor('#7D5714')
      .font(fonts.regular)
      .fontSize(8)
      .text(
        interpolate(tr.cert.footerVerify, {
          date: issuedStr,
          code: certificate.verificationCode,
        }),
        40,
        pageH - 58,
        { width: pageW - 80, align: 'center' }
      );

    doc.end();
  });
}
