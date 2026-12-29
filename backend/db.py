import json
import sqlite3
from pathlib import Path
from typing import Any, Dict, List, Optional

DB_PATH = Path(__file__).resolve().parent / "reloop.db"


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
                photo_data TEXT,
                handover_photo_data TEXT,
                collector_name TEXT,
                is_sample INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                claimed_at TEXT,
                verified_at TEXT
            )
            """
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


def row_to_pickup(row: sqlite3.Row) -> Dict[str, Any]:
    d = dict(row)
    d["is_sample"] = bool(d["is_sample"])
    d["user_confirmed_category"] = bool(d["user_confirmed_category"])
    return d


def row_to_dropoff(row: sqlite3.Row) -> Dict[str, Any]:
    d = dict(row)
    d["accepted_materials"] = json.loads(d["accepted_materials"])
    d["is_sample"] = bool(d["is_sample"])
    return d


def list_pickups() -> List[Dict[str, Any]]:
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT * FROM pickups ORDER BY created_at DESC"
        ).fetchall()
        return [row_to_pickup(r) for r in rows]


def get_pickup(pickup_id: str) -> Optional[Dict[str, Any]]:
    with get_conn() as conn:
        row = conn.execute(
            "SELECT * FROM pickups WHERE id = ?", (pickup_id,)
        ).fetchone()
        return row_to_pickup(row) if row else None


def list_dropoffs() -> List[Dict[str, Any]]:
    with get_conn() as conn:
        rows = conn.execute("SELECT * FROM dropoff_points").fetchall()
        return [row_to_dropoff(r) for r in rows]


def get_impact_summary() -> Dict[str, Any]:
    """Impact only counts pickups with status = 'Verified'."""
    with get_conn() as conn:
        verified = conn.execute(
            """
            SELECT COUNT(*) AS cnt, COALESCE(SUM(weight_kg), 0.0) AS total_kg
            FROM pickups
            WHERE status = 'Verified'
            """
        ).fetchone()
        open_cnt = conn.execute(
            "SELECT COUNT(*) AS cnt FROM pickups WHERE status = 'Snapped'"
        ).fetchone()["cnt"]
        claimed_cnt = conn.execute(
            "SELECT COUNT(*) AS cnt FROM pickups WHERE status = 'Claimed'"
        ).fetchone()["cnt"]

        total_kg = round(float(verified["total_kg"]), 2)
        verified_count = int(verified["cnt"])
        green_credits = int(round(total_kg * 10))
        return {
            "verified_count": verified_count,
            "verified_kg": total_kg,
            "green_credits": green_credits,
            "co2e_avoided_kg": None,
            "co2e_status": "pending",
            "open_count": int(open_cnt),
            "claimed_count": int(claimed_cnt),
        }
