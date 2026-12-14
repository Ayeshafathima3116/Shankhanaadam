# MongoDB Atlas Serverless Trigger Setup (Google Sheets Sync)

This setup runs **directly inside MongoDB Atlas Cloud** whenever a new `Participant` document is inserted — completely decoupled from your Hostinger VPS.

---

## Step 1: Deploy the Google Apps Script Web App
1. Open your Google Sheet:  
   https://docs.google.com/spreadsheets/d/1F9bI9JK-F1s3WrjNjHlO44j5Q6oPbtsUiQykfuU300o/edit
2. Click **Extensions → Apps Script**.
3. Delete any existing code and paste the contents of `googleAppsScript.gs`.
4. Click **Save** (`Ctrl+S`), then click **Deploy → New deployment**.
5. Click the gear icon next to *Select type* → choose **Web app**:
   - **Description:** `Shankha Naadam 2027 Backup`
   - **Execute as:** `Me`
   - **Who has access:** `Anyone`
6. Click **Deploy**, authorize permissions, and copy the **Web app URL** (`https://script.google.com/macros/s/.../exec`).

---

## Step 2: Create the Value & Database Trigger in MongoDB Atlas
1. Log in to **MongoDB Atlas** → select your project and open **Triggers** (under *Data Services* / *Stream Processing* in the left sidebar).
2. Click **Add Trigger** (or **Linked App Services → Values** first):
   - **Linked Data Source:** `cluster1`
   - **Database Name:** `shankha_naadam_2027`
   - **Collection Name:** `participants`
   - **Operation Type:** `Insert`
   - **Full Document:** **ON**
   - **Event Ordering:** **ON**
3. Under **Function**, choose **New Function**, name it `syncParticipantToGoogleSheet`, and paste the code from `syncParticipantToGoogleSheet.js`.
4. In **App Services → Values** (or **Trigger Values**), create:
   - `GOOGLE_SHEETS_WEBHOOK_URL` = `<Your Web App URL from Step 1>`
   - `GOOGLE_SHEET_ID` = `1F9bI9JK-F1s3WrjNjHlO44j5Q6oPbtsUiQykfuU300o`
   - `GOOGLE_SHEET_NAME` = `Participants`
5. Click **Save** and **Deploy**.

---

## Step 3: Prevent Duplicate Sheets Writes from the Hostinger VPS (Optional)
Because `googleAppsScript.gs` upserts by `Participant ID`, duplicates are already prevented.  
If you want the Atlas Trigger to be the **sole** writer to Google Sheets (while the Hostinger VPS continues maintaining `participants-backup.json` and Cloudinary uploads), add this to `/var/www/shankhanaadam/deploy-ready/shankhanaadam-app/.env`:

```env
GOOGLE_SHEETS_MANAGED_BY_ATLAS=true
```
