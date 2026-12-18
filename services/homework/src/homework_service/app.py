"""Сборка приложения с явно переданными зависимостями."""

from __future__ import annotations

from collections.abc import Awaitable, Callable
from contextlib import AsyncExitStack, asynccontextmanager

from dishka import Provider
from dishka.integrations.fastapi import setup_dishka
from fastapi import FastAPI
from fastapi.responses import JSONResponse
from sqlalchemy.ext.asyncio import AsyncEngine

from homework_service.api.errors import HomeworkHTTPError, unavailable
from homework_service.api.health import router
from homework_service.api.homework import router as homework_router
from homework_service.api.homework_answer_files import (
    router as homework_answer_files_router,
)
from homework_service.api.homework_answers import router as homework_answers_router
from homework_service.api.homework_files import router as homework_files_router
from homework_service.api.homework_list import router as homework_list_router
from homework_service.api.student_lessons import router as student_lessons_router
from homework_service.api.student_reads import router as student_reads_router
from homework_service.api.teacher_lessons import router as teacher_lessons_router
from homework_service.config import HomeworkSettings
from homework_service.infrastructure.database import (
    check_database,
    create_session_factory,
)
from homework_service.infrastructure.unit_of_work import SqlAlchemyUnitOfWork
from homework_service.ioc import DependencyUnavailable, Resources, build_container


def create_app(
    settings: HomeworkSettings,
    engine: AsyncEngine,
    *providers: Provider,
    database_probe: Callable[[AsyncEngine], Awaitable[None]] = check_database,
) -> FastAPI:
    """Собирает health и закрытое создание с управляемыми ресурсами.

    Args:
        settings: Настройки текущего процесса.
        engine: Engine собственной базы.
        providers: Подмена сценариев на границе сборки.
        database_probe: Проверка готовности; заменяется в тестах без БД.

    Returns:
        Приложение с health-ручками и закрытием engine при остановке.
    """

    sessions = create_session_factory(engine)

    def new_uow() -> SqlAlchemyUnitOfWork:
        return SqlAlchemyUnitOfWork(sessions)

    async def probe() -> None:
        await database_probe(engine)

    container = build_container(settings, new_uow, probe, *providers)

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        async with AsyncExitStack() as stack:
            stack.push_async_callback(engine.dispose)
            stack.push_async_callback(container.close)
            await container.get(Resources)
            yield

    app = FastAPI(title=settings.app_name, lifespan=lifespan)
    setup_dishka(container, app)
    app.include_router(student_lessons_router)
    app.include_router(homework_list_router)

    @app.exception_handler(HomeworkHTTPError)
    async def handle_homework_error(request, exc: HomeworkHTTPError):
        """Возвращает стабильный код без деталей источника отказа."""
        return JSONResponse(
            status_code=exc.status_code,
            content={"error": {"code": exc.code, "message": exc.detail}},
            headers={"WWW-Authenticate": "Bearer"} if exc.status_code == 401 else None,
        )

    @app.exception_handler(DependencyUnavailable)
    async def handle_unconfigured(request, exc: DependencyUnavailable):
        return await handle_homework_error(request, unavailable())

    app.include_router(router)
    app.include_router(homework_router)
    app.include_router(homework_answers_router)
    app.include_router(homework_answer_files_router)
    app.include_router(homework_files_router)
    app.include_router(student_reads_router)
    app.include_router(teacher_lessons_router)
    return app
