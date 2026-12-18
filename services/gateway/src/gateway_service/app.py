import logging
from collections.abc import Callable
from contextlib import asynccontextmanager
from dataclasses import fields
from uuid import uuid4

from dishka import Provider
from dishka.integrations.fastapi import setup_dishka
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.ext.asyncio import AsyncEngine
from starlette.exceptions import HTTPException as StarletteHTTPException

from gateway_service.api.router import router
from gateway_service.application.homework import HomeworkRequestError
from gateway_service.application.ports.password_service import PasswordService
from gateway_service.application.ports.token_service import TokenService
from gateway_service.application.ports.unit_of_work import UnitOfWork
from gateway_service.clients import GatewayClients
from gateway_service.config import GatewaySettings
from gateway_service.infrastructure.analytics_client import AnalyticsClient
from gateway_service.infrastructure.billing_client import BillingClient
from gateway_service.infrastructure.document_client import DocumentClient
from gateway_service.infrastructure.homework_client import HomeworkClient
from gateway_service.infrastructure.homework_file_client import HomeworkFileClient
from gateway_service.infrastructure.journal_client import (
    JournalClient,
    JournalWriteClient,
)
from gateway_service.infrastructure.login_throttle import LoginThrottle
from gateway_service.infrastructure.notification_client import NotificationClient
from gateway_service.infrastructure.pen_client import PenClient
from gateway_service.infrastructure.schedule_client import ScheduleClient
from gateway_service.ioc import ServiceNotConfigured, build_container

logger = logging.getLogger(__name__)


def _error_response(
    request: Request,
    *,
    status_code: int,
    code: str,
    message: str,
    headers: dict[str, str] | None = None,
) -> JSONResponse:
    """Собирает единый JSON-ответ ошибки с ID запроса.

    Сохраняет переданные заголовки; X-Request-ID берёт из текущего запроса.

    Args:
        request: HTTP-запрос с зависимостями приложения в app.state.
        status_code: HTTP-статус ответа ошибки.
        code: Машиночитаемый код ошибки для клиента.
        message: Безопасное описание ошибки для клиента.
        headers: Заголовки исходной HTTP-ошибки, которые нужно сохранить.

    Returns:
        Ответ с кодом, сообщением и X-Request-ID.
    """
    request_id = request.state.request_id
    return JSONResponse(
        status_code=status_code,
        content={
            "error": {
                "code": code,
                "message": message,
                "request_id": request_id,
            }
        },
        headers={**(headers or {}), "X-Request-ID": request_id},
    )


async def handle_unconfigured(request: Request, exc: Exception) -> JSONResponse:
    return _error_response(
        request, status_code=503, code="http_error", message="Request failed"
    )


def _bind_clients(app: FastAPI, clients: GatewayClients) -> None:
    # Прокси-маршруты без собственных обработчиков пока обращаются к state.
    for field in fields(clients):
        setattr(app.state, field.name, getattr(clients, field.name))


def create_app(
    settings: GatewaySettings,
    engine: AsyncEngine,
    uow_factory: Callable[[], UnitOfWork],
    password_service: PasswordService,
    token_service: TokenService,
    *providers: Provider,
    homework_client: HomeworkClient | None = None,
    schedule_client: ScheduleClient | None = None,
    homework_file_client: HomeworkFileClient | None = None,
    journal_client: JournalClient | None = None,
    journal_write_client: JournalWriteClient | None = None,
    analytics_client: AnalyticsClient | None = None,
    pen_client: PenClient | None = None,
    billing_client: BillingClient | None = None,
    documents_client: DocumentClient | None = None,
    notifications_client: NotificationClient | None = None,
) -> FastAPI:
    """Собирает HTTP-приложение с переданными зависимостями.

    Args:
        settings: Настройки текущего сервиса.
        engine: Объект SQLAlchemy для соединений с базой.
        uow_factory: Фабрика отдельной транзакции с её репозиториями.
        password_service: Сервис создания и проверки хешей паролей.
        token_service: Сервис проверки и выпуска JWT.
        providers: Провайдеры для замены отдельных сценариев.
        homework_client: Подмена клиента; иначе собирается при старте из настроек.
        schedule_client: Подмена клиента Schedule; иначе собирается в lifespan.
        homework_file_client: Подмена отдельного потокового клиента Homework.
        journal_client: Подмена клиента с ограниченными read-правами Journal.
        journal_write_client: Подмена клиента для записи урока.
        analytics_client: Подмена клиента общего аудита и отчёта.
        pen_client: Подмена закрытого хранилища штрихов.
        billing_client: Подмена закрытого API тестовых платежей.
        documents_client: Подмена закрытой генерации и чтения учебных PDF.
        notifications_client: Подмена личных уведомлений и отметок прочтения.

    Returns:
        Приложение FastAPI с маршрутами и зависимостями в app.state.
    """
    supplied = GatewayClients(
        homework_client=homework_client,
        homework_file_client=homework_file_client,
        schedule_client=schedule_client,
        journal_client=journal_client,
        journal_write_client=journal_write_client,
        analytics_client=analytics_client,
        pen_client=pen_client,
        billing_client=billing_client,
        documents_client=documents_client,
        notifications_client=notifications_client,
    )
    container = build_container(
        settings, uow_factory, password_service, token_service, supplied, *providers
    )

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        try:
            _bind_clients(app, await container.get(GatewayClients))
            yield
        finally:
            try:
                await container.close()
            finally:
                _bind_clients(app, supplied)
                await engine.dispose()

    app = FastAPI(title=settings.app_name, lifespan=lifespan)
    setup_dishka(container, app)
    app.add_exception_handler(ServiceNotConfigured, handle_unconfigured)
    _bind_clients(app, supplied)

    @app.exception_handler(HomeworkRequestError)
    async def handle_homework_error(request: Request, exc: HomeworkRequestError):
        """Сохраняет только известные машинные коды отказа файлового владельца.

        Args:
            request: Запрос с назначенным Gateway request_id.
            exc: Проверенный отказ клиента Homework, без сырого сообщения сервиса.

        Returns:
            Единый JSON с известным кодом либо безопасный503 для неизвестного.
        """
        messages = {
            (403, "access_denied"): "Access denied",
            (404, "homework_not_found"): "Homework not found",
            (409, "homework_file_not_ready"): "Homework file not ready",
            (422, "invalid_homework_file"): "Invalid homework file",
            (404, "homework_answer_not_found"): "Answer not found",
            (409, "homework_answer_conflict"): "Answer state conflict",
            (422, "invalid_homework_answer"): "Invalid answer",
        }
        message = messages.get((exc.status_code, exc.code))
        return _error_response(
            request,
            status_code=exc.status_code if message is not None else 503,
            code=exc.code if message is not None else "service_unavailable",
            message=message or "Service unavailable",
            headers={"Cache-Control": "private, no-store"},
        )

    @app.middleware("http")
    async def assign_request_id(request: Request, call_next):
        """Назначает запросу ID и добавляет его в заголовок ответа.

        Args:
            request: HTTP-запрос с зависимостями приложения в app.state.
            call_next: Следующий обработчик HTTP-запроса.

        Returns:
            Ответ следующего обработчика с X-Request-ID.
        """
        request.state.request_id = str(uuid4())
        response = await call_next(request)
        response.headers["X-Request-ID"] = request.state.request_id
        return response

    @app.exception_handler(StarletteHTTPException)
    async def handle_http_error(request: Request, exc: StarletteHTTPException):
        """Переводит HTTP-исключение в единый формат и сохраняет его заголовки.

        Args:
            request: HTTP-запрос с зависимостями приложения в app.state.
            exc: Исключение, которое нужно обработать, если оно возникло.

        Returns:
            JSON-ответ с исходным HTTP-статусом.
        """
        codes = {
            401: "authentication_error",
            403: "forbidden",
            404: "not_found",
            409: "conflict",
            422: "validation_error",
            429: "rate_limit_exceeded",
        }
        message = (
            exc.detail
            if isinstance(exc.detail, str) and exc.status_code < 500
            else "Request failed"
        )
        if exc.status_code == 403 and exc.detail == "Tuition payment required":
            codes[403] = "tuition_payment_required"
        return _error_response(
            request,
            status_code=exc.status_code,
            code=codes.get(exc.status_code, "http_error"),
            message=message,
            headers=exc.headers,
        )

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(request: Request, exc: RequestValidationError):
        """Возвращает единый ответ для ошибки проверки входящего запроса.

        Args:
            request: HTTP-запрос с зависимостями приложения в app.state.
            exc: Исключение, которое нужно обработать, если оно возникло.

        Returns:
            JSON-ответ validation_error с HTTP-статусом 422.
        """
        return _error_response(
            request,
            status_code=422,
            code="validation_error",
            message="Request validation failed",
        )

    @app.exception_handler(Exception)
    async def handle_unexpected_error(request: Request, exc: Exception):
        """Записывает непредвиденную ошибку в лог, скрывая детали от клиента.

        Args:
            request: HTTP-запрос с зависимостями приложения в app.state.
            exc: Исключение, которое нужно обработать, если оно возникло.

        Returns:
            Безопасный JSON-ответ internal_error с HTTP-статусом 500.
        """
        logger.exception(
            "Unhandled Gateway error request_id=%s", request.state.request_id
        )
        return _error_response(
            request,
            status_code=500,
            code="internal_error",
            message="Internal server error",
        )

    app.include_router(router)
    app.state.settings = settings
    app.state.engine = engine
    app.state.uow_factory = uow_factory
    app.state.login_throttle = LoginThrottle(
        max_failures=settings.login_throttle_max_failures,
        window_seconds=settings.login_throttle_window_seconds,
    )
    return app
