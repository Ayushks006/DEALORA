"""
app/core/logging.py
───────────────────
Loguru-based structured logger used across the application.
"""
import os
import sys
from loguru import logger
from app.core.config import get_settings


def configure_logging() -> None:
    settings = get_settings()
    os.makedirs("data/logs", exist_ok=True)
    logger.remove()
    logger.add(
        sys.stdout,
        level=settings.LOG_LEVEL,
        format=(
            "<green>{time:YYYY-MM-DD HH:mm:ss}</green> | "
            "<level>{level: <8}</level> | "
            "<cyan>{name}</cyan>:<cyan>{function}</cyan>:<cyan>{line}</cyan> - "
            "<level>{message}</level>"
        ),
        colorize=True,
        enqueue=True,
    )
    logger.add(
        "data/logs/app.log",
        rotation="10 MB",
        retention="14 days",
        level=settings.LOG_LEVEL,
        format="{time} | {level} | {name}:{function}:{line} - {message}",
        enqueue=True,
    )


# Re-export so callers just: from app.core.logging import logger
__all__ = ["logger", "configure_logging"]
