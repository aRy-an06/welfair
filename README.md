# WelFair – AI-Powered Government Welfare Discovery and Application Readiness Platform

WelFair is a mobile-first, installable Progressive Web Application (PWA) designed to help Indian citizens discover government welfare schemes, check deterministic eligibility, prepare required documents locally, and follow personalized step-by-step application roadmaps.

## Architecture

- **Frontend (`frontend/`)**: React, TypeScript, Vite, Tailwind CSS, Dexie.js (IndexedDB), Tesseract.js (browser OCR), Workbox PWA (`vite-plugin-pwa`), deployed on **Vercel**.
- **Backend (`backend/`)**: Python, FastAPI, Pydantic, SQLAlchemy, Alembic migrations, deployed on **Render**.
- **Database**: **Supabase PostgreSQL** in production (`DATABASE_URL`), SQLite for local development.

## Local Development

### 1. Backend (FastAPI + SQLite)

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

Health check: `http://127.0.0.1:8000/health` · API docs: `http://127.0.0.1:8000/docs`.

### 2. Frontend (React + Vite + PWA)

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

## Running Tests & Production Build

```powershell
# Backend tests
cd backend
.\.venv\Scripts\python.exe -m pytest -v

# Frontend unit tests & production PWA build
cd frontend
npm test
npm run build
```

## Production Deployment (Supabase + Render + Vercel)

### 1. Supabase PostgreSQL
1. Create a free Supabase project and copy the **Session Pooler / Transaction Pooler PostgreSQL URI** (`postgresql://...`).
2. Never expose Supabase service-role keys or database credentials in `VITE_*` variables.

### 2. Render Backend (`render.yaml`)
1. Connect this GitHub repository in Render (**New -> Blueprint** or **Web Service** with root directory `backend`).
2. Build Command: `pip install -r requirements.txt`
3. Start Command: `alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port $PORT`
4. Health Check Path: `/health`
5. Set environment variables (see `backend/.env.example`):
   - `APP_ENV=production`
   - `DATABASE_URL=<your Supabase PostgreSQL connection string>`
   - `ALLOWED_ORIGINS=https://<your-vercel-domain>.vercel.app`

### 3. Vercel Frontend (`frontend/vercel.json`)
1. Import this GitHub repository in Vercel with Root Directory set to `frontend`.
2. Build Command: `npm run build` · Output Directory: `dist`.
3. Set environment variable (see `frontend/.env.example`):
   - `VITE_API_BASE_URL=https://<your-render-service>.onrender.com`
4. After Vercel deploys, copy the final `https://...vercel.app` URL into Render's `ALLOWED_ORIGINS` and redeploy/restart Render.
