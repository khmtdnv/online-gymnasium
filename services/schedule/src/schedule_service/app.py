from contextlib import AsyncExitStack, asynccontextmanager

from dishka.integrations.fastapi import setup_dishka
from fastapi import FastAPI
from sqlalchemy.ext.asyncio import AsyncEngine

from schedule_service.api.router import router
from schedule_service.application.ports.schedule_cache import ScheduleCache
from schedule_service.application.ports.unit_of_work import UnitOfWorkFactory
from schedule_service.config import Settings
from schedule_service.ioc import build_container


def create_app(
    settings: Settings,
    engine: AsyncEngine,
    uow_factory: UnitOfWorkFactory,
    schedule_cache: ScheduleCache,
) -> FastAPI:
    """Собирает HTTP-приложение с переданными зависимостями.

    Args:
        settings: Настройки текущего сервиса.
        engine: Объект SQLAlchemy для соединений с базой.
        uow_factory: Фабрика отдельной транзакции с её репозиториями.
        schedule_cache: Кеш расписания с блокировкой заполнения и поколением.

    Returns:
        Приложение FastAPI с маршрутами и контейнером приложения.
    """
    container = build_container(settings, engine, uow_factory, schedule_cache)

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        async with AsyncExitStack() as stack:
            stack.push_async_callback(engine.dispose)
            stack.push_async_callback(schedule_cache.aclose)
            stack.push_async_callback(container.close)
            yield

    app = FastAPI(title=settings.app_name, lifespan=lifespan)
    setup_dishka(container, app)
    app.include_router(router)
    return app
