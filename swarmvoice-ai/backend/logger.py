"""Structured logging setup."""

from __future__ import annotations

import logging
import sys

from config import get_settings

settings = get_settings()


def setup_logging() -> None:
    level = getattr(logging, settings.log_level.upper(), logging.INFO)
    fmt = "%(asctime)s | %(levelname)-8s | %(name)s | %(message)s"
    logging.basicConfig(
        level=level,
        format=fmt,
        handlers=[logging.StreamHandler(sys.stdout)],
    )
    # Quiet noisy libraries
    for lib in ("httpx", "httpcore", "websockets", "motor"):
        logging.getLogger(lib).setLevel(logging.WARNING)
