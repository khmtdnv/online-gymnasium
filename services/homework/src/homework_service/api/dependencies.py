"""Служебный доступ для Gateway."""

import secrets
from typing import Annotated

from dishka.integrations.fastapi import FromDishka, inject
from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from homework_service.api.errors import HomeworkHTTPError, unavailable
from homework_service.config import HomeworkSettings

service_bearer = HTTPBearer(auto_error=False)


@inject
async def require_gateway(
    settings: FromDishka[HomeworkSettings],
    credentials: Annotated[
        HTTPAuthorizationCredentials | None, Depends(service_bearer)
    ],
) -> None:
    """Разрешает доверенный контекст только аутентифицированному Gateway.

    Args:
        settings: Настройки сервиса.
        credentials: Служебный Bearer, не JWT преподавателя.

    Raises:
        HomeworkHTTPError: Интеграция не настроена или секрет не подходит.
    """
    expected = settings.gateway_service_token
    if not expected:
        raise unavailable()
    if credentials is None or not secrets.compare_digest(
        credentials.credentials.encode("utf-8"), expected.encode("utf-8")
    ):
        raise HomeworkHTTPError(
            401, "invalid_service_credentials", "Invalid service credentials"
        )
