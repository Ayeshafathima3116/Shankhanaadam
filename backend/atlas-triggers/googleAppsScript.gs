/**
 * Google Apps Script Web App for Shankha Naadam 2027 Participant Backup
 *
 * Spreadsheet:
 * https://docs.google.com/spreadsheets/d/1F9bI9JK-F1s3WrjNjHlO44j5Q6oPbtsUiQykfuU300o/edit
 *
 * Features:
 * - Auto-creates the target sheet tab and header row if missing.
 * - Idempotent upsert by Participant ID (Column A) so retries never create duplicate rows.
 */
function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);

  try {
    var data = JSON.parse(e.postData.contents);
    var spreadsheetId =
      data.spreadsheetId || '1F9bI9JK-F1s3WrjNjHlO44j5Q6oPbtsUiQykfuU300o';
    var sheetName = data.sheetName || 'Participants';

    var ss = SpreadsheetApp.openById(spreadsheetId);
    var sheet = ss.getSheetByName(sheetName);
    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
    }

    if (sheet.getLastRow() === 0 && data.headers && data.headers.length > 0) {
      sheet.appendRow(data.headers);
      sheet.getRange(1, 1, 1, data.headers.length).setFontWeight('bold');
      sheet.setFrozenRows(1);
    }

    var row = data.row || [];
    var participantId = data.participantId || (row.length > 0 ? String(row[0]) : '');

    if (participantId && sheet.getLastRow() > 1) {
      var idValues = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getValues();
      for (var i = 0; i < idValues.length; i++) {
        if (String(idValues[i][0]).trim() === String(participantId).trim()) {
          sheet.getRange(i + 2, 1, 1, row.length).setValues([row]);
          return ContentService.createTextOutput(
            JSON.stringify({ ok: true, action: 'updated', participantId: participantId })
          ).setMimeType(ContentService.MimeType.JSON);
        }
      }
    }

    sheet.appendRow(row);
    return ContentService.createTextOutput(
      JSON.stringify({ ok: true, action: 'appended', participantId: participantId })
    ).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({ ok: false, error: err.message })
    ).setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}
