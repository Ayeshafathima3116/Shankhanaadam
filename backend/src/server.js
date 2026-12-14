import fs from 'node:fs/promises';
import { env } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { createApp } from './app.js';
import { ensureDefaultScrollBannerItems } from './controllers/operationsController.js';
import {
  ensureDefaultEmailTemplates,
  processDueScheduledEmails,
} from './services/emailService.js';
import { processBackupRetryQueue } from './services/backupService.js';

async function initDatabaseWithRetry() {
  try {
    await connectDB();
    await ensureDefaultScrollBannerItems();
    await ensureDefaultEmailTemplates();
    processBackupRetryQueue().catch(() => {});
  } catch (err) {
    console.error('[DB] Initial MongoDB connection failed (retrying in 15s):', err?.message || err);
    setTimeout(() => {
      initDatabaseWithRetry().catch(() => {});
    }, 15_000);
  }
}

async function bootstrap() {
  await fs.mkdir(env.participantUploadsDir, { recursive: true });
  await fs.mkdir(env.galleryUploadsDir, { recursive: true });
  await fs.mkdir(env.certificateUploadsDir, { recursive: true });
  await fs.mkdir(env.backupsDir, { recursive: true });

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(
      `[Server] Shankha Naadam API listening on http://localhost:${env.port} (${env.nodeEnv})`
    );
  });

  // Connect MongoDB without blocking HTTP port binding (prevents Passenger 503 startup timeouts)
  initDatabaseWithRetry();

  const emailScheduler = setInterval(() => {
    processDueScheduledEmails().catch(() => {});
    processBackupRetryQueue().catch(() => {});
  }, 60_000);

  server.on('error', async (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(
        `[Server] Port ${env.port} is already in use. Stop the existing process on port ${env.port} or set a different PORT in backend/.env.`
      );
    } else {
      console.error('[Server] Server error:', err);
    }
    await disconnectDB().catch(() => { });
    process.exit(1);
  });

  const shutdown = async (signal) => {
    console.log(`[Server] Received ${signal}. Shutting down gracefully...`);
    clearInterval(emailScheduler);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  console.error('[Server] Fatal startup error:', err);
  process.exit(1);
});
