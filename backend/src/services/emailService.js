import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import EmailLog from '../models/EmailLog.js';
import EmailTemplate from '../models/EmailTemplate.js';
import Certificate from '../models/Certificate.js';

let cachedTransporter = null;

function getTransporter() {
  if (cachedTransporter) return cachedTransporter;

  const host = process.env.SMTP_HOST || '';
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER || '';
  const pass = process.env.SMTP_PASS || '';

  if (host && user && pass) {
    cachedTransporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });
    return cachedTransporter;
  }

  // Fallback JSON/stream transport when SMTP is not configured in dev/test
  cachedTransporter = nodemailer.createTransport({
    jsonTransport: true,
  });
  return cachedTransporter;
}

export function isSmtpConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

export function interpolateEmailString(templateStr = '', vars = {}) {
  return String(templateStr).replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_m, key) => {
    return vars[key] !== undefined && vars[key] !== null ? String(vars[key]) : '';
  });
}

export async function ensureDefaultEmailTemplates() {
  const defaults = [
    {
      name: 'Registration Confirmation',
      slug: 'registration-confirmation',
      category: 'Registration',
      subject: 'Shankhanaadham 2027 — Registration Confirmed ({{participantId}})',
      htmlBody:
        '<p>Namaste <strong>{{fullName}}</strong>,</p><p>Your registration for <strong>{{eventName}}</strong> at Srisailam is confirmed.</p><p><strong>Participant ID:</strong> {{participantId}}<br/><strong>State / District:</strong> {{state}} / {{district}}</p><p>Please keep your Participant ID ready for check-in on 05–06 January 2027.</p>',
      isSystem: true,
    },
    {
      name: 'Event & Reporting Reminder',
      slug: 'event-reminder',
      category: 'Reminder',
      subject: 'Reminder: Shankhanaadham 2027 Reporting Details ({{participantId}})',
      htmlBody:
        '<p>Namaste <strong>{{fullName}}</strong>,</p><p>We look forward to welcoming you to <strong>{{eventName}}</strong> at Srisailam.</p><p><strong>Participant ID:</strong> {{participantId}}<br/><strong>Accommodation Status:</strong> {{accommodationNeed}}</p><p>Please carry your valid photo ID and arrive 45 minutes prior to the morning session.</p>',
      isSystem: true,
    },
    {
      name: 'Participation Certificate Issued',
      slug: 'certificate-issued',
      category: 'Certificate',
      subject: 'Your Shankhanaadham 2027 Participation Certificate ({{certificateNumber}})',
      htmlBody:
        '<p>Namaste <strong>{{fullName}}</strong>,</p><p>Thank you for your sacred participation in <strong>{{eventName}}</strong>.</p><p><strong>Certificate Number:</strong> {{certificateNumber}}<br/><strong>Participant ID:</strong> {{participantId}}</p><p>You may download and verify your official digital certificate on the portal using your Participant ID or Certificate Number.</p>',
      isSystem: true,
    },
  ];

  for (const tpl of defaults) {
    await EmailTemplate.findOneAndUpdate(
      { slug: tpl.slug },
      { $setOnInsert: tpl },
      { upsert: true }
    );
  }
}

export async function dispatchEmailLog(logDoc, attachments = []) {
  const transporter = getTransporter();
  const fromAddress =
    process.env.SMTP_FROM ||
    process.env.SEED_ADMIN_EMAIL ||
    'no-reply@shankhanaadam2027.org';

  try {
    if (!logDoc.recipientEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(logDoc.recipientEmail)) {
      throw new Error('Invalid or missing recipient email address.');
    }

    const info = await transporter.sendMail({
      from: `"Shankhanaadham 2027" <${fromAddress}>`,
      to: logDoc.recipientEmail,
      subject: logDoc.subject,
      html: logDoc.htmlBody,
      attachments,
    });

    logDoc.status = 'Sent';
    logDoc.sentAt = new Date();
    logDoc.messageId = info.messageId || `local-${crypto.randomUUID()}`;
    logDoc.errorMessage = '';
    await logDoc.save();

    if (logDoc.category === 'Certificate' && logDoc.participant) {
      await Certificate.updateMany(
        { participant: logDoc.participant },
        { $set: { emailDeliveryStatus: 'Sent', lastEmailedAt: logDoc.sentAt } }
      ).catch(() => {});
    }
    return logDoc;
  } catch (err) {
    logDoc.status = 'Failed';
    logDoc.errorMessage = err.message || 'Email delivery failed';
    await logDoc.save();

    if (logDoc.category === 'Certificate' && logDoc.participant) {
      await Certificate.updateMany(
        { participant: logDoc.participant },
        { $set: { emailDeliveryStatus: 'Failed' } }
      ).catch(() => {});
    }
    return logDoc;
  }
}

export async function sendBulkOrScheduledEmails({
  recipients = [],
  subject,
  htmlBody,
  category = 'General',
  templateId = null,
  scheduledFor = null,
  eventName = 'Shankhanaadham – National Conch Blowing Festival 2027',
  sentBy = null,
  sentByName = 'Admin',
  attachmentsBuilder = null,
}) {
  const batchId = `EMAIL-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const isScheduled = Boolean(scheduledFor && new Date(scheduledFor).getTime() > Date.now() + 5000);

  const logs = [];
  for (const r of recipients) {
    const vars = {
      participantId: r.participantId || '',
      fullName: [r.surname, r.fullName].filter(Boolean).join(' ').trim() || r.recipientName || 'Participant',
      surname: r.surname || '',
      email: r.email || r.recipientEmail || '',
      mobileNumber: r.mobileNumber || '',
      state: r.state || '',
      district: r.district || '',
      accommodationNeed: r.accommodationNeed || 'Not Required',
      certificateNumber: r.certificateNumber || '',
      eventName,
    };

    const renderedSubject = interpolateEmailString(subject, vars);
    const renderedHtml = interpolateEmailString(htmlBody, vars);

    const log = await EmailLog.create({
      batchId,
      subject: renderedSubject,
      htmlBody: renderedHtml,
      recipientEmail: String(r.email || r.recipientEmail || '').trim().toLowerCase(),
      recipientName: vars.fullName,
      participant: r._id || r.participant || undefined,
      participantId: r.participantId || '',
      template: templateId || undefined,
      category,
      status: isScheduled ? 'Scheduled' : 'Queued',
      scheduledFor: isScheduled ? new Date(scheduledFor) : undefined,
      sentBy,
      sentByName,
    });

    if (!isScheduled) {
      const attachments = attachmentsBuilder ? await attachmentsBuilder(r) : [];
      await dispatchEmailLog(log, attachments);
    }
    logs.push(log);
  }

  return { batchId, isScheduled, count: logs.length, logs };
}

export async function processDueScheduledEmails() {
  const dueLogs = await EmailLog.find({
    status: 'Scheduled',
    scheduledFor: { $lte: new Date() },
  }).limit(50);

  for (const log of dueLogs) {
    await dispatchEmailLog(log);
  }
  return dueLogs.length;
}
