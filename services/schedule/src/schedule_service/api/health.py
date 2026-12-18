from dishka.integrations.fastapi import DishkaRoute, FromDishka
from fastapi import APIRouter, HTTPException
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncEngine

router = APIRouter(
    route_class=DishkaRoute,
)


@router.get("/health/live")
async def health_live() -> dict[str, str]:
    """Подтверждает, что HTTP-процесс отвечает на запросы.

    Returns:
        Статус ok без проверки внешних зависимостей.
    """
    return {"status": "ok"}


@router.get("/health/ready")
async def health_ready(engine: FromDishka[AsyncEngine]) -> dict[str, str]:
    """Проверяет доступность PostgreSQL запросом SELECT 1.

    Args:
        engine: Движок подключения к базе расписания.

    Returns:
        Статус ok, если запрос к базе выполнен.

    Raises:
        HTTPException: База недоступна; HTTP-статус 503.
    """
    try:
        async with engine.connect() as connection:
            await connection.execute(text("SELECT 1"))
    except (OSError, SQLAlchemyError) as exc:
        raise HTTPException(status_code=503, detail="Database is unavailable") from exc

    return {"status": "ok"}
