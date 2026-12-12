# Shankha Naadam – National Conch Festival 2027 (MERN Full-Stack)

Full-stack web portal for **Shankha Naadam – National Conch Festival 2027** (05–06 January 2027, Srisailam, Andhra Pradesh, India), cleanly segregated into independent **`frontend/`** and **`backend/`** applications.

---

## 1. Project Structure

```text
Shankanaadham/
├── frontend/                   # React + Vite + Tailwind CSS application
│   ├── public/                 # Static public assets (favicon)
│   ├── src/
│   │   ├── components/         # Navbar, Footer, HeroSection, ShankhaBlowingAnimation, etc.
│   │   ├── data/               # Modular per-page data files
│   │   ├── pages/              # Public pages + AdminLoginPage & AdminDashboardPage
│   │   ├── services/api.js     # Centralized backend REST client
│   │   └── styles/index.css
│   ├── BackgroundImage.jpeg
│   ├── srisaila_logo.png
│   ├── index.html
│   └── package.json
│
├── backend/                    # Node.js + Express + MongoDB REST API
│   ├── assets/                 # Official devotional PDF assets (srisaila_logo.png)
│   ├── src/
│   │   ├── config/             # env, MongoDB, Cloudinary
│   │   ├── controllers/        # Registration, Admin Auth, Filters, Operations
│   │   ├── middleware/         # Auth, Multer upload + magic-byte checks, Rate limiters, Errors
│   │   ├── models/             # 9 Mongoose schemas (Participant, Counter, Admin, Event, etc.)
│   │   ├── routes/             # publicRoutes & adminRoutes
│   │   ├── scripts/seed.js     # Idempotent initial Event & Super Admin seed
│   │   ├── services/           # ID generator, Storage, PDFKit A4 generator
│   │   └── utils/              # Zod validation, crypto/HMAC tokens, audit logger
│   ├── tests/                  # Automated integration test suite
│   ├── uploads/                # Private participant photos & public gallery media (local mode)
│   └── package.json
│
├── DATA/                       # Reference official documents
├── .env.example                # Environment template
└── package.json                # Root orchestrator scripts
```

---

## 2. Environment Configuration

1. Copy `.env.example` to `backend/.env` and update values for your environment:
   ```env
   PORT=5000
   NODE_ENV=development
   FRONTEND_URL=http://localhost:5173
   MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/shankha_naadam_2027
   JWT_SECRET=<at-least-32-character-random-secret>
   JWT_EXPIRES_IN=8h
   AADHAAR_PEPPER=<random-secret-pepper>
   PDF_TOKEN_SECRET=<random-secret-for-pdf-tokens>
   SEED_ADMIN_NAME=Festival Super Admin
   SEED_ADMIN_EMAIL=admin@shankhanaadam2027.org
   SEED_ADMIN_PASSWORD=<strong-initial-password>
   ```
   *(Optional)* Add `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` for cloud media storage; otherwise uploaded media is stored securely under `backend/uploads/`.
2. Set `frontend/.env` to point to your backend API:
   ```env
   VITE_API_BASE_URL=http://localhost:5000/api
   ```

---

## 3. Installation & Setup

```bash
# Install both frontend and backend dependencies
npm run install:all

# Seed initial Event (SN27) and Super Admin account
npm run seed
```

---

## 4. Running Locally

Start backend and frontend in separate terminals:

```bash
# Terminal 1: Start Express API (http://localhost:5000)
npm run dev:backend

# Terminal 2: Start Vite React app (http://localhost:5173)
npm run dev:frontend
```

---

## 5. Testing & Building

```bash
# Run automated backend integration tests (uses isolated test DB)
npm run test:api

# Build production frontend bundle (outputs to frontend/dist)
npm run build:frontend
```

---

## 6. Key API Endpoints

### Public Endpoints
- `GET /api/health` — Server and MongoDB status
- `POST /api/participants/register` — Multipart registration + photo upload + atomic `SN27-00001` ID generation
- `GET /api/participants/:id/registration-pdf?token=...` — A4 devotional confirmation PDF download (token or admin JWT required)
- `GET /api/events/current`, `GET /api/events` — Event metadata
- `GET /api/announcements` — Published announcements
- `GET /api/gallery` — Published gallery media (`?year=2027&category=...`)
- `POST /api/queries` — Submit participant inquiry (`QRY27-XXXXX`)

### Admin Endpoints (JWT Required)
- `POST /api/admin/auth/login` | `POST /api/admin/auth/logout` | `GET /api/admin/auth/me`
- `GET /api/admin/dashboard` | `GET /api/admin/reports` | `GET /api/admin/reports/export`
- `GET /api/admin/participants` — Supports all 8 filters (`gender`, `exactAge`/`minAge`/`maxAge`, `physicallyFit`, `ownRisk`, `state`, `district`, `exactExperience`/`minExperience`/`maxExperience`, `participantId`) + `search`, `page`, `limit`, `sortBy`, `sortOrder`
- `GET /api/admin/participants/export` — Filtered CSV export (Excel-compatible)
- `GET /api/admin/participants/:id` | `GET /api/admin/participants/unique/:participantId` | `GET /api/admin/participants/:id/photo` | `PATCH /api/admin/participants/:id`
- `GET /api/admin/attendance` | `POST /api/admin/attendance` | `PATCH /api/admin/attendance/:id`
- `GET /api/admin/queries` | `GET /api/admin/queries/:id` | `PATCH /api/admin/queries/:id/status` | `POST /api/admin/queries/:id/reply`
- `GET /api/admin/gallery` | `POST /api/admin/gallery` | `PATCH /api/admin/gallery/:id` | `DELETE /api/admin/gallery/:id`
- `GET /api/admin/announcements` | `POST /api/admin/announcements` | `PATCH /api/admin/announcements/:id` | `DELETE /api/admin/announcements/:id`
- `GET /api/admin/events` | `POST /api/admin/events` | `PATCH /api/admin/events/:id`
