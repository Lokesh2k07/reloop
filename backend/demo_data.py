import json
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List

DEMO_TRIAGE_PRESETS: Dict[str, Dict[str, Any]] = {
    "organic": {
        "category": "organic",
        "prep_tip": "Drain excess liquid and keep free of plastic wrappers.",
        "confidence": 0.92,
        "item_label": "Kitchen vegetable & fruit scraps",
    },
    "plastic": {
        "category": "plastic",
        "prep_tip": "Rinse quickly, crush bottles flat, and keep caps on.",
        "confidence": 0.89,
        "item_label": "PET bottles & clean plastic containers",
    },
    "paper": {
        "category": "paper",
        "prep_tip": "Flatten cardboard boxes and keep dry away from food grease.",
        "confidence": 0.91,
        "item_label": "Flattened cardboard & dry paper",
    },
    "e-waste": {
        "category": "e-waste",
        "prep_tip": "Keep cables bundled; do not crush or open batteries.",
        "confidence": 0.87,
        "item_label": "Old phone charger & small electronics",
    },
    "hazardous": {
        "category": "hazardous",
        "prep_tip": "Tape battery terminals and store upright in a sealed bag.",
        "confidence": 0.84,
        "item_label": "Used dry-cell batteries & household chemical tin",
    },
    "reusable": {
        "category": "reusable",
        "prep_tip": "Wipe clean and pack fragile jars upright for reuse.",
        "confidence": 0.54,  # Intentionally low confidence to showcase manual confirm!
        "item_label": "Mixed glass jars & clean household items",
    },
}


def build_sample_dropoffs(lat: float, lng: float) -> List[Dict[str, Any]]:
    return [
        {
            "id": "DO-SAMPLE-1",
            "name": "Sample Data: Community Compost Pit",
            "kind": "Composter",
            "accepted_materials": json.dumps(["organic"]),
            "lat": round(lat + 0.0042, 6),
            "lng": round(lng + 0.0038, 6),
            "is_sample": 1,
        },
        {
            "id": "DO-SAMPLE-2",
            "name": "Sample Data: Neighborhood Dry-Waste Recycler",
            "kind": "Recycler",
            "accepted_materials": json.dumps(["plastic", "paper", "reusable"]),
            "lat": round(lat - 0.0036, 6),
            "lng": round(lng + 0.0049, 6),
            "is_sample": 1,
        },
        {
            "id": "DO-SAMPLE-3",
            "name": "Sample Data: Civic E-Waste & Safe Drop NGO",
            "kind": "NGO",
            "accepted_materials": json.dumps(["e-waste", "hazardous", "reusable"]),
            "lat": round(lat + 0.0028, 6),
            "lng": round(lng - 0.0051, 6),
            "is_sample": 1,
        },
    ]


def build_sample_pickups(lat: float, lng: float) -> List[Dict[str, Any]]:
    now = datetime.now(timezone.utc)
    return [
        {
            "id": "PU-SAMPLE-101",
            "category": "plastic",
            "prep_tip": "Sample Data: Rinsed PET bottles, crushed flat.",
            "ai_confidence": 0.91,
            "user_confirmed_category": 1,
            "weight_preset": "bag",
            "weight_kg": 2.0,
            "status": "Snapped",
            "lat": round(lat + 0.0021, 6),
            "lng": round(lng + 0.0019, 6),
            "handover_code": "4821",
            "photo_data": None,
            "handover_photo_data": None,
            "collector_name": None,
            "near_drain": 1,
            "is_sample": 1,
            "created_at": (now - timedelta(minutes=25)).isoformat(),
            "claimed_at": None,
            "verified_at": None,
        },
        {
            "id": "PU-SAMPLE-102",
            "category": "organic",
            "prep_tip": "Sample Data: Vegetable peels drained of liquid.",
            "ai_confidence": 0.94,
            "user_confirmed_category": 1,
            "weight_preset": "sack",
            "weight_kg": 5.0,
            "status": "Snapped",
            "lat": round(lat - 0.0018, 6),
            "lng": round(lng - 0.0024, 6),
            "handover_code": "7390",
            "photo_data": None,
            "handover_photo_data": None,
            "collector_name": None,
            "near_drain": 0,
            "is_sample": 1,
            "created_at": (now - timedelta(minutes=95)).isoformat(),
            "claimed_at": None,
            "verified_at": None,
        },
    ]
