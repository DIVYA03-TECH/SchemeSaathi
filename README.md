# SchemeSaathi — India Schemes & Internships Intelligence Portal

**SchemeSaathi** is a full-stack civic-tech platform that helps Indian citizens, students, and job seekers discover verified **Central and State government schemes, scholarships, internships, and apprenticeships** tailored to their profile—with rule-based eligibility matching, official portal links, Google Sign-In, and a grounded multilingual assistant.

---

## Features

- **200+ Curated Official Records**
  - **10 Citizen Welfare Categories** (22+ verified schemes each):
    *Farmers & Agriculture, Healthcare & Medical Benefits, Women & Child Welfare, Senior Citizens, Employment & Skill Development, Housing & Basic Needs, Business & Entrepreneurship, Rural Development, Disability Support, and Social Security & Financial Assistance.*
  - **Dedicated Opportunity Tracks:** Scholarships, Internships, and Apprenticeships (e.g., NSP, PMIS, NITI Aayog, AICTE, NAPS, NATS 2.0, Railways, DRDO).
  - Covers Central and State schemes (including Madhya Pradesh) with **Active, Closed, Merged, and Historical** status tracking.
- **Interactive Category & Search Pages**
  - Dedicated pages (`/categories`, `/category/:slug`) with within-category search, Central/State and state-specific filters, eligibility and status filters, relevance/latest sorting, pagination, and Load More controls.
- **Deterministic Eligibility Engine**
  - Evaluates age, state/district, gender, occupation, farmer status, qualification, CGPA, annual family income, social category, disability status, skills, and interests.
  - Classifies listings as **Eligible**, **Possibly Eligible**, or **Not Eligible** with match scores and missing-requirement breakdowns. *(Eligibility decisions are rule-based, never AI-guessed.)*
- **Actionable Scheme Detail Pages**
  - Displays objectives, target beneficiaries, benefits, important dates, status badges, step-by-step application guides, interactive document readiness checklists, deadline reminders (`.ics` export), WhatsApp sharing, print/PDF export, save & compare (up to 3 schemes), and direct official portal links.
- **Multilingual UI (8 Indian Languages)**
  - English, Hindi, Marathi, Bengali, Tamil, Telugu, Gujarati, and Punjabi via `i18next`.
- **Saathi Grounded AI Assistant (RAG)**
  - Answers questions strictly from indexed official scheme content with source citations.
  - Built-in safety guardrails against prompt injection, PII/Aadhaar/OTP sharing, and medical/legal/financial advice, plus rate limiting and user feedback collection.
- **Authentication & Profile Sync**
  - **Google Sign-In** (Firebase Authentication with server-side RS256 ID token verification) and email/password accounts (`scrypt` salted hashing).
  - Syncs user eligibility profiles and saved schemes across sessions.
- **Admin Dashboard (`/admin`)**
  - Manage official sources, trigger manual/scheduled ingestion syncs, verify and review opportunities, inspect audit logs, and monitor assistant analytics/feedback.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, TypeScript, Vite 8, React Router 7, Tailwind CSS 4, Radix UI, Lucide Icons, Motion (`motion/react`), Sonner, `i18next` |
| **Backend** | Node.js, Express 4, TypeScript (`tsx`), background scheduler, `unpdf` |
| **Auth** | Firebase Authentication (Google Sign-In with server-side RS256 cert verification) + custom in-memory Bearer sessions + `scrypt` password hashing |
| **AI & RAG** | `@google/genai` (server-side only): `gemini-embedding-2` (embeddings) & `gemini-4-hydrogen` (grounded Q&A and structured extraction) |
| **Storage** | Atomic local JSON stores under `.data/` (opportunities, sources, audit logs, users, RAG index, assistant analytics) |
| **Optional Backend (`/backend`)** | Python FastAPI, Uvicorn, Pydantic, SQLAlchemy 2.0, PostgreSQL (`psycopg` + `pgvector`), Alembic, BeautifulSoup4/lxml, Playwright, PyMuPDF |

---

## Project Structure

```text
.
├── server.ts                    # Main Express + Vite dev/prod server entry point
├── server/
│   ├── apiApp.ts                # REST API routes (opportunities, auth, assistant, admin)
│   ├── officialCatalog.ts       # Curated catalog seeding & multi-category enrichment
│   ├── data/                    # Verified welfare scheme modules (10 categories)
│   ├── officialIngestion.ts     # SSRF-safe public portal & PDF ingestion pipeline
│   ├── eligibilityEngine.ts     # Rule-based eligibility scoring & classification
│   ├── saathiRag.ts             # RAG indexing, retrieval, grounded generation & feedback
│   ├── saathiSafety.ts          # Safety filters, PII checks & sliding-window rate limiter
│   ├── firebaseTokenVerifier.ts # Server-side Firebase RS256 ID token verification
│   ├── userAuth.ts              # User accounts, Google linking & profile persistence
│   ├── adminAuth.ts             # Admin auth & one-time passcode bootstrap
│   ├── scheduler.ts             # Periodic source sync & deadline expiry scheduler
│   └── store.ts                 # Atomic JSON store & audit log helpers
├── src/
│   ├── App.tsx                  # Client routing & auth/onboarding guards
│   ├── pages/                   # Home, Categories, CategoryDetail, Profile, Recommendations,
│   │                            # OpportunityDetail, Saved, Login, AdminDashboard
│   ├── components/              # Header, Footer, ChatHelper, Home motifs, UI primitives
│   ├── context/                 # PortalContext & ThemeContext
│   ├── services/                # API & auth clients
│   ├── lib/firebase.ts          # Client Firebase Auth helper (Google Sign-In popup)
│   ├── i18n/                    # 8-language locale bundles
│   └── types/                   # Shared TypeScript interfaces & category metadata
├── scripts/reindex-rag.ts       # CLI script to rebuild the RAG vector index
├── backend/                     # Optional standalone FastAPI + PostgreSQL/pgvector backend
├── firebase-applet-config.json  # Firebase Web SDK configuration (required for Google Sign-In)
├── .env.example                 # Environment variable template
└── package.json
```

---

## Getting Started

### Prerequisites
- **Node.js 18+** (or Bun)
- A **Gemini API Key** (for AI assistant answers and source extraction)
- A **Firebase project** with Google Sign-In enabled (if using Google Login locally)

### 1. Clone & Install
```bash
git clone <your-repo-url>
cd <repo-folder>
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your values:
```bash
cp .env.example .env
```

```env
GEMINI_API_KEY="your_gemini_api_key"
APP_URL="http://localhost:3000"
ADMIN_API_KEY=""          # Optional; leave empty to use one-time setup in /admin
VITE_API_BASE_URL=""      # Optional; only needed if pointing frontend to FastAPI backend
```

*(For Google Sign-In, place your Firebase web config in `firebase-applet-config.json` at the project root.)*

### 3. Run in Development
```bash
npm run dev
```
The server seeds the verified official catalog into `.data/`, starts the background scheduler, mounts Vite middleware, and listens on `http://localhost:3000`.

### 4. Build & Run for Production
```bash
npm run build
npm start
```

---

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Express + Vite development server on port `3000` |
| `npm start` | Run the server via `tsx server.ts` |
| `npm run build` | Build the frontend bundle into `dist/` |
| `npm run preview` | Preview the built frontend with Vite |
| `npm run lint` | Run TypeScript type-checking (`tsc --noEmit`) |
| `npm run reindex:rag` | Rebuild the Saathi AI RAG knowledge base index |

---

## Optional Python Backend (`/backend`)

An optional FastAPI + PostgreSQL (`pgvector`) backend is included under `backend/`. See `backend/README.md` for Alembic migration and Uvicorn setup instructions, then set `FASTAPI_URL` (server) or `VITE_API_BASE_URL` (client) to connect to it.

---

## Security & Trust Notes

- **API keys stay server-side:** Gemini API calls and source ingestion run exclusively on the Express backend.
- **Verified authentication:** Google Sign-In tokens are cryptographically verified on the server against Google's public x509 certificates; passwords use per-user salted `scrypt` hashing.
- **Session safety:** User Bearer tokens are held in memory rather than `localStorage`, and auth/assistant routes enforce sliding-window rate limits.
- **Official links & disclaimer:** SchemeSaathi is an independent discovery tool linking to official government portals. Always verify final eligibility, deadlines, and submissions directly on the official `.gov.in` / `.nic.in` website.

---

## License

Add your chosen license (e.g., MIT) here.
