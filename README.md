# ReLoop — Living City Waste Loop (SDG 13)

**ReLoop** is a zero-hardware, mobile-first web app that turns a phone photo of household waste into a verified pickup by a nearby recycler, composter, or NGO—aligned with **SDG 13: Climate Action**.

## Core Loop
`Snap -> AI Triage -> Confirm -> Post Pickup -> Collector Claims -> Two-Key Handover Verified -> Impact Updates`

## Key Features
- **Snap-to-Action**: Photo resized to max `1024 px` -> backend Gemini Vision triage returns category, preparation tip, and confidence. Low-confidence or failed AI triage never guesses silently—the user chooses the category.
- **Demo Mode**: Bundled sample photos and cached triage results so the app works offline or without an API key.
- **Circular Map**: Leaflet + OpenStreetMap showing pickups and nearby drop-off points (`Sample Data`), matched by accepted material and Haversine distance.
- **Rot Clock**: Organic pickups show a live **pickup-priority timer** (explicitly labelled as a priority timer, not a methane measurement).
- **Drain Guard**: Flagging waste near a drain jumps the collector queue and marks a **Flood-Risk Hotspot**.
- **Two-Key Handover**: Citizen holds a private `creator_token` + 4-digit code/QR; Collector scans QR (or enters code) + adds a handover photo. Blocked after 5 wrong code attempts.
- **Impact Dashboard**: Counts only `Verified` handovers. Tapping any number shows the exact formula, EPA factor, landfill baseline, assumptions, and source link.
- **Accessibility**: Icon-first, large tap targets, colour + text labels, and Read-Aloud in **English, Hindi, and Telugu** with automatic on-screen text fallback.

---

## Setup Steps

### 1. Backend (FastAPI + SQLite)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
```
Open `backend/.env` and optionally add your Gemini API key (`GEMINI_API_KEY=...`). Leave it blank to use **Demo Mode** (`GEMINI_MODEL=gemini-3.5-flash-lite`).

Start the backend:
```powershell
uvicorn main:app --host 127.0.0.1 --port 8000
```

### 2. Frontend (React + Vite + Tailwind + Leaflet)
```powershell
cd frontend
npm install
npm run dev
```
Open `http://127.0.0.1:5173/` in a mobile browser or DevTools mobile view (`390×844`).

---

## Documentation & Hackathon Deliverables
- [Architecture & Dual-Role Data-Flow Diagrams](docs/architecture_and_dataflow.md)
- [One-Page Impact Assessment (Per 1,000 Users)](docs/impact_assessment.md)
- [3-Minute Demo Script](docs/demo_script.md)
- [Sourced Emission Factors JSON](backend/emission_factors.json)
