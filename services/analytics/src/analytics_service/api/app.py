from collections.abc import Callable

from fastapi import FastAPI

from analytics_service.api.audit import router as audit_router
from analytics_service.application.ports.workload_repository import WorkloadRepository


def create_app(
    repository_factory: Callable[[], WorkloadRepository],
    *,
    audit_repository_factory: Callable | None = None,
    audit_service_token: str | None = None,
) -> FastAPI:
    """Собирает HTTP-приложение с переданными зависимостями.

    Args:
        repository_factory: Фабрика репозитория дневной нагрузки.

    Returns:
        Приложение FastAPI с маршрутами и зависимостями в app.state.
    """
    app = FastAPI()
    app.state.workload_repository_factory = repository_factory
    app.state.audit_repository_factory = audit_repository_factory
    app.state.audit_service_token = audit_service_token
    app.include_router(audit_router)

    @app.get("/health/live")
    async def live() -> dict[str, str]:
        """Подтверждает, что HTTP-процесс отвечает на запросы.

        Returns:
            Статус ok без проверки внешних зависимостей.
        """
        return {"status": "ok"}

    return app
