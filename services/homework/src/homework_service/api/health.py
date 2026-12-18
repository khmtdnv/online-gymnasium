"""Проверки процесса и подключения к БД без вызова учебного сценария."""

from dishka.integrations.fastapi import DishkaRoute, FromDishka
from fastapi import APIRouter, HTTPException
from sqlalchemy.exc import SQLAlchemyError

from homework_service.ioc import DatabaseProbe

router = APIRouter(route_class=DishkaRoute, prefix="/health", tags=["health"])


@router.get("/live")
async def live() -> dict[str, str]:
    """Подтверждает работу HTTP-процесса без обращения к базе."""
    return {"status": "ok"}


@router.get("/ready")
async def ready(probe: FromDishka[DatabaseProbe]) -> dict[str, str]:
    """Проверяет доступность БД, не раскрывая детали соединения.

    Args:
        probe: Проверка базы данных.

    Returns:
        Успешный статус готовности инфраструктуры.

    Raises:
        HTTPException: База недоступна (503).
    """
    try:
        await probe()
    except (SQLAlchemyError, OSError) as exc:
        raise HTTPException(status_code=503, detail="Database unavailable") from exc
    return {"status": "ok"}
