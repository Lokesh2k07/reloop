import base64
import json
import os
import random
import secrets
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from db import (
    get_conn,
    get_impact_summary,
    get_pickup,
    get_pickup_raw,
    init_db,
    list_dropoffs,
    list_my_pickups,
    list_pickups,
)
from demo_data import DEMO_TRIAGE_PRESETS, build_sample_dropoffs, build_sample_pickups

ENV_PATH = Path(__file__).resolve().parent / ".env"
load_dotenv(dotenv_path=ENV_PATH)

VALID_CATEGORIES = ["organic", "plastic", "paper", "e-waste", "hazardous", "reusable"]
LOW_CONFIDENCE_THRESHOLD = 0.70
MAX_VERIFY_ATTEMPTS = 5

app = FastAPI(title="ReLoop API", version="0.1.1")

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
    near_drain: bool = False
    photo_data: Optional[str] = None


class MyPickupsRequest(BaseModel):
    creator_tokens: List[str] = Field(default_factory=list)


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
            "ai_failed": False,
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
            "ai_failed": False,
            "mode": "gemini",
            "fallback_reason": None,
        }
    except Exception as exc:
        # Never show a canned demo result for a real photo when AI triage fails
        return {
            "category": None,
            "prep_tip": "",
            "confidence": 0.0,
            "item_label": "",
            "low_confidence": True,
            "ai_failed": True,
            "mode": "ai_failed",
            "fallback_reason": str(exc),
        }


@app.get("/api/pickups")
def get_pickups() -> Dict[str, Any]:
    """Collector/public list — never exposes handover_code."""
    return {"pickups": list_pickups()}


@app.post("/api/pickups/mine")
def get_my_pickups(req: MyPickupsRequest) -> Dict[str, Any]:
    """Returns only pickups created by this device's private creator_tokens, including handover_code."""
    return {"pickups": list_my_pickups(req.creator_tokens)}


@app.get("/api/pickups/{pickup_id}/code")
def get_pickup_code(
    pickup_id: str,
    x_creator_token: Optional[str] = Header(default=None),
) -> Dict[str, Any]:
    raw = get_pickup_raw(pickup_id)
    if not raw:
        raise HTTPException(status_code=404, detail="Pickup not found")
    if not x_creator_token or not raw.get("creator_token") or not secrets.compare_digest(
        x_creator_token, raw["creator_token"]
    ):
        raise HTTPException(status_code=403, detail="Private creator token required")
    return {"pickup_id": pickup_id, "handover_code": raw["handover_code"]}


@app.post("/api/pickups")
def create_pickup(req: CreatePickupRequest) -> Dict[str, Any]:
    cat = req.category.lower().strip()
    if cat not in VALID_CATEGORIES:
        raise HTTPException(status_code=400, detail=f"Invalid category: {req.category}")

    pickup_id = f"PU-{uuid.uuid4().hex[:6].upper()}"
    code = f"{random.randint(1000, 9999)}"
    creator_token = secrets.token_urlsafe(24)
    now = datetime.now(timezone.utc).isoformat()

    with get_conn() as conn:
        conn.execute(
            """
            INSERT INTO pickups (
                id, category, prep_tip, ai_confidence, user_confirmed_category,
                weight_preset, weight_kg, status, lat, lng, handover_code,
                creator_token, failed_verify_attempts, verify_locked,
                photo_data, near_drain, is_sample, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 'Snapped', ?, ?, ?, ?, 0, 0, ?, ?, 0, ?)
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
                creator_token,
                req.photo_data,
                1 if req.near_drain else 0,
                now,
            ),
        )
        conn.commit()

    return {
        "pickup": get_pickup(pickup_id, include_secret_code=True),
        "creator_token": creator_token,
    }


@app.post("/api/pickups/{pickup_id}/claim")
def claim_pickup(pickup_id: str, req: ClaimPickupRequest) -> Dict[str, Any]:
    pickup = get_pickup(pickup_id, include_secret_code=False)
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

    return {"pickup": get_pickup(pickup_id, include_secret_code=False)}


@app.post("/api/pickups/{pickup_id}/verify")
def verify_pickup(pickup_id: str, req: VerifyPickupRequest) -> Dict[str, Any]:
    raw = get_pickup_raw(pickup_id)
    if not raw:
        raise HTTPException(status_code=404, detail="Pickup not found")
    if raw["status"] != "Claimed":
        raise HTTPException(status_code=400, detail="Pickup must be Claimed before verification")
    if raw.get("verify_locked") or int(raw.get("failed_verify_attempts", 0)) >= MAX_VERIFY_ATTEMPTS:
        raise HTTPException(
            status_code=429,
            detail="Verification blocked after 5 wrong codes. Citizen must re-post or contact support.",
        )
    if not req.handover_photo_data:
        raise HTTPException(status_code=400, detail="Handover photo is required")

    if req.code.strip() != raw["handover_code"]:
        attempts = int(raw.get("failed_verify_attempts", 0)) + 1
        locked = 1 if attempts >= MAX_VERIFY_ATTEMPTS else 0
        with get_conn() as conn:
            conn.execute(
                """
                UPDATE pickups
                SET failed_verify_attempts = ?, verify_locked = ?
                WHERE id = ?
                """,
                (attempts, locked, pickup_id),
            )
            conn.commit()
        if locked:
            raise HTTPException(
                status_code=429,
                detail="Verification blocked after 5 wrong codes.",
            )
        remaining = MAX_VERIFY_ATTEMPTS - attempts
        raise HTTPException(
            status_code=400,
            detail=f"Incorrect 4-digit handover code ({remaining} attempts left).",
        )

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
        "pickup": get_pickup(pickup_id, include_secret_code=False),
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
                    creator_token, failed_verify_attempts, verify_locked,
                    photo_data, handover_photo_data, collector_name, near_drain, is_sample,
                    created_at, claimed_at, verified_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 0, 0, ?, ?, ?, ?, 1, ?, ?, ?)
                """,
                (
                    p["id"], p["category"], p["prep_tip"], p["ai_confidence"],
                    p["user_confirmed_category"], p["weight_preset"], p["weight_kg"],
                    p["status"], p["lat"], p["lng"], p["handover_code"],
                    p["photo_data"], p["handover_photo_data"], p["collector_name"],
                    p.get("near_drain", 0),
                    p["created_at"], p["claimed_at"], p["verified_at"],
                ),
            )
        conn.commit()

    return {
        "pickups": list_pickups(),
        "dropoffs": list_dropoffs(),
    }
