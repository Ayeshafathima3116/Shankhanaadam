import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import mongoose from 'mongoose';
import ExcelJS from 'exceljs';
import { env } from '../src/config/env.js';
import { createApp } from '../src/app.js';
import Admin from '../src/models/Admin.js';
import Event from '../src/models/Event.js';
import Participant from '../src/models/Participant.js';
import Attendance from '../src/models/Attendance.js';
import AuditLog from '../src/models/AuditLog.js';
import GalleryItem from '../src/models/GalleryItem.js';
import { formatParticipantIdFromSequence } from '../src/services/idGeneratorService.js';
import { ensureParticipantQrPayload } from '../src/services/qrTokenService.js';
import {
  resetCertificateClockForTests,
  setCertificateClockForTests,
} from '../src/services/certificateEligibilityService.js';

// Minimal valid 1x1 PNG buffer for realistic multipart photo upload testing
const VALID_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

async function runTests() {
  const testDbUri = env.mongodbUri.replace(
    /\/([^/?]+)(\?|$)/,
    '/shankha_naadam_2027_test$2'
  );
  await mongoose.connect(testDbUri);
  await mongoose.connection.dropDatabase();

  // Bootstrap Event & Super Admin in test DB
  await Event.create({
    eventName: 'Shankha Naadam – National Conch Festival 2027',
    eventCode: 'SN27',
    year: 2027,
    startDate: new Date('2027-01-05T06:00:00+05:30'),
    endDate: new Date('2027-01-06T20:00:00+05:30'),
    venue: 'Srisailam, Andhra Pradesh, India',
    status: 'open',
    isCurrent: true,
    eventDatesList: ['2027-01-05', '2027-01-06'],
  });

  const adminPassword = 'TestSuperAdmin!2027';
  const passwordHash = await Admin.hashPassword(adminPassword);
  await Admin.create({
    name: 'Test Super Admin',
    email: 'testadmin@shankhanaadam2027.org',
    passwordHash,
    role: 'Super Admin',
    isActive: true,
  });

  const app = createApp();
  const server = app.listen(0);
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}/api`;

  const createdFiles = [];

  try {
    // 1. Health & Current Event
    const healthRes = await fetch(`${baseUrl}/health`);
    assert.equal(healthRes.status, 200);
    const healthJson = await healthRes.json();
    assert.equal(healthJson.dbConnected, true);

    const evRes = await fetch(`${baseUrl}/events/current`);
    assert.equal(evRes.status, 200);
    const evJson = await evRes.json();
    assert.equal(evJson.data.eventCode, 'SN27');

    // Helper to build registration FormData
    const makeRegForm = (overrides = {}, photoBuffer = Buffer.from(VALID_PNG_BASE64, 'base64'), photoName = 'photo.png', photoMime = 'image/png') => {
      const fd = new FormData();
      const fields = {
        surname: 'Sharma',
        fullName: 'Raghavendra Rao',
        dob: '1992-05-14',
        age: '34',
        gender: 'Male',
        aadhaar: '123456789012',
        mobile: '9876543210',
        email: 'raghav@example.com',
        physicallyFit: 'Yes',
        ownRisk: 'Yes',
        state: 'Andhra Pradesh',
        district: 'Nandyal',
        city: 'Srisailam',
        address: '12 Temple Road, Srisailam, Andhra Pradesh 518101',
        experienceLevel: 'Experienced Traditional Practitioner',
        yearsOfExperience: '8',
        emergencyContactName: 'Lakshmi Sharma',
        emergencyContactPhone: '9876500001',
        accommodationNeed: 'Not Required',
        consent: 'true',
        ...overrides,
      };
      for (const [k, v] of Object.entries(fields)) {
        fd.append(k, String(v));
      }
      if (photoBuffer) {
        fd.append('photo', new Blob([photoBuffer], { type: photoMime }), photoName);
      }
      return fd;
    };

    // Verify unique participant ID series formatting boundaries (A0001..A1000 -> B0001..Z1000)
    assert.equal(formatParticipantIdFromSequence('SN27', 1), 'SN27-A0001');
    assert.equal(formatParticipantIdFromSequence('SN27', 999), 'SN27-A0999');
    assert.equal(formatParticipantIdFromSequence('SN27', 1000), 'SN27-A1000');
    assert.equal(formatParticipantIdFromSequence('SN27', 1001), 'SN27-B0001');
    assert.equal(formatParticipantIdFromSequence('SN27', 2000), 'SN27-B1000');
    assert.equal(formatParticipantIdFromSequence('SN27', 25001), 'SN27-Z0001');
    assert.equal(formatParticipantIdFromSequence('SN27', 26000), 'SN27-Z1000');
    assert.throws(
      () => formatParticipantIdFromSequence('SN27', 26001),
      (err) => err && err.code === 'ID_SERIES_EXHAUSTED'
    );

    // 2. Register Participant 1 -> SN27-A0001
    const reg1Res = await fetch(`${baseUrl}/participants/register`, {
      method: 'POST',
      body: makeRegForm(),
    });
    assert.equal(reg1Res.status, 201);
    const reg1 = await reg1Res.json();
    assert.equal(reg1.data.participantId, 'SN27-A0001');

    // Verify Registration Confirmation PDF generation across all 5 supported languages
    for (const langCode of ['en', 'te', 'hi', 'kn', 'ta']) {
      const regPdfRes = await fetch(
        `${baseUrl.replace(/\/api$/, '')}${reg1.data.pdfDownloadUrl.replace(/([?&]lang=)[^&]*/i, `$1${langCode}`)}`
      );
      assert.equal(regPdfRes.status, 200);
      assert.equal(regPdfRes.headers.get('content-type'), 'application/pdf');
      const regPdfBuf = Buffer.from(await regPdfRes.arrayBuffer());
      assert.equal(regPdfBuf.subarray(0, 5).toString('ascii'), '%PDF-');
      assert.ok(regPdfBuf.length > 2000);
    }

    // 3. Register Participant 2 sharing same mobile number (different person) -> SN27-A0002
    const reg2Res = await fetch(`${baseUrl}/participants/register`, {
      method: 'POST',
      body: makeRegForm({
        surname: 'Sharma',
        fullName: 'Ananya Devi',
        dob: '1995-08-20',
        age: '31',
        gender: 'Female',
        aadhaar: '223456789012',
        mobile: '9876543210', // Shared family mobile allowed for different person
        email: 'ananya@example.com',
        state: 'Telangana',
        district: 'Hyderabad',
        city: 'Hyderabad',
        physicallyFit: 'Yes',
        yearsOfExperience: '4',
      }),
    });
    assert.equal(reg2Res.status, 201);
    const reg2 = await reg2Res.json();
    assert.equal(reg2.data.participantId, 'SN27-A0002');

    // 4. Missing fields rejected (400)
    const badRes = await fetch(`${baseUrl}/participants/register`, {
      method: 'POST',
      body: makeRegForm({ fullName: '' }),
    });
    assert.equal(badRes.status, 400);

    // 5. Spoofed invalid photograph signature rejected (400)
    const spoofRes = await fetch(`${baseUrl}/participants/register`, {
      method: 'POST',
      body: makeRegForm(
        { aadhaar: '323456789012' },
        Buffer.from('NOT_A_REAL_PNG_FILE_CONTENT_12345'),
        'fake.png',
        'image/png'
      ),
    });
    assert.equal(spoofRes.status, 400);

    // 6. Duplicate Aadhaar rejected (409)
    const dupRes = await fetch(`${baseUrl}/participants/register`, {
      method: 'POST',
      body: makeRegForm({
        fullName: 'Different Name',
        dob: '1990-01-01',
        age: '37',
        aadhaar: '123456789012', // duplicate Aadhaar
      }),
    });
    assert.equal(dupRes.status, 409);

    // 7. Simultaneous concurrent registrations produce distinct sequential IDs
    const concurrentReqs = [1, 2, 3].map((i) =>
      fetch(`${baseUrl}/participants/register`, {
        method: 'POST',
        body: makeRegForm({
          fullName: `Concurrent Artist ${i}`,
          dob: `199${i}-02-10`,
          age: `${36 - i}`,
          aadhaar: `55555555555${i}`,
          mobile: `900000000${i}`,
          email: `artist${i}@example.com`,
          yearsOfExperience: String(i + 1),
        }),
      }).then((r) => r.json())
    );
    const concurrentResults = await Promise.all(concurrentReqs);
    const concurrentIds = concurrentResults.map((r) => r.data.participantId).sort();
    assert.deepEqual(concurrentIds, ['SN27-A0003', 'SN27-A0004', 'SN27-A0005']);

    // 8. PDF Download with valid token succeeds & unauthorized fails
    const unauthPdf = await fetch(
      `${baseUrl}/participants/SN27-A0001/registration-pdf`
    );
    assert.equal(unauthPdf.status, 401);

    const pdfUrl = `${baseUrl.replace(/\/api$/, '')}${reg1.data.pdfDownloadUrl}`;
    const authPdf = await fetch(pdfUrl);
    assert.equal(authPdf.status, 200);
    assert.equal(authPdf.headers.get('content-type'), 'application/pdf');
    const pdfBuf = Buffer.from(await authPdf.arrayBuffer());
    assert.equal(pdfBuf.subarray(0, 5).toString('ascii'), '%PDF-');
    assert.ok(pdfBuf.length > 1500);

    // 9. Admin Auth: invalid login -> 401, unauthorized -> 401, valid -> 200
    const unauthAdmin = await fetch(`${baseUrl}/admin/participants`);
    assert.equal(unauthAdmin.status, 401);

    const badLogin = await fetch(`${baseUrl}/admin/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'testadmin@shankhanaadam2027.org',
        password: 'WrongPassword',
      }),
    });
    assert.equal(badLogin.status, 401);

    const loginRes = await fetch(`${baseUrl}/admin/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'testadmin@shankhanaadam2027.org',
        password: adminPassword,
      }),
    });
    assert.equal(loginRes.status, 200);
    const loginJson = await loginRes.json();
    const token = loginJson.data.token;
    assert.ok(token);

    // 10. Combined 8-filter queries + CSV export
    const filteredRes = await fetch(
      `${baseUrl}/admin/participants?gender=Male&minAge=30&maxAge=40&physicallyFit=Yes&ownRisk=Yes&state=Andhra%20Pradesh&district=Nandyal&minExperience=5&maxExperience=10`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    assert.equal(filteredRes.status, 200);
    const filteredJson = await filteredRes.json();
    assert.equal(filteredJson.data.items.length, 1); // reg1 (8 yrs exp matches 5–10)

    const filteredAllRangeRes = await fetch(
      `${baseUrl}/admin/participants?gender=Male&minAge=30&maxAge=40&physicallyFit=Yes&ownRisk=Yes&state=Andhra%20Pradesh&district=Nandyal&minExperience=2&maxExperience=10`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    const filteredAllRangeJson = await filteredAllRangeRes.json();
    assert.equal(filteredAllRangeJson.data.items.length, 4); // reg1 + 3 concurrent AP Nandyal Males

    const exactIdRes = await fetch(
      `${baseUrl}/admin/participants?participantId=SN27-A0002`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    const exactIdJson = await exactIdRes.json();
    assert.equal(exactIdJson.data.items.length, 1);
    assert.equal(exactIdJson.data.items[0].fullName, 'Ananya Devi');

    for (const shortQuery of ['2', 'A2', 'A0002']) {
      const shortIdRes = await fetch(
        `${baseUrl}/admin/participants?participantId=${shortQuery}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const shortIdJson = await shortIdRes.json();
      assert.equal(shortIdJson.data.items.length, 1);
      assert.equal(shortIdJson.data.items[0].participantId, 'SN27-A0002');
      assert.equal(shortIdJson.data.items[0].fullName, 'Ananya Devi');
    }

    for (const prefixQuery of ['SN27-1', 'SN27-A1', 'A0001']) {
      const prefixShortRes = await fetch(
        `${baseUrl}/admin/participants?participantId=${prefixQuery}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const prefixShortJson = await prefixShortRes.json();
      assert.equal(prefixShortJson.data.items.length, 1);
      assert.equal(prefixShortJson.data.items[0].participantId, 'SN27-A0001');
      assert.equal(prefixShortJson.data.items[0].fullName, 'Raghavendra Rao');
    }

    // Native Excel (.xlsx) export with embedded participant photos
    const xlsxRes = await fetch(
      `${baseUrl}/admin/participants/export?gender=Female`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    assert.equal(xlsxRes.status, 200);
    assert.equal(
      xlsxRes.headers.get('content-type'),
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    const xlsxBuf = Buffer.from(await xlsxRes.arrayBuffer());
    assert.equal(xlsxBuf.subarray(0, 2).toString('ascii'), 'PK');
    assert.ok(xlsxBuf.includes('xl/media/image'));

    // Optional CSV export still supported
    const csvRes = await fetch(
      `${baseUrl}/admin/participants/export?gender=Female&format=csv`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    assert.equal(csvRes.status, 200);
    const csvText = await csvRes.text();
    assert.ok(csvText.includes('SN27-A0002'));
    assert.ok(!csvText.includes('SN27-A0001'));

    // 11. Attendance (Day 1, duplicate prevention, Day 2)
    const att1 = await fetch(`${baseUrl}/admin/attendance`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        participantId: 'SN27-A0001',
        attendanceDate: '2027-01-05',
        status: 'Present',
      }),
    });
    assert.equal(att1.status, 201);

    const attDup = await fetch(`${baseUrl}/admin/attendance`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        participantId: 'SN27-A0001',
        attendanceDate: '2027-01-05',
        status: 'Present',
      }),
    });
    assert.equal(attDup.status, 409);

    const attDay2 = await fetch(`${baseUrl}/admin/attendance`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        participantId: 'SN27-A0001',
        attendanceDate: '2027-01-06',
        status: 'Present',
      }),
    });
    assert.equal(attDay2.status, 201);

    // 12. Queries submit + admin reply
    const qRes = await fetch(`${baseUrl}/queries`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        participantId: 'SN27-A0001',
        name: 'Raghavendra Rao',
        email: 'raghav@example.com',
        subject: 'Reporting time question',
        description: 'What time should Day 1 participants report at Srisailam?',
      }),
    });
    assert.equal(qRes.status, 201);
    const qJson = await qRes.json();
    assert.equal(qJson.data.referenceNumber, 'QRY27-00001');

    // 13. Announcements draft vs published
    const annDraft = await fetch(`${baseUrl}/admin/announcements`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        title: 'Internal Draft',
        message: 'Should remain hidden from public',
        isPublished: false,
      }),
    });
    assert.equal(annDraft.status, 201);

    const pubAnn = await fetch(`${baseUrl}/announcements`);
    const pubAnnJson = await pubAnn.json();
    assert.equal(pubAnnJson.data.length, 0);

    // 14. Dashboard analytics check
    const dashRes = await fetch(`${baseUrl}/admin/dashboard`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(dashRes.status, 200);
    const dashJson = await dashRes.json();
    assert.equal(dashJson.data.summary.totalRegistrations, 5);
    assert.equal(dashJson.data.summary.maleCount, 4);
    assert.equal(dashJson.data.summary.femaleCount, 1);
    assert.equal(dashJson.data.summary.totalUniqueAttendance, 1);
    assert.equal(dashJson.data.summary.totalAttendanceMarks, 2);
    assert.equal(dashJson.data.summary.openQueriesCount, 1);

    // 15. Staff Role Management, RBAC Enforcement, Password Rotation & Audit Logs
    const createStaffRes = await fetch(`${baseUrl}/admin/users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        name: 'Day Coordinator',
        email: 'coord@shankhanaadam2027.org',
        password: 'CoordPassword!2027',
        role: 'Attendance Coordinator',
      }),
    });
    assert.equal(createStaffRes.status, 201);
    const createdStaff = await createStaffRes.json();
    assert.equal(createdStaff.data.role, 'Attendance Coordinator');

    // Coordinator logs in
    const coordLoginRes = await fetch(`${baseUrl}/admin/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'coord@shankhanaadam2027.org',
        password: 'CoordPassword!2027',
      }),
    });
    assert.equal(coordLoginRes.status, 200);
    const coordToken = (await coordLoginRes.json()).data.token;

    // RBAC check: Coordinator blocked from Super Admin /users and /audit-logs (403)
    const forbiddenUsersRes = await fetch(`${baseUrl}/admin/users`, {
      headers: { Authorization: `Bearer ${coordToken}` },
    });
    assert.equal(forbiddenUsersRes.status, 403);

    const forbiddenAuditRes = await fetch(`${baseUrl}/admin/audit-logs`, {
      headers: { Authorization: `Bearer ${coordToken}` },
    });
    assert.equal(forbiddenAuditRes.status, 403);

    // Super Admin can filter Audit Logs
    const auditLogsRes = await fetch(
      `${baseUrl}/admin/audit-logs?action=ADMIN_USER_CREATED`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    assert.equal(auditLogsRes.status, 200);
    const auditJson = await auditLogsRes.json();
    assert.equal(auditJson.data.items.length, 1);
    assert.equal(auditJson.data.items[0].resourceId, 'coord@shankhanaadam2027.org');

    // Coordinator rotates own password & logs in with new password
    const pwRes = await fetch(`${baseUrl}/admin/auth/password`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${coordToken}`,
      },
      body: JSON.stringify({
        currentPassword: 'CoordPassword!2027',
        newPassword: 'UpdatedCoordPass!2027',
      }),
    });
    assert.equal(pwRes.status, 200);

    const coordRelogin = await fetch(`${baseUrl}/admin/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'coord@shankhanaadam2027.org',
        password: 'UpdatedCoordPass!2027',
      }),
    });
    assert.equal(coordRelogin.status, 200);

    // 16. Phase 4: Participation Certificates & QR Verification
    // Unattended participant SN27-A0002 is NOT eligible
    const ineligibleCert = await fetch(`${baseUrl}/admin/certificates/issue`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ participantId: 'SN27-A0002' }),
    });
    assert.equal(ineligibleCert.status, 400);

    // Certificate roster lists Present participant SN27-A0001 as Pending before issuance
    const preCertListRes = await fetch(`${baseUrl}/admin/certificates`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(preCertListRes.status, 200);
    const preCertList = (await preCertListRes.json()).data;
    assert.equal(preCertList.summary.pendingIssuanceCount, 1);
    assert.equal(preCertList.presentParticipants.length, 1);
    assert.equal(preCertList.presentParticipants[0].participantId, 'SN27-A0001');
    assert.equal(preCertList.presentParticipants[0].status, 'Pending');
    assert.deepEqual(preCertList.presentParticipants[0].attendedDates, [
      '2027-01-05',
      '2027-01-06',
    ]);

    // Attended participant SN27-A0001 IS eligible -> SN27-CERT-00001
    const issuedCertRes = await fetch(`${baseUrl}/admin/certificates/issue`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ participantId: 'SN27-A0001' }),
    });
    assert.equal(issuedCertRes.status, 201);
    const issuedCert = (await issuedCertRes.json()).data;
    assert.equal(issuedCert.certificateNumber, 'SN27-CERT-00001');
    assert.deepEqual(issuedCert.attendedDates, ['2027-01-05', '2027-01-06']);

    const postCertListRes = await fetch(`${baseUrl}/admin/certificates`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(postCertListRes.status, 200);
    const postCertList = (await postCertListRes.json()).data;
    assert.equal(postCertList.summary.pendingIssuanceCount, 0);
    assert.equal(postCertList.presentParticipants[0].status, 'Issued');
    assert.equal(
      postCertList.presentParticipants[0].certificateNumber,
      'SN27-CERT-00001'
    );

    // Public QR verification returns safe fields only (no mobile/email/aadhaar)
    const verifyRes = await fetch(
      `${baseUrl}/certificates/verify/${issuedCert.verificationCode}`
    );
    assert.equal(verifyRes.status, 200);
    const verifyJson = (await verifyRes.json()).data;
    assert.equal(verifyJson.valid, true);
    assert.equal(verifyJson.participantId, 'SN27-A0001');
    assert.equal(verifyJson.mobileNumber, undefined);
    assert.equal(verifyJson.email, undefined);

    // Before 6 Jan 2027 12:00 PM IST -> lookup & direct PDF download MUST be locked (403)
    const preUnlockLookup = await fetch(`${baseUrl}/certificates/lookup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        participantId: 'SN27-A0001',
        mobileNumber: '9876543210',
        dateOfBirth: '1992-05-14',
      }),
    });
    assert.equal(preUnlockLookup.status, 403);
    const preUnlockJson = await preUnlockLookup.json();
    assert.equal(preUnlockJson.code, 'CERTIFICATE_NOT_YET_AVAILABLE');

    const preUnlockPdf = await fetch(
      `${baseUrl}/certificates/${issuedCert.certificateNumber}/pdf?token=${encodeURIComponent(
        issuedCert.pdfDownloadToken
      )}`
    );
    assert.equal(preUnlockPdf.status, 403);

    // Advance injectable clock to 6 January 2027, 12:00 PM IST
    setCertificateClockForTests(() =>
      new Date('2027-01-06T12:00:00+05:30').getTime()
    );

    // Self-service lookup rejects wrong DOB & accepts valid credentials after unlock
    const wrongLookup = await fetch(`${baseUrl}/certificates/lookup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        participantId: 'SN27-A0001',
        mobileNumber: '9876543210',
        dateOfBirth: '1999-01-01',
      }),
    });
    assert.equal(wrongLookup.status, 403);

    const validLookup = await fetch(`${baseUrl}/certificates/lookup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        participantId: 'SN27-A0001',
        mobileNumber: '9876543210',
        dateOfBirth: '1992-05-14',
      }),
    });
    assert.equal(validLookup.status, 200);
    const lookupData = (await validLookup.json()).data;
    assert.ok(lookupData.pdfDownloadUrl);

    // Unauthorized certificate PDF fails; valid token streams PDF
    const unauthCertPdf = await fetch(
      `${baseUrl}/certificates/${issuedCert.certificateNumber}/pdf`
    );
    assert.equal(unauthCertPdf.status, 401);

    const certPdfRes = await fetch(
      `${baseUrl.replace(/\/api$/, '')}${lookupData.pdfDownloadUrl}`
    );
    assert.equal(certPdfRes.status, 200);
    assert.equal(certPdfRes.headers.get('content-type'), 'application/pdf');
    const certPdfBuf = Buffer.from(await certPdfRes.arrayBuffer());
    assert.equal(certPdfBuf.subarray(0, 5).toString('ascii'), '%PDF-');
    assert.ok(certPdfBuf.length > 2000);

    // Verify Participation Certificate PDF generation across all 5 supported languages
    for (const langCode of ['en', 'te', 'hi', 'kn', 'ta']) {
      const langCertRes = await fetch(
        `${baseUrl.replace(/\/api$/, '')}${lookupData.pdfDownloadUrl}&lang=${langCode}`
      );
      assert.equal(langCertRes.status, 200);
      assert.equal(langCertRes.headers.get('content-type'), 'application/pdf');
      const langCertBuf = Buffer.from(await langCertRes.arrayBuffer());
      assert.equal(langCertBuf.subarray(0, 5).toString('ascii'), '%PDF-');
      assert.ok(langCertBuf.length > 2000);
    }

    // Track by Unique ID while certificate is Issued
    const issuedTrackById = await fetch(`${baseUrl}/queries/track-by-id`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uniqueId: '1' }),
    });
    assert.equal(issuedTrackById.status, 200);
    const issuedTrackData = (await issuedTrackById.json()).data;
    assert.equal(issuedTrackData.uniqueId, 'SN27-A0001');
    assert.equal(issuedTrackData.certificate.issued, true);
    assert.equal(issuedTrackData.certificate.status, 'Issued');
    assert.equal(issuedTrackData.certificate.certificateNumber, issuedCert.certificateNumber);
    assert.equal(issuedTrackData.certificate.pdfDownloadUrl, null);
    assert.equal(issuedTrackData.participant.mobileNumber, undefined);
    assert.equal(issuedTrackData.queries.length, 1);

    // Admin Certificate PDF template view, reupload, participant delivery & restore
    const tplInfoRes = await fetch(`${baseUrl}/admin/certificates/template`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(tplInfoRes.status, 200);
    assert.equal((await tplInfoRes.json()).data.hasCustomPdf, false);

    const tplDefaultPdfRes = await fetch(`${baseUrl}/admin/certificates/template/pdf`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(tplDefaultPdfRes.status, 200);
    assert.equal(tplDefaultPdfRes.headers.get('content-type'), 'application/pdf');

    const customPdfBytes = Buffer.from('%PDF-1.4\n% Custom Certificate Template Test\n%%EOF\n', 'ascii');
    const tplForm = new FormData();
    tplForm.append(
      'certificatePdf',
      new Blob([customPdfBytes], { type: 'application/pdf' }),
      'custom-cert.pdf'
    );
    const tplUploadRes = await fetch(`${baseUrl}/admin/certificates/template`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: tplForm,
    });
    assert.equal(tplUploadRes.status, 201);
    const tplUploadJson = await tplUploadRes.json();
    assert.equal(tplUploadJson.data.hasCustomPdf, true);
    assert.equal(tplUploadJson.data.originalName, 'custom-cert.pdf');

    const tplCustomViewRes = await fetch(`${baseUrl}/admin/certificates/template/pdf`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(tplCustomViewRes.status, 200);
    const tplCustomBuf = Buffer.from(await tplCustomViewRes.arrayBuffer());
    assert.equal(tplCustomBuf.toString('ascii'), customPdfBytes.toString('ascii'));

    const participantCustomPdfRes = await fetch(
      `${baseUrl.replace(/\/api$/, '')}${lookupData.pdfDownloadUrl}`
    );
    assert.equal(participantCustomPdfRes.status, 200);
    const participantCustomBuf = Buffer.from(await participantCustomPdfRes.arrayBuffer());
    assert.equal(participantCustomBuf.toString('ascii'), customPdfBytes.toString('ascii'));

    const tplResetRes = await fetch(`${baseUrl}/admin/certificates/template`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(tplResetRes.status, 200);
    assert.equal((await tplResetRes.json()).data.hasCustomPdf, false);

    // Revoking certificate updates verification state & blocks download
    const revokeRes = await fetch(
      `${baseUrl}/admin/certificates/${issuedCert._id}/status`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: 'Revoked', revokeReason: 'Test revoke' }),
      }
    );
    assert.equal(revokeRes.status, 200);

    const revokedVerify = await fetch(
      `${baseUrl}/certificates/verify/${issuedCert.verificationCode}`
    );
    const revokedJson = (await revokedVerify.json()).data;
    assert.equal(revokedJson.valid, false);
    assert.equal(revokedJson.status, 'Revoked');

    const revokedPdfAttempt = await fetch(
      `${baseUrl.replace(/\/api$/, '')}${lookupData.pdfDownloadUrl}`
    );
    assert.equal(revokedPdfAttempt.status, 403);

    resetCertificateClockForTests();

    // 17. Participant Self-Service Portal: Status Lookup & Query Tracking
    const badStatusLookup = await fetch(`${baseUrl}/participants/status-lookup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        participantId: 'SN27-A0001',
        mobileNumber: '9876543210',
        dateOfBirth: '1999-12-31',
      }),
    });
    assert.equal(badStatusLookup.status, 403);

    const statusLookupRes = await fetch(`${baseUrl}/participants/status-lookup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        participantId: 'SN27-A0001',
        mobileNumber: '9876543210',
        dateOfBirth: '1992-05-14',
      }),
    });
    assert.equal(statusLookupRes.status, 200);
    const statusData = (await statusLookupRes.json()).data;
    assert.equal(statusData.participantId, 'SN27-A0001');
    assert.deepEqual(statusData.attendanceDays, ['2027-01-05', '2027-01-06']);
    assert.ok(statusData.pdfDownloadUrl);

    const badTrack = await fetch(`${baseUrl}/queries/track`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        referenceNumber: 'QRY27-00001',
        email: 'wrong@example.com',
      }),
    });
    assert.equal(badTrack.status, 404);

    const trackRes = await fetch(`${baseUrl}/queries/track`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        referenceNumber: 'QRY27-00001',
        email: 'raghav@example.com',
      }),
    });
    assert.equal(trackRes.status, 200);
    const trackData = (await trackRes.json()).data;
    assert.equal(trackData.referenceNumber, 'QRY27-00001');
    assert.equal(trackData.status, 'Open');

    // Admin replies to query QRY27-00001, then track by Unique ID shows reply & cert status
    const adminQueriesRes = await fetch(`${baseUrl}/admin/queries`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(adminQueriesRes.status, 200);
    const adminQueriesList = (await adminQueriesRes.json()).data;
    const targetQuery = adminQueriesList.find((q) => q.referenceNumber === 'QRY27-00001');
    assert.ok(targetQuery);

    const replyRes = await fetch(`${baseUrl}/admin/queries/${targetQuery._id}/reply`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        message: 'Reporting begins at 7:00 AM at the main mandapam counter.',
      }),
    });
    assert.equal(replyRes.status, 200);

    const trackByIdReplyRes = await fetch(`${baseUrl}/queries/track-by-id`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uniqueId: 'SN27-A0001' }),
    });
    assert.equal(trackByIdReplyRes.status, 200);
    const trackByIdReplyData = (await trackByIdReplyRes.json()).data;
    assert.equal(trackByIdReplyData.queries.length, 1);
    assert.equal(trackByIdReplyData.queries[0].status, 'Answered');
    assert.equal(trackByIdReplyData.queries[0].replies.length, 1);
    assert.equal(
      trackByIdReplyData.queries[0].replies[0].message,
      'Reporting begins at 7:00 AM at the main mandapam counter.'
    );
    assert.equal(trackByIdReplyData.certificate.issued, false);
    assert.equal(trackByIdReplyData.certificate.status, 'Revoked');

    const trackNoCertRes = await fetch(`${baseUrl}/queries/track-by-id`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uniqueId: '2' }),
    });
    assert.equal(trackNoCertRes.status, 200);
    const trackNoCertData = (await trackNoCertRes.json()).data;
    assert.equal(trackNoCertData.uniqueId, 'SN27-A0002');
    assert.equal(trackNoCertData.certificate.issued, false);
    assert.equal(trackNoCertData.certificate.status, 'Not Issued');
    assert.equal(trackNoCertData.queries.length, 0);

    const trackMissingIdRes = await fetch(`${baseUrl}/queries/track-by-id`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uniqueId: '99999' }),
    });
    assert.equal(trackMissingIdRes.status, 404);

    // 18. Event status 'upcoming' allows registration; 'completed' returns REGISTRATION_CLOSED
    await Event.updateOne({ eventCode: 'SN27' }, { $set: { status: 'upcoming' } });
    const upcomingForm = new FormData();
    upcomingForm.append('surname', 'C');
    upcomingForm.append('fullName', 'Bhavana');
    upcomingForm.append('dob', '2007-02-01');
    upcomingForm.append('age', '19');
    upcomingForm.append('gender', 'Female');
    upcomingForm.append('aadhaar', '987654328756');
    upcomingForm.append('mobile', '2315876394');
    upcomingForm.append('email', 'bhavana@example.org');
    upcomingForm.append('physicallyFit', 'Yes');
    upcomingForm.append('ownRisk', 'Yes');
    upcomingForm.append('state', 'Andhra Pradesh');
    upcomingForm.append('district', 'Nandyal');
    upcomingForm.append('city', 'Nandyal');
    upcomingForm.append('address', 'Temple Road, Nandyal, Andhra Pradesh 518501');
    upcomingForm.append('experienceLevel', 'Experienced Traditional Practitioner');
    upcomingForm.append('yearsOfExperience', '2');
    upcomingForm.append('emergencyContactName', 'Kiran Kumar');
    upcomingForm.append('emergencyContactPhone', '9283560238');
    upcomingForm.append('accommodationNeed', 'Not Required');
    upcomingForm.append('consent', 'true');
    upcomingForm.append(
      'photo',
      new Blob([Buffer.from(VALID_PNG_BASE64, 'base64')], { type: 'image/png' }),
      'photo.png'
    );
    const upcomingRegRes = await fetch(`${baseUrl}/participants/register`, {
      method: 'POST',
      body: upcomingForm,
    });
    assert.equal(upcomingRegRes.status, 201);

    await Event.updateOne({ eventCode: 'SN27' }, { $set: { status: 'completed' } });
    const closedRegRes = await fetch(`${baseUrl}/participants/register`, {
      method: 'POST',
      body: upcomingForm,
    });
    assert.equal(closedRegRes.status, 400);
    assert.equal((await closedRegRes.json()).code, 'REGISTRATION_CLOSED');

    // 19. Gallery Photos + YouTube Videos Integration
    // 19a. Existing image upload still works
    const imgGalForm = new FormData();
    imgGalForm.append('title', 'Temple Gopuram Sunset');
    imgGalForm.append('caption', 'Sacred view of Srisailam temple');
    imgGalForm.append('category', 'Srisailam');
    imgGalForm.append('eventYear', '2027');
    imgGalForm.append('isPublished', 'true');
    imgGalForm.append(
      'media',
      new Blob([Buffer.from(VALID_PNG_BASE64, 'base64')], { type: 'image/png' }),
      'temple.png'
    );
    const imgUploadRes = await fetch(`${baseUrl}/admin/gallery`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: imgGalForm,
    });
    assert.equal(imgUploadRes.status, 201);
    const uploadedImg = (await imgUploadRes.json()).data;
    assert.equal(uploadedImg.mediaType, 'image');

    // 19b. Unauthenticated video creation/admin listing fails (401)
    const unauthVidRes = await fetch(`${baseUrl}/gallery/videos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Unauthorized Video',
        youtubeUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      }),
    });
    assert.equal(unauthVidRes.status, 401);

    // 19c. Invalid YouTube URLs and iframe injections are rejected
    for (const badUrl of [
      'https://vimeo.com/123456789',
      'https://www.youtube.com/watch?v=short',
      '<iframe src="https://evil.example/embed"></iframe>',
      'javascript:alert(1)',
    ]) {
      const badVidRes = await fetch(`${baseUrl}/gallery/videos`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: 'Invalid URL Test',
          youtubeUrl: badUrl,
          eventYear: 2027,
        }),
      });
      assert.equal(badVidRes.status, 400);
    }

    // 19d. Valid YouTube formats (watch, youtu.be, embed, shorts) succeed with youtube-nocookie embedUrl
    const watchRes = await fetch(`${baseUrl}/gallery/videos`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        title: 'Srisailam Conch Curtain Raiser',
        youtubeUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        description: 'Official opening invocation preview.',
        category: 'Video Previews',
        eventYear: 2027,
        isFeatured: true,
        isPublished: true,
      }),
    });
    assert.equal(watchRes.status, 201);
    const createdWatch = (await watchRes.json()).data;
    assert.equal(createdWatch.youtubeVideoId, 'dQw4w9WgXcQ');
    assert.equal(
      createdWatch.embedUrl,
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ'
    );
    assert.equal(
      createdWatch.thumbnailUrl,
      'https://img.youtube.com/vi/dQw4w9WgXcQ/hqdefault.jpg'
    );

    const shortsDraftRes = await fetch(`${baseUrl}/gallery/videos`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        title: 'Unpublished Shorts Draft',
        youtubeUrl: 'https://www.youtube.com/shorts/M7lc1UVf-VE',
        eventYear: 2027,
        isFeatured: false,
        isPublished: false,
      }),
    });
    assert.equal(shortsDraftRes.status, 201);
    const createdDraft = (await shortsDraftRes.json()).data;
    assert.equal(createdDraft.youtubeVideoId, 'M7lc1UVf-VE');

    // 19e. Public filtering: type=all, type=image, type=video, /videos, /videos/featured (published only!)
    const pubAll = (await (await fetch(`${baseUrl}/gallery?type=all`)).json()).data;
    assert.equal(pubAll.length, 2); // 1 published photo + 1 published video (draft excluded)
    assert.equal(pubAll[0].createdBy, undefined);

    const pubPhotos = (await (await fetch(`${baseUrl}/gallery?type=image`)).json()).data;
    assert.equal(pubPhotos.length, 1);
    assert.equal(pubPhotos[0].mediaType, 'image');

    const pubVideos = (await (await fetch(`${baseUrl}/gallery?type=video`)).json()).data;
    assert.equal(pubVideos.length, 1);
    assert.equal(pubVideos[0].youtubeVideoId, 'dQw4w9WgXcQ');

    const pubVidEndpoint = (await (await fetch(`${baseUrl}/gallery/videos`)).json()).data;
    assert.equal(pubVidEndpoint.length, 1);

    const featuredVids = (
      await (await fetch(`${baseUrl}/gallery/videos/featured`)).json()
    ).data;
    assert.equal(featuredVids.length, 1);
    assert.equal(featuredVids[0].isFeatured, true);

    // 19f. Admin listing, editing (youtu.be & embed), publish/unpublish, and delete
    const adminVids = (
      await (
        await fetch(`${baseUrl}/gallery/videos/admin`, {
          headers: { Authorization: `Bearer ${token}` },
        })
      ).json()
    ).data;
    assert.equal(adminVids.length, 2);

    const editVidRes = await fetch(`${baseUrl}/gallery/videos/${createdDraft._id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        title: 'Updated Embed Video',
        youtubeUrl: 'https://youtu.be/aqz-KE-bpKQ',
        isPublished: true,
        isFeatured: true,
      }),
    });
    assert.equal(editVidRes.status, 200);
    const editedVid = (await editVidRes.json()).data;
    assert.equal(editedVid.youtubeVideoId, 'aqz-KE-bpKQ');
    assert.equal(
      editedVid.embedUrl,
      'https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ'
    );

    const unpublishRes = await fetch(
      `${baseUrl}/gallery/videos/${createdDraft._id}/status`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ isPublished: false }),
      }
    );
    assert.equal(unpublishRes.status, 200);
    assert.equal((await unpublishRes.json()).data.isPublished, false);

    const pubAfterUnpub = (await (await fetch(`${baseUrl}/gallery/videos`)).json()).data;
    assert.equal(pubAfterUnpub.length, 1);

    const delVidRes = await fetch(`${baseUrl}/gallery/videos/${createdDraft._id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(delVidRes.status, 200);

    // 20. Multilingual Announcements Create, Update & Public Ticker Delivery
    const annCreateRes = await fetch(`${baseUrl}/admin/announcements`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        title: 'Temple Reporting Update',
        message: 'Reporting counter opens at 6 AM sharp.',
        isPublished: true,
        translations: {
          te: {
            title: 'ఆలయ రిపోర్టింగ్ సమాచారం',
            message: 'రిపోర్టింగ్ కౌంటర్ ఉదయం 6 గంటలకు తెరవబడుతుంది.',
          },
        },
      }),
    });
    assert.equal(annCreateRes.status, 201);
    const createdAnn = (await annCreateRes.json()).data;
    assert.equal(createdAnn.translations.en.title, 'Temple Reporting Update');
    assert.equal(createdAnn.translations.te.title, 'ఆలయ రిపోర్టింగ్ సమాచారం');

    const pubAnnList = (await (await fetch(`${baseUrl}/announcements`)).json()).data;
    const foundAnn = pubAnnList.find((a) => a._id === createdAnn._id);
    assert.ok(foundAnn);
    assert.equal(
      foundAnn.translations.te.message,
      'రిపోర్టింగ్ కౌంటర్ ఉదయం 6 గంటలకు తెరవబడుతుంది.'
    );

    const annPatchRes = await fetch(`${baseUrl}/admin/announcements/${createdAnn._id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        title: 'Temple Reporting Update 2',
        translations: {
          hi: {
            title: 'मंदिर रिपोर्टिंग अपडेट',
            message: 'रिपोर्टिंग काउंटर सुबह 6 बजे खुलेगा।',
          },
        },
      }),
    });
    assert.equal(annPatchRes.status, 200);
    const patchedAnn = (await annPatchRes.json()).data;
    assert.equal(patchedAnn.translations.hi.title, 'मंदिर रिपोर्टिंग अपडेट');

    // Create an important Venue scroll banner item and verify priority ordering + delete
    const bannerVenueRes = await fetch(`${baseUrl}/admin/announcements`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        title: 'EVENT DATES & VENUE',
        message: '05–06 January 2027 • Srisailam, Andhra Pradesh, India',
        category: 'Venue',
        priority: 'important',
        isPublished: true,
      }),
    });
    assert.equal(bannerVenueRes.status, 201);
    const bannerVenue = (await bannerVenueRes.json()).data;
    const orderedBanner = (await (await fetch(`${baseUrl}/announcements`)).json()).data;
    assert.equal(orderedBanner[0]._id, bannerVenue._id);

    const annDelRes = await fetch(`${baseUrl}/admin/announcements/${bannerVenue._id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(annDelRes.status, 200);
    const afterDelList = (await (await fetch(`${baseUrl}/announcements`)).json()).data;
    assert.equal(afterDelList.some((a) => a._id === bannerVenue._id), false);

    // 20. Full Enhancement Suite: Concurrent Registrations + QR Security + Excel Import + 2-Day Eligibility & IST Gate
    await Event.updateOne({ eventCode: 'SN27' }, { $set: { status: 'open' } });
    const concurrentBeforeCount = await Participant.countDocuments();
    const [regResA, regResB] = await Promise.all([
      fetch(`${baseUrl}/participants/register`, {
        method: 'POST',
        body: makeRegForm({
          surname: 'Kulkarni',
          fullName: 'Ananya',
          aadhaar: '444455556666',
          mobile: '9111222333',
          email: 'ananya@example.com',
        }),
      }),
      fetch(`${baseUrl}/participants/register`, {
        method: 'POST',
        body: makeRegForm({
          surname: 'Deshmukh',
          fullName: 'Vikram',
          aadhaar: '555566667777',
          mobile: '9222333444',
          email: 'vikram@example.com',
        }),
      }),
    ]);
    assert.equal(regResA.status, 201);
    assert.equal(regResB.status, 201);
    const regJsonA = (await regResA.json()).data;
    const regJsonB = (await regResB.json()).data;
    assert.notEqual(regJsonA.participantId, regJsonB.participantId);
    assert.equal(regJsonA.qrStatus, 'Active');
    assert.ok(regJsonA.qrImageDataUrl?.startsWith('data:image/png;base64,'));
    assert.ok(regJsonB.qrImageDataUrl?.startsWith('data:image/png;base64,'));
    assert.equal(await Participant.countDocuments(), concurrentBeforeCount + 2);

    // Retry slip PDF download directly
    const retrySlipRes = await fetch(
      `${baseUrl.replace(/\/api$/, '')}${regJsonA.pdfDownloadUrl}`
    );
    assert.equal(retrySlipRes.status, 200);
    assert.equal(retrySlipRes.headers.get('content-type'), 'application/pdf');

    // Recover opaque QR payload from persisted record and confirm no PII inside token
    const pDocA = await Participant.findById(regJsonA.id).select('+qrTokenEncrypted');
    const qrPayloadA = await ensureParticipantQrPayload(pDocA);
    assert.ok(qrPayloadA.startsWith('SNQR:SN27:'));
    assert.equal(qrPayloadA.includes('Ananya'), false);
    assert.equal(qrPayloadA.includes('9111222333'), false);

    // Method A QR Check-In: invalid format & wrong event fail; valid Day 1 succeeds; duplicate returns alreadyCheckedIn
    const badQrRes = await fetch(`${baseUrl}/admin/attendance/qr-checkin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        qrPayload: regJsonA.participantId,
        attendanceDate: '2027-01-05',
      }),
    });
    assert.equal(badQrRes.status, 400);

    const wrongEventQrRes = await fetch(`${baseUrl}/admin/attendance/qr-checkin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        qrPayload: qrPayloadA,
        attendanceDate: '2027-01-05',
        eventCode: 'SN99',
      }),
    });
    assert.equal(wrongEventQrRes.status, 400);

    const qrDay1Ok = await fetch(`${baseUrl}/admin/attendance/qr-checkin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        qrPayload: qrPayloadA,
        attendanceDate: '2027-01-05',
        eventCode: 'SN27',
      }),
    });
    assert.equal(qrDay1Ok.status, 201);
    const qrDay1Json = await qrDay1Ok.json();
    assert.equal(qrDay1Json.alreadyCheckedIn, false);
    assert.equal(qrDay1Json.data.record.method, 'qr');

    const qrDay1Dup = await fetch(`${baseUrl}/admin/attendance/qr-checkin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        qrPayload: qrPayloadA,
        attendanceDate: '2027-01-05',
      }),
    });
    assert.equal(qrDay1Dup.status, 200);
    assert.equal((await qrDay1Dup.json()).alreadyCheckedIn, true);

    // Revoke QR -> old QR fails (403), Regenerate QR -> old QR still fails, new QR succeeds & concurrent scans dedupe
    const qrRevokeRes = await fetch(
      `${baseUrl}/admin/participants/${regJsonA.id}/qr/revoke`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ reason: 'Lost badge' }),
      }
    );
    assert.equal(qrRevokeRes.status, 200);

    const revokedQrAttempt = await fetch(`${baseUrl}/admin/attendance/qr-checkin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ qrPayload: qrPayloadA, attendanceDate: '2027-01-06' }),
    });
    assert.equal(revokedQrAttempt.status, 403);

    const qrRegenRes = await fetch(
      `${baseUrl}/admin/participants/${regJsonA.id}/qr/regenerate`,
      { method: 'POST', headers: { Authorization: `Bearer ${token}` } }
    );
    assert.equal(qrRegenRes.status, 200);

    const oldQrStillBad = await fetch(`${baseUrl}/admin/attendance/qr-checkin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ qrPayload: qrPayloadA, attendanceDate: '2027-01-06' }),
    });
    assert.equal(oldQrStillBad.status, 404);

    const pDocARefreshed = await Participant.findById(regJsonA.id).select('+qrTokenEncrypted');
    const qrPayloadA2 = await ensureParticipantQrPayload(pDocARefreshed);
    assert.notEqual(qrPayloadA2, qrPayloadA);

    const [concQr1, concQr2] = await Promise.all([
      fetch(`${baseUrl}/admin/attendance/qr-checkin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ qrPayload: qrPayloadA2, attendanceDate: '2027-01-06' }),
      }),
      fetch(`${baseUrl}/admin/attendance/qr-checkin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ qrPayload: qrPayloadA2, attendanceDate: '2027-01-06' }),
      }),
    ]);
    assert.ok([200, 201].includes(concQr1.status));
    assert.ok([200, 201].includes(concQr2.status));
    assert.equal(
      await Attendance.countDocuments({
        participantId: regJsonA.participantId,
        attendanceDate: '2027-01-06',
      }),
      1
    );

    // Cancelled participant cannot be checked in by QR
    const pDocB = await Participant.findById(regJsonB.id).select('+qrTokenEncrypted');
    const qrPayloadB = await ensureParticipantQrPayload(pDocB);
    await fetch(`${baseUrl}/admin/participants/${regJsonB.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ registrationStatus: 'Cancelled' }),
    });
    const cancelledQrAttempt = await fetch(`${baseUrl}/admin/attendance/qr-checkin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ qrPayload: qrPayloadB, attendanceDate: '2027-01-05' }),
    });
    assert.equal(cancelledQrAttempt.status, 400);

    // Method C: Real .xlsx workbook -> Preview -> Confirm Import
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Attendance');
    ws.addRow(['Participant ID', 'Status']);
    ws.addRow(['SN27-A0002', 'Present']);
    ws.addRow([regJsonA.participantId, 'Present']); // already checked in on 2027-01-05
    ws.addRow(['SN27-A9999', 'Present']); // unknown
    ws.addRow(['SN27-A0002', 'Present']); // duplicate row in file
    const xlsxBuffer = Buffer.from(await wb.xlsx.writeBuffer());

    const previewForm = new FormData();
    previewForm.append(
      'file',
      new Blob([xlsxBuffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
      'day1-attendance.xlsx'
    );
    previewForm.append('attendanceDate', '2027-01-05');
    previewForm.append('eventCode', 'SN27');

    const excelPreviewRes = await fetch(`${baseUrl}/admin/attendance/excel/preview`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: previewForm,
    });
    assert.equal(excelPreviewRes.status, 200);
    const excelPreviewData = (await excelPreviewRes.json()).data;
    assert.equal(excelPreviewData.summary.totalRows, 4);
    assert.equal(excelPreviewData.summary.matchedCount, 1);
    assert.equal(excelPreviewData.summary.alreadyCheckedInCount, 1);
    assert.equal(excelPreviewData.summary.unknownCount, 1);
    assert.equal(excelPreviewData.summary.duplicateCount, 1);

    const participantCountBeforeImport = await Participant.countDocuments();
    const excelConfirmRes = await fetch(`${baseUrl}/admin/attendance/excel/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        attendanceDate: '2027-01-05',
        eventCode: 'SN27',
        filename: excelPreviewData.filename,
        entries: excelPreviewData.preview.matchedReady.map((r) => ({
          participantId: r.participantId,
          rowNumber: r.rowNumber,
          status: 'Present',
        })),
        unknownIds: ['SN27-A9999'],
        duplicateRowsCount: 1,
      }),
    });
    assert.equal(excelConfirmRes.status, 200);
    const excelConfirmData = (await excelConfirmRes.json()).data;
    assert.equal(excelConfirmData.created, 1);
    assert.equal(await Participant.countDocuments(), participantCountBeforeImport);
    assert.ok(await AuditLog.findOne({ action: 'ATTENDANCE_EXCEL_IMPORTED' }));

    // 1-Day Only (SN27-A0002) is NOT eligible for Certificate; Both Days makes Eligible!
    const oneDayCertAttempt = await fetch(`${baseUrl}/admin/certificates/issue`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ participantId: 'SN27-A0002' }),
    });
    assert.equal(oneDayCertAttempt.status, 400);

    // Mark Day 2 manually for SN27-A0002 -> now eligible for certificate
    const manualDay2Res = await fetch(`${baseUrl}/admin/attendance`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        participantId: 'SN27-A0002',
        attendanceDate: '2027-01-06',
        status: 'Present',
      }),
    });
    assert.equal(manualDay2Res.status, 201);

    const cert2IssueRes = await fetch(`${baseUrl}/admin/certificates/issue`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ participantId: 'SN27-A0002' }),
    });
    assert.equal(cert2IssueRes.status, 201);
    const cert2 = (await cert2IssueRes.json()).data;

    // 11:59:59 IST on 6 Jan 2027 MUST still block download; 12:00:00 IST unlocks & tracks downloadCount
    setCertificateClockForTests(() =>
      new Date('2027-01-06T11:59:59+05:30').getTime()
    );
    const blockedBeforeNoon = await fetch(`${baseUrl}/certificates/lookup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        participantId: 'SN27-A0002',
        mobileNumber: '9876543210',
        dateOfBirth: '1995-08-20',
      }),
    });
    assert.equal(blockedBeforeNoon.status, 403);

    setCertificateClockForTests(() =>
      new Date('2027-01-06T12:00:00+05:30').getTime()
    );
    const unlockedAtNoon = await fetch(`${baseUrl}/certificates/lookup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        participantId: 'SN27-A0002',
        mobileNumber: '9876543210',
        dateOfBirth: '1995-08-20',
      }),
    });
    assert.equal(unlockedAtNoon.status, 200);
    const unlockedCert2Data = (await unlockedAtNoon.json()).data;
    const cert2PdfRes = await fetch(
      `${baseUrl.replace(/\/api$/, '')}${unlockedCert2Data.pdfDownloadUrl}`
    );
    assert.equal(cert2PdfRes.status, 200);

    const dashSummaryRes = await fetch(`${baseUrl}/admin/dashboard`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(dashSummaryRes.status, 200);
    const dashSummary = (await dashSummaryRes.json()).data.summary;
    assert.ok(dashSummary.presentBothDaysCount >= 3);
    assert.ok(dashSummary.qrAttendanceCount >= 2);
    assert.ok(dashSummary.excelAttendanceCount >= 1);
    assert.ok(dashSummary.certificatesDownloadedTotal >= 1);
    assert.ok(cert2.certificateNumber);

    // Record test uploaded photo paths for cleanup
    const allGalleryDocs = await GalleryItem.find().lean();
    for (const g of allGalleryDocs) {
      if (g.storageType === 'local' && g.publicId) {
        createdFiles.push(
          path.join(env.galleryUploadsDir, g.publicId)
        );
      }
    }
    const allParticipants = await Participant.find().lean();
    for (const p of allParticipants) {
      if (p.photo?.path) createdFiles.push(p.photo.path);
    }

    console.log('ALL_INTEGRATION_TESTS_PASSED (18 test suites verified)');
  } finally {
    resetCertificateClockForTests();
    server.close();
    for (const fp of createdFiles) {
      await fs.unlink(fp).catch(() => { });
    }
    await mongoose.connection.dropDatabase().catch(() => { });
    await mongoose.disconnect();
  }
}

runTests().catch((err) => {
  console.error('INTEGRATION_TEST_FAILED:', err);
  process.exit(1);
});
