import json
import sqlite3
from pathlib import Path
from typing import Any, Dict, List, Optional

DB_PATH = Path(__file__).resolve().parent / "reloop.db"
FACTORS_PATH = Path(__file__).resolve().parent / "emission_factors.json"


def load_emission_factors() -> Dict[str, Any]:
    with open(FACTORS_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


def get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    with get_conn() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS pickups (
                id TEXT PRIMARY KEY,
                category TEXT NOT NULL,
                prep_tip TEXT NOT NULL,
                ai_confidence REAL NOT NULL,
                user_confirmed_category INTEGER NOT NULL DEFAULT 1,
                weight_preset TEXT NOT NULL,
                weight_kg REAL NOT NULL,
                status TEXT NOT NULL DEFAULT 'Snapped',
                lat REAL NOT NULL,
                lng REAL NOT NULL,
                handover_code TEXT NOT NULL,
                creator_token TEXT,
                failed_verify_attempts INTEGER NOT NULL DEFAULT 0,
                verify_locked INTEGER NOT NULL DEFAULT 0,
                photo_data TEXT,
                handover_photo_data TEXT,
                collector_name TEXT,
                near_drain INTEGER NOT NULL DEFAULT 0,
                is_sample INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                claimed_at TEXT,
                verified_at TEXT
            )
            """
        )
        cols = {
            r["name"]
            for r in conn.execute("PRAGMA table_info(pickups)").fetchall()
        }
        if "creator_token" not in cols:
            conn.execute("ALTER TABLE pickups ADD COLUMN creator_token TEXT")
        if "failed_verify_attempts" not in cols:
            conn.execute(
                "ALTER TABLE pickups ADD COLUMN failed_verify_attempts INTEGER NOT NULL DEFAULT 0"
            )
        if "verify_locked" not in cols:
            conn.execute(
                "ALTER TABLE pickups ADD COLUMN verify_locked INTEGER NOT NULL DEFAULT 0"
            )
        if "near_drain" not in cols:
            conn.execute(
                "ALTER TABLE pickups ADD COLUMN near_drain INTEGER NOT NULL DEFAULT 0"
            )

        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS dropoff_points (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                kind TEXT NOT NULL,
                accepted_materials TEXT NOT NULL,
                lat REAL NOT NULL,
                lng REAL NOT NULL,
                is_sample INTEGER NOT NULL DEFAULT 1
            )
            """
        )
        conn.commit()


def row_to_pickup(row: sqlite3.Row, include_secret_code: bool = False) -> Dict[str, Any]:
    d = dict(row)
    d["is_sample"] = bool(d["is_sample"])
    d["near_drain"] = bool(d.get("near_drain", 0))
    d["user_confirmed_category"] = bool(d["user_confirmed_category"])
    d["verify_locked"] = bool(d.get("verify_locked", 0))
    d["failed_verify_attempts"] = int(d.get("failed_verify_attempts", 0))
    d.pop("creator_token", None)
    if not include_secret_code:
        d.pop("handover_code", None)
    return d


def row_to_dropoff(row: sqlite3.Row) -> Dict[str, Any]:
    d = dict(row)
    d["accepted_materials"] = json.loads(d["accepted_materials"])
    d["is_sample"] = bool(d["is_sample"])
    return d


def list_pickups() -> List[Dict[str, Any]]:
    """Public/collector pickup list — never includes handover_code or creator_token."""
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT * FROM pickups ORDER BY created_at DESC"
        ).fetchall()
        return [row_to_pickup(r, include_secret_code=False) for r in rows]


def list_my_pickups(tokens: List[str]) -> List[Dict[str, Any]]:
    """Citizen's own pickups — only those matching creator_tokens stored on their device."""
    clean_tokens = [t.strip() for t in tokens if t and t.strip()]
    if not clean_tokens:
        return []
    placeholders = ",".join("?" for _ in clean_tokens)
    with get_conn() as conn:
        rows = conn.execute(
            f"SELECT * FROM pickups WHERE creator_token IN ({placeholders}) ORDER BY created_at DESC",
            clean_tokens,
        ).fetchall()
        return [row_to_pickup(r, include_secret_code=True) for r in rows]


def get_pickup(pickup_id: str, include_secret_code: bool = False) -> Optional[Dict[str, Any]]:
    with get_conn() as conn:
        row = conn.execute(
            "SELECT * FROM pickups WHERE id = ?", (pickup_id,)
        ).fetchone()
        return row_to_pickup(row, include_secret_code=include_secret_code) if row else None


def get_pickup_raw(pickup_id: str) -> Optional[Dict[str, Any]]:
    """Internal helper for verification checks."""
    with get_conn() as conn:
        row = conn.execute(
            "SELECT * FROM pickups WHERE id = ?", (pickup_id,)
        ).fetchone()
        return dict(row) if row else None


def list_dropoffs() -> List[Dict[str, Any]]:
    with get_conn() as conn:
        rows = conn.execute("SELECT * FROM dropoff_points").fetchall()
        return [row_to_dropoff(r) for r in rows]


def get_impact_summary() -> Dict[str, Any]:
    """Impact only counts pickups with status = 'Verified'."""
    factors_doc = load_emission_factors()
    cat_factors = factors_doc.get("categories", {})

    with get_conn() as conn:
        verified_rows = conn.execute(
            """
            SELECT category, COUNT(*) AS cnt, COALESCE(SUM(weight_kg), 0.0) AS total_kg
            FROM pickups
            WHERE status = 'Verified'
            GROUP BY category
            """
        ).fetchall()
        open_cnt = conn.execute(
            "SELECT COUNT(*) AS cnt FROM pickups WHERE status = 'Snapped'"
        ).fetchone()["cnt"]
        claimed_cnt = conn.execute(
            "SELECT COUNT(*) AS cnt FROM pickups WHERE status = 'Claimed'"
        ).fetchone()["cnt"]
        hotspot_cnt = conn.execute(
            "SELECT COUNT(*) AS cnt FROM pickups WHERE near_drain = 1 AND status != 'Verified'"
        ).fetchone()["cnt"]

        total_kg = 0.0
        verified_count = 0
        total_co2e = 0.0
        category_breakdown = []

        for r in verified_rows:
            cat = r["category"]
            kg = round(float(r["total_kg"]), 2)
            cnt = int(r["cnt"])
            total_kg += kg
            verified_count += cnt

            f_info = cat_factors.get(cat, {})
            factor = f_info.get("avoided_kg_co2e_per_kg")
            co2e = round(kg * float(factor), 2) if factor is not None else None
            if co2e is not None:
                total_co2e += co2e

            category_breakdown.append(
                {
                    "category": cat,
                    "count": cnt,
                    "verified_kg": kg,
                    "avoided_co2e_kg": co2e,
                    "factor_verified": bool(f_info.get("verified", False)),
                }
            )

        total_kg = round(total_kg, 2)
        total_co2e = round(total_co2e, 2)
        green_credits = int(round(total_kg * 10))
        return {
            "verified_count": verified_count,
            "verified_kg": total_kg,
            "green_credits": green_credits,
            "co2e_avoided_kg": total_co2e,
            "co2e_status": f"{total_co2e} kg",
            "open_count": int(open_cnt),
            "claimed_count": int(claimed_cnt),
            "open_hotspots": int(hotspot_cnt),
            "category_breakdown": category_breakdown,
            "emission_factors": factors_doc,
        }
