import { execFileSync, execSync } from 'node:child_process';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const FRONTEND_DIR = path.join(ROOT, 'frontend');
const BACKEND_DIR = path.join(ROOT, 'backend');
const DEPLOY_DIR = path.join(ROOT, 'deploy-ready');
const APP_BUNDLE_DIR = path.join(DEPLOY_DIR, 'shankhanaadam-app');
const APP_ZIP_PATH = path.join(DEPLOY_DIR, 'shankhanaadam-app.zip');
const SPLIT_FRONTEND_DIR = path.join(DEPLOY_DIR, 'frontend-public_html');
const SPLIT_FRONTEND_ZIP_PATH = path.join(DEPLOY_DIR, 'frontend-public_html.zip');

const PRODUCTION_ORIGINS =
  'https://shankhanaadham.com,https://www.shankhanaadham.com,http://shankhanaadham.com,http://www.shankhanaadham.com';

const SPLIT_FRONTEND_HTACCESS = `<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteBase /
  RewriteRule ^index\\.html$ - [L]
  RewriteCond %{REQUEST_FILENAME} !-f
  RewriteCond %{REQUEST_FILENAME} !-d
  RewriteRule . /index.html [L]
</IfModule>
`;

const NODE_BUNDLE_HTACCESS = `# Protect backend files (.env, src, package.json) if folder resides under web root
<IfModule mod_authz_core.c>
  Require all denied
</IfModule>
<IfModule !mod_authz_core.c>
  Order allow,deny
  Deny from all
</IfModule>
`;

const ENV_EXAMPLE_CONTENT = `# ==========================================================
# Production Environment Configuration (www.shankhanaadham.com)
# ==========================================================
NODE_ENV=production
PORT=5000
FRONTEND_URL=${PRODUCTION_ORIGINS}

# MongoDB Atlas connection string (allow server IP or 0.0.0.0/0 in Atlas Network Access)
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/shankha_naadam_2027?retryWrites=true&w=majority

# IMPORTANT: Must be at least 32 characters in production
JWT_SECRET=replace_with_random_secret_at_least_32_characters_long
JWT_EXPIRES_IN=8h
ADMIN_IDLE_TIMEOUT_MS=900000
AADHAAR_PEPPER=replace_with_long_random_aadhaar_pepper_string
PDF_TOKEN_SECRET=replace_with_long_random_pdf_qr_secret_string

# Optional: Cloudinary for persistent photo & certificate template storage
# CLOUDINARY_CLOUD_NAME=
# CLOUDINARY_API_KEY=
# CLOUDINARY_API_SECRET=

# Optional: SMTP credentials for automated emails
# SMTP_HOST=
# SMTP_PORT=587
# SMTP_USER=
# SMTP_PASS=
# SMTP_FROM=
`;

const README_CONTENT = `OPTION A: ALL-IN-ONE LIVE DEPLOYMENT (https://shankhanaadham.com/)
============================================================

Upload folder to use:
  shankhanaadam-app/

What is inside shankhanaadam-app/:
  - app.cjs               (Phusion Passenger / Node.js startup file)
  - src/                  (Express backend API, MongoDB models, PDF & QR services)
  - public/               (Compiled React frontend built with API base = /api)
  - assets/               (Confirmation slip & certificate artwork templates)
  - uploads/              (Runtime storage for participant photos, gallery, certificates)
  - package.json          (Backend dependencies manifest)
  - package-lock.json
  - .env                  (Pre-configured for production NODE_ENV=production & live origins)

------------------------------------------------------------
EXACT HOSTING STEPS (cPanel / GoDaddy / Plesk + FileZilla)
------------------------------------------------------------
1. Clean Web Root (IMPORTANT - fixes blank white screen):
   In cPanel File Manager -> open your domain web root (e.g. "public_html/"
   or "shankhanaadham.com/"):
   - DELETE any old/dev "index.html", "src/", or old "assets/" sitting in
     public_html/ (do NOT delete the Node Passenger ".htaccess" block created by
     "Setup Node.js App"). Keeping a static "index.html" in public_html/ causes
     Apache to block Express & return 404 on /src/main.jsx and /api/*.

2. Upload & Extract "shankhanaadam-app.zip" into "shankhanaadam-app/":
   - Upload "shankhanaadam-app.zip" into your home folder's "shankhanaadam-app/"
     directory (alongside, NOT inside, public_html/) and click Extract.
   - ".env" is already pre-configured for production (MongoDB Atlas, CORS,
     15-min admin idle timeout). Keep or update it only if credentials change.
   - Ensure "uploads/", "uploads/participants/", "uploads/gallery/", and
     "uploads/certificates/" have permissions 0755.

3. Configure "Setup Node.js App" in cPanel:
   - Node.js version:        20.x (or 18.x+)
   - Application mode:       Production
   - Application root:       shankhanaadam-app
   - Application URL:        shankhanaadham.com (and/or www.shankhanaadham.com)
   - Application startup file: app.cjs

4. Click "Save", click "Run NPM Install" (first time or when dependencies change),
   then click "Restart".

5. MongoDB Atlas Network Access:
   In MongoDB Atlas -> Security -> Network Access, add your hosting server's
   outbound IP address (or 0.0.0.0/0 if your shared hosting IP is dynamic).

6. Verify Live Deployment:
   - Open https://shankhanaadham.com/api/health
     Expected JSON: {"success":true,"status":"ok","dbConnected":true,"environment":"production",...}
   - Open https://shankhanaadham.com/
   - Test registration, confirmation slip PDF + QR pass download, and /admin/login.
`;

async function copyDir(src, dest) {
  await fs.mkdir(dest, { recursive: true });
  const entries = await fs.readdir(src, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      await copyDir(srcPath, destPath);
    } else {
      await fs.copyFile(srcPath, destPath);
    }
  }
}

function buildProductionEnvContent(localEnvPath) {
  if (!fsSync.existsSync(localEnvPath)) {
    return ENV_EXAMPLE_CONTENT;
  }
  const raw = fsSync.readFileSync(localEnvPath, 'utf8');
  const lines = raw.split(/\r?\n/);
  const updated = [];
  let sawNodeEnv = false;
  let sawFrontendUrl = false;

  for (const line of lines) {
    if (/^\s*PORT\s*=/.test(line)) {
      continue;
    } else if (/^\s*NODE_ENV\s*=/.test(line)) {
      updated.push('NODE_ENV=production');
      sawNodeEnv = true;
    } else if (/^\s*FRONTEND_URL\s*=/.test(line)) {
      updated.push(`FRONTEND_URL=${PRODUCTION_ORIGINS}`);
      sawFrontendUrl = true;
    } else {
      updated.push(line);
    }
  }
  if (!sawNodeEnv) updated.push('NODE_ENV=production');
  if (!sawFrontendUrl) updated.push(`FRONTEND_URL=${PRODUCTION_ORIGINS}`);
  return updated.join('\n').replace(/\n*$/, '\n');
}

async function buildDeployPackage() {
  console.log('[Deploy] Cleaning deploy-ready directory...');
  await fs.rm(DEPLOY_DIR, { recursive: true, force: true });
  await fs.mkdir(APP_BUNDLE_DIR, { recursive: true });

  if (!process.argv.includes('--skip-frontend-build')) {
    console.log('[Deploy] Building frontend for Option A (VITE_API_BASE_URL=/api)...');
    execSync('npm run build', {
      cwd: FRONTEND_DIR,
      stdio: 'inherit',
      env: {
        ...process.env,
        VITE_API_BASE_URL: '/api',
      },
    });
  } else {
    console.log('[Deploy] Reusing compiled frontend/dist/ (--skip-frontend-build)...');
  }

  console.log('[Deploy] Packaging deploy-ready/shankhanaadam-app/ ...');
  await copyDir(path.join(BACKEND_DIR, 'src'), path.join(APP_BUNDLE_DIR, 'src'));
  await copyDir(path.join(BACKEND_DIR, 'assets'), path.join(APP_BUNDLE_DIR, 'assets'));
  await copyDir(path.join(FRONTEND_DIR, 'dist'), path.join(APP_BUNDLE_DIR, 'public'));

  for (const file of ['app.cjs', 'package.json', 'package-lock.json']) {
    await fs.copyFile(path.join(BACKEND_DIR, file), path.join(APP_BUNDLE_DIR, file));
  }

  for (const sub of ['participants', 'gallery', 'certificates']) {
    const uploadSubDir = path.join(APP_BUNDLE_DIR, 'uploads', sub);
    await fs.mkdir(uploadSubDir, { recursive: true });
    await fs.writeFile(path.join(uploadSubDir, '.gitkeep'), '', 'utf8');
  }

  const prodEnvText = buildProductionEnvContent(path.join(BACKEND_DIR, '.env'));
  await fs.writeFile(path.join(APP_BUNDLE_DIR, '.env'), prodEnvText, 'utf8');
  await fs.writeFile(
    path.join(APP_BUNDLE_DIR, '.env.production.example'),
    ENV_EXAMPLE_CONTENT,
    'utf8'
  );
  await fs.writeFile(path.join(APP_BUNDLE_DIR, '.htaccess'), NODE_BUNDLE_HTACCESS, 'utf8');
  await fs.writeFile(path.join(APP_BUNDLE_DIR, 'DEPLOY_STEPS.txt'), README_CONTENT, 'utf8');
  await fs.writeFile(path.join(DEPLOY_DIR, 'DEPLOY_STEPS.txt'), README_CONTENT, 'utf8');

  console.log('[Deploy] Creating root-level POSIX .zip archive (shankhanaadam-app.zip)...');
  const pyScript = [
    'import os, sys, zipfile',
    'src, dst = sys.argv[1], sys.argv[2]',
    'with zipfile.ZipFile(dst, "w", zipfile.ZIP_DEFLATED) as zf:',
    '    for root, dirs, files in os.walk(src):',
    '        for fn in files:',
    '            if fn == ".htaccess":',
    '                continue',
    '            full = os.path.join(root, fn)',
    '            rel = os.path.relpath(full, src).replace(os.sep, "/")',
    '            zf.write(full, rel)',
  ].join('\n');
  const pyBin = process.platform === 'win32' ? 'python' : 'python3';
  execFileSync(pyBin, ['-c', pyScript, APP_BUNDLE_DIR, APP_ZIP_PATH], {
    stdio: 'inherit',
  });
  const zipStat = await fs.stat(APP_ZIP_PATH);
  const zipSizeMb = (zipStat.size / (1024 * 1024)).toFixed(2);

  console.log('[Deploy] Building split static frontend for public_html (VITE_API_BASE_URL=https://api.shankhanaadham.com/api)...');
  execSync(`npx vite build --outDir "${SPLIT_FRONTEND_DIR}" --emptyOutDir`, {
    cwd: FRONTEND_DIR,
    stdio: 'inherit',
    env: {
      ...process.env,
      VITE_API_BASE_URL: 'https://api.shankhanaadham.com/api',
    },
  });
  await fs.writeFile(path.join(SPLIT_FRONTEND_DIR, '.htaccess'), SPLIT_FRONTEND_HTACCESS, 'utf8');

  const pySplitScript = [
    'import os, sys, zipfile',
    'src, dst = sys.argv[1], sys.argv[2]',
    'with zipfile.ZipFile(dst, "w", zipfile.ZIP_DEFLATED) as zf:',
    '    for root, dirs, files in os.walk(src):',
    '        for fn in files:',
    '            full = os.path.join(root, fn)',
    '            rel = os.path.relpath(full, src).replace(os.sep, "/")',
    '            zf.write(full, rel)',
  ].join('\n');
  execFileSync(pyBin, ['-c', pySplitScript, SPLIT_FRONTEND_DIR, SPLIT_FRONTEND_ZIP_PATH], {
    stdio: 'inherit',
  });
  const splitZipStat = await fs.stat(SPLIT_FRONTEND_ZIP_PATH);
  const splitZipSizeMb = (splitZipStat.size / (1024 * 1024)).toFixed(2);

  console.log(`[Deploy] Node app folder ready at:\n  ${APP_BUNDLE_DIR}`);
  console.log(`[Deploy] Node app .zip (${zipSizeMb} MB) at:\n  ${APP_ZIP_PATH}`);
  console.log(`[Deploy] Split public_html frontend folder ready at:\n  ${SPLIT_FRONTEND_DIR}`);
  console.log(`[Deploy] Split public_html frontend .zip (${splitZipSizeMb} MB) at:\n  ${SPLIT_FRONTEND_ZIP_PATH}`);
}

buildDeployPackage().catch((err) => {
  console.error('[Deploy] Failed:', err);
  process.exit(1);
});
