"""Открытые проверки жизни HTTP-процесса и готовности его базы данных."""

import asyncio

from dishka.integrations.fastapi import DishkaRoute, FromDishka
from fastapi import APIRouter

from journal_service.ioc import ReadinessCheck

router = APIRouter(route_class=DishkaRoute, tags=["health"])


@router.get("/health/live")
async def health_live() -> dict[str, str]:
    """Подтверждает, что HTTP-процесс отвечает, не обращаясь к базе данных.

    Returns:
        Статус ok без проверки внешних зависимостей.
    """
    return {"status": "ok"}


@router.get("/health/ready")
async def health_ready(check: FromDishka[ReadinessCheck]) -> dict[str, str]:
    """Проверяет готовность базы через переданную асинхронную функцию.

    Args:
        check: Асинхронная проверка готовности.

    Returns:
        Статус ok после успешной проверки зависимости.

    Raises:
        HTTPException: Проверка не настроена, база недоступна или истекли
            три секунды ожидания; HTTP-статус 503.
    """
    async with asyncio.timeout(3):
        await check()
    return {"status": "ok"}
