import Attendance from '../models/Attendance.js';
import Event from '../models/Event.js';

export const DEFAULT_EVENT_DATES = ['2027-01-05', '2027-01-06'];
export const DEFAULT_CERTIFICATE_RELEASE_ISO = '2027-01-06T12:00:00+05:30';

// Injectable clock provider for deterministic automated testing
let nowProvider = () => Date.now();

export function setCertificateClockForTests(customNowFn = null) {
  nowProvider = typeof customNowFn === 'function' ? customNowFn : () => Date.now();
}

export function resetCertificateClockForTests() {
  nowProvider = () => Date.now();
}

export function getCertificateNowMs() {
  return nowProvider();
}

export function getCertificateUnlockDate(eventDoc = null) {
  if (eventDoc?.certificateReleaseAt) {
    const parsed = new Date(eventDoc.certificateReleaseAt);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return new Date(DEFAULT_CERTIFICATE_RELEASE_ISO);
}

/**
 * Formats a timestamp in explicit Asia/Kolkata (IST) timezone.
 */
export function formatIstDateTime(dateInput) {
  const d = new Date(dateInput);
  return d.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function getCertificateUnlockStatus(eventDoc = null, overrideNowMs = null) {
  const unlockDate = getCertificateUnlockDate(eventDoc);
  const unlockMs = unlockDate.getTime();
  const currentMs = typeof overrideNowMs === 'number' ? overrideNowMs : getCertificateNowMs();
  return {
    unlocked: currentMs >= unlockMs,
    unlockMs,
    nowMs: currentMs,
    unlockAtIso: unlockDate.toISOString(),
    unlockAtIstLabel: `${formatIstDateTime(unlockDate)} IST`,
  };
}

export function getRequiredAttendanceDates(eventDoc = null) {
  const raw = Array.isArray(eventDoc?.eventDatesList) ? eventDoc.eventDatesList : [];
  const clean = [...new Set(raw.map((d) => String(d || '').trim()).filter(Boolean))].sort();
  return clean.length > 0 ? clean : [...DEFAULT_EVENT_DATES];
}

/**
 * Evaluates certificate eligibility strictly requiring:
 * 1) Confirmed registration
 * 2) Not manually disqualified (certificateEligible !== false)
 * 3) Present status on ALL required event days (Day 1 AND Day 2)
 */
export function evaluateAttendanceDatesEligibility(
  participant,
  presentDates = [],
  eventDoc = null
) {
  const requiredDates = getRequiredAttendanceDates(eventDoc);
  const attendedSet = new Set(
    (presentDates || []).map((d) => String(d || '').trim()).filter(Boolean)
  );
  const attendedDates = requiredDates.filter((d) => attendedSet.has(d));
  const missingDates = requiredDates.filter((d) => !attendedSet.has(d));

  if (!participant) {
    return {
      eligible: false,
      reasonCode: 'PARTICIPANT_NOT_FOUND',
      reasonMessage: 'Participant record not found.',
      requiredDates,
      attendedDates,
      missingDates,
    };
  }

  if (participant.registrationStatus !== 'Confirmed') {
    return {
      eligible: false,
      reasonCode: 'PARTICIPANT_NOT_CONFIRMED',
      reasonMessage: `Participant registration status is "${participant.registrationStatus}". Only Confirmed participants are eligible.`,
      requiredDates,
      attendedDates,
      missingDates,
    };
  }

  if (participant.certificateEligible === false) {
    return {
      eligible: false,
      reasonCode: 'CERTIFICATE_DISQUALIFIED',
      reasonMessage: 'Certificate eligibility has been disabled by event organizers.',
      requiredDates,
      attendedDates,
      missingDates,
    };
  }

  if (missingDates.length > 0) {
    return {
      eligible: false,
      reasonCode:
        attendedDates.length === 0
          ? 'NOT_ELIGIBLE_NO_ATTENDANCE'
          : 'NOT_ELIGIBLE_INCOMPLETE_ATTENDANCE',
      reasonMessage:
        attendedDates.length === 0
          ? `Participant ${participant.participantId} has no verified attendance and must attend all event days (${requiredDates.join(
              ' & '
            )}) to qualify for a certificate.`
          : `Participant ${participant.participantId} attended only ${attendedDates.join(
              ', '
            )} and is missing attendance for ${missingDates.join(
              ', '
            )}. Attendance on both event days is mandatory.`,
      requiredDates,
      attendedDates,
      missingDates,
    };
  }

  return {
    eligible: true,
    reasonCode: 'ELIGIBLE',
    reasonMessage: 'Participant attended all required event days.',
    requiredDates,
    attendedDates,
    missingDates: [],
  };
}

export async function evaluateParticipantEligibilityFromDb(
  participant,
  eventDoc = null
) {
  if (!participant) {
    return evaluateAttendanceDatesEligibility(null, [], eventDoc);
  }
  const event = eventDoc || (await Event.findById(participant.eventId).lean());
  const presentRecords = await Attendance.find({
    participant: participant._id,
    event: participant.eventId,
    status: 'Present',
  })
    .select('attendanceDate')
    .sort({ attendanceDate: 1 })
    .lean();

  const presentDates = presentRecords.map((r) => r.attendanceDate);
  return {
    ...evaluateAttendanceDatesEligibility(participant, presentDates, event),
    event,
  };
}
