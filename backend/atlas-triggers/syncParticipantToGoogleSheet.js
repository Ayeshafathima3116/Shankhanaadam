/**
 * MongoDB Atlas Database Trigger Function: syncParticipantToGoogleSheet
 *
 * Trigger Configuration in MongoDB Atlas:
 *   - Trigger Type: Database
 *   - Cluster: cluster1
 *   - Database Name: shankha_naadam_2027
 *   - Collection Name: participants
 *   - Operation Types: Insert (enable Full Document = ON)
 *   - Event Ordering: Enabled
 *
 * Atlas App Services Secret / Value:
 *   - Value Name: GOOGLE_SHEETS_WEBHOOK_URL  (points to your deployed Google Apps Script Web App URL)
 *   - Value Name: GOOGLE_SHEET_ID            ("1F9bI9JK-F1s3WrjNjHlO44j5Q6oPbtsUiQykfuU300o")
 *   - Value Name: GOOGLE_SHEET_NAME          ("Participants")
 */
exports = async function (changeEvent) {
  const doc = changeEvent && changeEvent.fullDocument;
  if (!doc) {
    console.log('[AtlasTrigger] No fullDocument in changeEvent; skipping.');
    return;
  }

  const webhookUrl =
    (context.values && context.values.get('GOOGLE_SHEETS_WEBHOOK_URL')) || '';
  if (!webhookUrl) {
    throw new Error('Missing Atlas Value: GOOGLE_SHEETS_WEBHOOK_URL');
  }

  const spreadsheetId =
    (context.values && context.values.get('GOOGLE_SHEET_ID')) ||
    '1F9bI9JK-F1s3WrjNjHlO44j5Q6oPbtsUiQykfuU300o';
  const sheetName =
    (context.values && context.values.get('GOOGLE_SHEET_NAME')) ||
    'Participants';

  const dobIso = doc.dateOfBirth
    ? new Date(doc.dateOfBirth).toISOString().slice(0, 10)
    : '';
  const regIso = doc.registrationDate
    ? new Date(doc.registrationDate).toISOString()
    : new Date().toISOString();

  const photoUrl =
    (doc.photo && doc.photo.url) ||
    (doc._id
      ? `https://shankhanaadham.com/api/admin/participants/${doc._id}/photo`
      : '');

  const headers = [
    'Participant ID',
    'Event Code',
    'Surname',
    'Full Name',
    'Date of Birth',
    'Age',
    'Gender',
    'Blood Group',
    'Mobile Number',
    'Email',
    'Aadhaar (Masked)',
    'State',
    'District',
    'City',
    'Address',
    'Experience Category',
    'Years of Experience',
    'Emergency Contact Name',
    'Emergency Contact Phone',
    'Guardian Name',
    'Physically Fit',
    'Own-Risk Declaration',
    'Photo URL',
    'QR Status',
    'Registration Status',
    'Registration Date',
  ];

  const row = [
    doc.participantId || '',
    doc.eventCode || '',
    doc.surname || '',
    doc.fullName || '',
    dobIso,
    doc.age !== undefined && doc.age !== null ? doc.age : '',
    doc.gender || '',
    doc.bloodGroup || '',
    doc.mobileNumber || '',
    doc.email || '',
    doc.aadhaarMasked || '',
    doc.state || '',
    doc.district || '',
    doc.city || '',
    doc.address || '',
    doc.experienceLevel || '',
    doc.yearsOfExperience !== undefined && doc.yearsOfExperience !== null
      ? doc.yearsOfExperience
      : 0,
    doc.emergencyContactName || '',
    doc.emergencyContactPhone || '',
    doc.guardianName || '',
    doc.physicallyFit || 'Yes',
    doc.ownRiskDeclaration || 'Yes',
    photoUrl,
    doc.qrStatus || 'Active',
    doc.registrationStatus || 'Confirmed',
    regIso,
  ];

  const payload = JSON.stringify({
    spreadsheetId,
    sheetName,
    headers,
    row,
    participantId: doc.participantId || '',
    source: 'mongodb-atlas-trigger',
  });

  const maxAttempts = 3;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const response = await context.http.post({
        url: webhookUrl,
        headers: { 'Content-Type': ['application/json'] },
        body: payload,
      });

      if (response.statusCode >= 200 && response.statusCode < 300) {
        console.log(
          `[AtlasTrigger] Synced ${doc.participantId} to Google Sheets (attempt ${attempt}).`
        );
        return;
      }

      const bodyText = response.body ? response.body.text() : '';
      throw new Error(`HTTP ${response.statusCode}: ${bodyText}`);
    } catch (err) {
      console.error(
        `[AtlasTrigger] Attempt ${attempt}/${maxAttempts} failed for ${doc.participantId}:`,
        err.message
      );
      if (attempt === maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, attempt * 2000));
    }
  }
};
