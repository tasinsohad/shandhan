from __future__ import annotations
import logging
from sqlalchemy import text
from sqlalchemy.orm import Session

log = logging.getLogger(__name__)


def run_migrations(engine) -> None:
    """Run any pending schema migrations. Safe to call multiple times."""
    with engine.connect() as conn:
        # Ensure WAL mode for concurrent reads
        conn.execute(text("PRAGMA journal_mode=WAL"))
        # Ensure foreign keys are enforced
        conn.execute(text("PRAGMA foreign_keys=ON"))
        conn.commit()
    log.info("Database migrations complete (WAL mode, FK enforced)")
