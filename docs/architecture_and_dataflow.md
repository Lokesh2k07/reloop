# ReLoop — System Architecture & Data-Flow Diagrams

## 1. System Architecture

```mermaid
flowchart LR
    Phone["Mobile Browser (React + Vite + Tailwind + Leaflet)"]
    Speech["Web Speech API (EN / HI / TE + Text Fallback)"]
    QR["QRCodeSVG & html5-qrcode"]
    API["FastAPI Backend (127.0.0.1:8000)"]
    DB[("SQLite (reloop.db)")]
    Factors["emission_factors.json (EPA Table 9)"]
    Gemini["Gemini Vision API (Key in backend/.env)"]
    Demo["Demo Mode Cached Triage"]

    Phone <--> Speech
    Phone <--> QR
    Phone <-->|"REST JSON (/api/*, 5s poll)"| API
    API <--> DB
    API --> Factors
    API -->|"Image <= 1024px"| Gemini
    API -->|"If Demo / No Key"| Demo
```

---

## 2. Dual-Role Data-Flow Diagram (Citizen & Collector/Admin)

```mermaid
sequenceDiagram
    participant C as Citizen Device
    participant B as FastAPI + SQLite
    participant G as Gemini Vision (Backend)
    participant K as Collector / Admin Device

    Note over C,K: Step 0: Geolocation or Map Tap -> POST /api/seed (Sample Data around center)

    C->>C: Snap photo (resized <= 1024px) or pick Demo Sample
    C->>B: POST /api/triage
    alt Real Photo
        B->>G: Classify waste + prep tip + confidence
        alt AI succeeds
            G-->>B: {category, prep_tip, confidence}
        else AI fails
            B-->>C: {ai_failed: true, category: null} (User chooses manually)
        end
    else Demo Mode
        B-->>C: Cached preset
    end

    C->>B: POST /api/pickups (category, weight, near_drain)
    B-->>C: {pickup, creator_token, handover_code} (stored in localStorage)

    Note over K,B: Collector polls GET /api/pickups (handover_code NEVER returned)
    K->>B: POST /api/pickups/{id}/claim
    B-->>K: status = "Claimed"

    C->>K: Shows QR (RELOOP:id:code) or 4-digit code
    K->>B: POST /api/pickups/{id}/verify (code + handover_photo <= 1024px)
    alt 5 wrong codes
        B-->>K: HTTP 429 Verification Locked
    else Code matches + photo present
        B-->>K: status = "Verified" + updated Impact
        B-->>C: 5s poll updates Citizen card to "Verified" + Green Credits
    end
```
