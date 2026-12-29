import base64
import json
import os
import random
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Optional

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from db import get_conn, get_impact_summary, get_pickup, init_db, list_dropoffs, list_pickups
from demo_data import DEMO_TRIAGE_PRESETS, build_sample_dropoffs, build_sample_pickups

ENV_PATH = Path(__file__).resolve().parent / ".env"
load_dotenv(dotenv_path=ENV_PATH)

VALID_CATEGORIES = ["organic", "plastic", "paper", "e-waste", "hazardous", "reusable"]
LOW_CONFIDENCE_THRESHOLD = 0.70

app = FastAPI(title="ReLoop API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup() -> None:
    init_db()


class TriageRequest(BaseModel):
    image_base64: Optional[str] = None
    demo_preset: Optional[str] = None
    force_demo: bool = False


class CreatePickupRequest(BaseModel):
    category: str
    prep_tip: str
    ai_confidence: float = Field(ge=0.0, le=1.0)
    user_confirmed_category: bool = True
    weight_preset: str
    weight_kg: float = Field(gt=0.0, le=500.0)
    lat: float
    lng: float
    photo_data: Optional[str] = None


class ClaimPickupRequest(BaseModel):
    collector_name: str = "Community Collector"


class VerifyPickupRequest(BaseModel):
    code: str
    handover_photo_data: str


class SeedRequest(BaseModel):
    lat: float
    lng: float


def _parse_data_url(data_url: str) -> tuple[str, str]:
    if "," in data_url and data_url.startswith("data:"):
        header, b64 = data_url.split(",", 1)
        mime = header.split(";")[0].replace("data:", "") or "image/jpeg"
        return mime, b64
    return "image/jpeg", data_url


async def _call_gemini_vision(image_base64: str) -> Dict[str, Any]:
    load_dotenv(dotenv_path=ENV_PATH, override=True)
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    model = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip() or "gemini-3.5-flash-lite"

    if not api_key:
        raise RuntimeError("GEMINI_API_KEY is not set in backend/.env")

    mime_type, raw_b64 = _parse_data_url(image_base64)
    # Validate base64
    base64.b64decode(raw_b64, validate=False)

    prompt = (
        "You are a waste triage assistant for a circular economy pickup app. "
        "Classify the waste in this photo into exactly one of these categories: "
        "organic, plastic, paper, e-waste, hazardous, reusable. "
        "Return strict JSON with keys: "
        "category (string), prep_tip (one short actionable sentence, max 16 words), "
        "confidence (float 0.0 to 1.0), item_label (short 3-6 word description). "
        "If the image is unclear or mixed, set confidence below 0.65."
    )

    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
    payload = {
        "contents": [
            {
                "parts": [
                    {"text": prompt},
                    {"inline_data": {"mime_type": mime_type, "data": raw_b64}},
                ]
            }
        ],
        "generationConfig": {
            "responseMimeType": "application/json",
            "temperature": 0.2,
        },
    }

    async with httpx.AsyncClient(timeout=20.0) as client:
        resp = await client.post(url, json=payload)
        resp.raise_for_status()
        data = resp.json()

    text = data["candidates"][0]["content"]["parts"][0]["text"]
    parsed = json.loads(text)
    cat = str(parsed.get("category", "")).lower().strip()
    if cat not in VALID_CATEGORIES:
        cat = "reusable"
        parsed["confidence"] = min(float(parsed.get("confidence", 0.5)), 0.55)

    return {
        "category": cat,
        "prep_tip": str(parsed.get("prep_tip", "Keep dry and separate from mixed trash.")),
        "confidence": round(float(parsed.get("confidence", 0.75)), 2),
        "item_label": str(parsed.get("item_label", "Waste item")),
        "model_used": model,
    }


@app.get("/api/health")
def health() -> Dict[str, Any]:
    load_dotenv(dotenv_path=ENV_PATH, override=True)
    has_key = bool(os.getenv("GEMINI_API_KEY", "").strip())
    return {
        "status": "ok",
        "gemini_configured": has_key,
        "gemini_model": os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite"),
    }


@app.post("/api/triage")
async def triage_waste(req: TriageRequest) -> Dict[str, Any]:
    if req.force_demo or req.demo_preset:
        preset_key = req.demo_preset if req.demo_preset in DEMO_TRIAGE_PRESETS else "plastic"
        preset = DEMO_TRIAGE_PRESETS[preset_key]
        conf = float(preset["confidence"])
        return {
            **preset,
            "low_confidence": conf < LOW_CONFIDENCE_THRESHOLD,
            "mode": "demo",
            "fallback_reason": None,
        }

    if not req.image_base64:
        raise HTTPException(status_code=400, detail="Provide image_base64 or demo_preset.")

    try:
        result = await _call_gemini_vision(req.image_base64)
        conf = float(result["confidence"])
        return {
            **result,
            "low_confidence": conf < LOW_CONFIDENCE_THRESHOLD,
            "mode": "gemini",
            "fallback_reason": None,
        }
    except Exception as exc:
        # Safe Demo Mode fallback if key missing or API fails
        fallback = DEMO_TRIAGE_PRESETS["reusable"]
        return {
            **fallback,
            "low_confidence": True,
            "mode": "demo_fallback",
            "fallback_reason": str(exc),
        }


@app.get("/api/pickups")
def get_pickups() -> Dict[str, Any]:
    return {"pickups": list_pickups()}


@app.post("/api/pickups")
def create_pickup(req: CreatePickupRequest) -> Dict[str, Any]:
    cat = req.category.lower().strip()
    if cat not in VALID_CATEGORIES:
        raise HTTPException(status_code=400, detail=f"Invalid category: {req.category}")

    pickup_id = f"PU-{uuid.uuid4().hex[:6].upper()}"
    code = f"{random.randint(1000, 9999)}"
    now = datetime.now(timezone.utc).isoformat()

    with get_conn() as conn:
        conn.execute(
            """
            INSERT INTO pickups (
                id, category, prep_tip, ai_confidence, user_confirmed_category,
                weight_preset, weight_kg, status, lat, lng, handover_code,
                photo_data, is_sample, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 'Snapped', ?, ?, ?, ?, 0, ?)
            """,
            (
                pickup_id,
                cat,
                req.prep_tip.strip(),
                req.ai_confidence,
                1 if req.user_confirmed_category else 0,
                req.weight_preset,
                round(req.weight_kg, 2),
                req.lat,
                req.lng,
                code,
                req.photo_data,
                now,
            ),
        )
        conn.commit()

    return {"pickup": get_pickup(pickup_id)}


@app.post("/api/pickups/{pickup_id}/claim")
def claim_pickup(pickup_id: str, req: ClaimPickupRequest) -> Dict[str, Any]:
    pickup = get_pickup(pickup_id)
    if not pickup:
        raise HTTPException(status_code=404, detail="Pickup not found")
    if pickup["status"] != "Snapped":
        raise HTTPException(status_code=400, detail=f"Pickup is already {pickup['status']}")

    now = datetime.now(timezone.utc).isoformat()
    with get_conn() as conn:
        conn.execute(
            """
            UPDATE pickups
            SET status = 'Claimed', collector_name = ?, claimed_at = ?
            WHERE id = ?
            """,
            (req.collector_name.strip() or "Community Collector", now, pickup_id),
        )
        conn.commit()

    return {"pickup": get_pickup(pickup_id)}


@app.post("/api/pickups/{pickup_id}/verify")
def verify_pickup(pickup_id: str, req: VerifyPickupRequest) -> Dict[str, Any]:
    pickup = get_pickup(pickup_id)
    if not pickup:
        raise HTTPException(status_code=404, detail="Pickup not found")
    if pickup["status"] != "Claimed":
        raise HTTPException(status_code=400, detail="Pickup must be Claimed before verification")
    if req.code.strip() != pickup["handover_code"]:
        raise HTTPException(status_code=400, detail="Incorrect 4-digit handover code")
    if not req.handover_photo_data:
        raise HTTPException(status_code=400, detail="Handover photo is required")

    now = datetime.now(timezone.utc).isoformat()
    with get_conn() as conn:
        conn.execute(
            """
            UPDATE pickups
            SET status = 'Verified', handover_photo_data = ?, verified_at = ?
            WHERE id = ?
            """,
            (req.handover_photo_data, now, pickup_id),
        )
        conn.commit()

    return {
        "pickup": get_pickup(pickup_id),
        "impact": get_impact_summary(),
    }


@app.get("/api/dropoffs")
def get_dropoffs() -> Dict[str, Any]:
    return {"dropoffs": list_dropoffs()}


@app.get("/api/impact")
def get_impact() -> Dict[str, Any]:
    return get_impact_summary()


@app.post("/api/seed")
def seed_location_data(req: SeedRequest) -> Dict[str, Any]:
    dropoffs = build_sample_dropoffs(req.lat, req.lng)
    pickups = build_sample_pickups(req.lat, req.lng)

    with get_conn() as conn:
        # Refresh sample dropoffs and sample pickups around the chosen point
        conn.execute("DELETE FROM dropoff_points WHERE is_sample = 1")
        conn.execute("DELETE FROM pickups WHERE is_sample = 1")

        for d in dropoffs:
            conn.execute(
                """
                INSERT INTO dropoff_points (id, name, kind, accepted_materials, lat, lng, is_sample)
                VALUES (?, ?, ?, ?, ?, ?, 1)
                """,
                (d["id"], d["name"], d["kind"], d["accepted_materials"], d["lat"], d["lng"]),
            )
        for p in pickups:
            conn.execute(
                """
                INSERT INTO pickups (
                    id, category, prep_tip, ai_confidence, user_confirmed_category,
                    weight_preset, weight_kg, status, lat, lng, handover_code,
                    photo_data, handover_photo_data, collector_name, is_sample,
                    created_at, claimed_at, verified_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)
                """,
                (
                    p["id"], p["category"], p["prep_tip"], p["ai_confidence"],
                    p["user_confirmed_category"], p["weight_preset"], p["weight_kg"],
                    p["status"], p["lat"], p["lng"], p["handover_code"],
                    p["photo_data"], p["handover_photo_data"], p["collector_name"],
                    p["created_at"], p["claimed_at"], p["verified_at"],
                ),
            )
        conn.commit()

    return {
        "pickups": list_pickups(),
        "dropoffs": list_dropoffs(),
    }
