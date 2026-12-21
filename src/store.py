"""Stockage des incidents en SQLite : ils survivent au redémarrage du serveur."""
import sqlite3
from pathlib import Path

from .config import get_settings
from .schemas import Incident


def _conn() -> sqlite3.Connection:
    path = Path(get_settings().audit_db)
    path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(path)
    conn.execute("CREATE TABLE IF NOT EXISTS incidents (id TEXT PRIMARY KEY, data TEXT NOT NULL)")
    return conn


def save(incident: Incident) -> None:
    # ON CONFLICT ... DO UPDATE garde la position (rowid) : l'ordre d'arrivée ne change pas.
    with _conn() as conn:
        conn.execute(
            "INSERT INTO incidents (id, data) VALUES (?, ?) "
            "ON CONFLICT(id) DO UPDATE SET data = excluded.data",
            (incident.id, incident.model_dump_json()),
        )


def get(incident_id: str) -> Incident | None:
    with _conn() as conn:
        row = conn.execute("SELECT data FROM incidents WHERE id = ?", (incident_id,)).fetchone()
    return Incident.model_validate_json(row[0]) if row else None


def list_all() -> list[Incident]:
    with _conn() as conn:
        rows = conn.execute("SELECT data FROM incidents ORDER BY rowid DESC").fetchall()
    return [Incident.model_validate_json(r[0]) for r in rows]
