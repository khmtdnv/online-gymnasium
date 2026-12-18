from contextlib import asynccontextmanager

from dishka.integrations.fastapi import setup_dishka
from fastapi import FastAPI

from document_service.api.router import router
from document_service.application.ports.document_storage import DocumentStorage
from document_service.application.ports.unit_of_work import DocumentUnitOfWorkFactory
from document_service.config import DocumentSettings
from document_service.ioc import build_container


def create_app(
    settings: DocumentSettings,
    uow_factory: DocumentUnitOfWorkFactory,
    storage: DocumentStorage,
) -> FastAPI:
    """Собирает HTTP-приложение с переданными зависимостями.

    Args:
        settings: Настройки текущего сервиса.
        uow_factory: Фабрика отдельной транзакции с её репозиториями.
        storage: Хранилище файлов PDF.

    Returns:
        Приложение FastAPI с маршрутами и синхронным DI-контейнером.
    """
    container = build_container(settings, uow_factory, storage)

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        try:
            yield
        finally:
            container.close()

    app = FastAPI(title="Document Service", lifespan=lifespan)
    setup_dishka(container, app)
    app.include_router(router)
    return app
