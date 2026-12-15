import { connectDB, disconnectDB } from '../config/db.js';
import '../config/env.js';
import Admin from '../models/Admin.js';
import Event from '../models/Event.js';
import Announcement from '../models/Announcement.js';
import { ensureDefaultScrollBannerItems } from '../controllers/operationsController.js';

async function runSeed() {
  await connectDB();

  // 1. Seed Initial Event (SN27)
  const existingEvent = await Event.findOne({ eventCode: 'SN27' });
  if (!existingEvent) {
    await Event.create({
      eventName: 'Shankhanaadham – National Conch Blowing Festival 2027',
      eventCode: 'SN27',
      year: 2027,
      startDate: new Date('2027-01-05T06:00:00+05:30'),
      endDate: new Date('2027-01-06T20:00:00+05:30'),
      venue: 'Srisailam, Andhra Pradesh, India',
      description:
        'National-level cultural and spiritual congregation celebrating traditional Indian conch-blowing heritage at Srisailam, coordinated with INTACH Nandyal Chapter, Srisaila Devasthanam, and Andhra Pradesh AYUSH Department.',
      status: 'open',
      registrationOpenDate: new Date('2026-12-01T00:00:00+05:30'),
      registrationCloseDate: new Date('2027-01-04T23:59:59+05:30'),
      isCurrent: true,
      eventDatesList: ['2027-01-05', '2027-01-06'],
    });
    console.log('[Seed] Created initial event SN27 (Shankhanaadham 2027).');
  } else {
    console.log('[Seed] Event SN27 already exists.');
  }

  // 2. Seed Initial Super Admin using environment variables
  const seedEmail = (process.env.SEED_ADMIN_EMAIL || '').trim().toLowerCase();
  const seedPassword = process.env.SEED_ADMIN_PASSWORD || '';
  const seedName = process.env.SEED_ADMIN_NAME || 'Festival Super Admin';

  if (!seedEmail || !seedPassword) {
    throw new Error(
      'SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD must be set in server/.env to seed the initial admin.'
    );
  }

  const existingAdmin = await Admin.findOne({ email: seedEmail });
  if (!existingAdmin) {
    const passwordHash = await Admin.hashPassword(seedPassword);
    await Admin.create({
      name: seedName,
      email: seedEmail,
      passwordHash,
      role: 'Super Admin',
      isActive: true,
    });
    console.log(`[Seed] Created Super Admin account: ${seedEmail}`);
  } else {
    console.log(`[Seed] Super Admin ${seedEmail} already exists.`);
  }

  // 2b. Seed dedicated Attendance Coordinator account
  const attEmail = (process.env.SEED_ATTENDANCE_EMAIL || 'attendance@shankhanaadham.com')
    .trim()
    .toLowerCase();
  const attPassword = process.env.SEED_ATTENDANCE_PASSWORD || 'Attendance@2027';
  const existingCoordinator = await Admin.findOne({ email: attEmail });
  if (!existingCoordinator) {
    const attHash = await Admin.hashPassword(attPassword);
    await Admin.create({
      name: 'Attendance Coordinator',
      email: attEmail,
      passwordHash: attHash,
      role: 'Attendance Coordinator',
      isActive: true,
    });
    console.log(`[Seed] Created Attendance Coordinator account: ${attEmail}`);
  } else {
    console.log(`[Seed] Attendance Coordinator ${attEmail} already exists.`);
  }

  // 3. Seed Initial Scroll Banner & Announcement if empty
  await ensureDefaultScrollBannerItems();
  const nonBannerCount = await Announcement.countDocuments({ category: { $ne: 'Venue' } });
  if (nonBannerCount === 0) {
    await Announcement.create({
      title: 'Participant Registration Open — Shankha Naadam 2027',
      message:
        'All conch-blowing devotees and participants aged 10+ years (beginners and experienced practitioners alike) from across India can submit participant details and download their registration confirmation slip for 05–06 January 2027 at Srisailam.',
      category: 'Registration',
      priority: 'normal',
      isPublished: true,
      publishedAt: new Date(),
    });
    console.log('[Seed] Created initial published announcement.');
  }

  await disconnectDB();
  console.log('[Seed] Completed successfully.');
}

runSeed().catch(async (err) => {
  console.error('[Seed] Failed:', err.message);
  await disconnectDB().catch(() => { });
  process.exit(1);
});
