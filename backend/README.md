# India Schemes & Internships Intelligence Portal — Backend

FastAPI + PostgreSQL (SQLAlchemy 2.0 + psycopg + Alembic) backend.

## Local Setup (Windows PowerShell)

1. Navigate to the `backend` directory and activate your virtual environment:
   ```powershell
   cd backend
   .\venv\Scripts\Activate.ps1
   ```
2. Install updated dependencies (includes `alembic`):
   ```powershell
   pip install -r requirements.txt
   ```
3. Configure `DATABASE_URL` in `backend/.env` (never commit `.env`):
   ```env
   DATABASE_URL="postgresql+psycopg://isip_user:YOUR_STRONG_PASSWORD@localhost:5432/india_opportunity_db"
   ```
4. Generate and apply Alembic database migrations:
   ```powershell
   alembic revision --autogenerate -m "create initial tables"
   alembic upgrade head
   ```
5. Start the Uvicorn server:
   ```powershell
   uvicorn app.main:app --reload --port 8000
   ```

## Swagger UI & Health Check

- Swagger UI: `http://127.0.0.1:8000/docs`
- Health Check: `GET http://127.0.0.1:8000/api/health` (confirms `"database": "connected"`)
