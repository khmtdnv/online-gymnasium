import secrets
from typing import Annotated

from dishka.integrations.fastapi import FromDishka, inject
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, ConfigDict

from journal_service.config import JournalSettings

bearer_scheme = HTTPBearer(auto_error=False)


class ServicePrincipal(BaseModel):
    """Хранит имя распознанного сервиса и неизменяемый набор его прав."""

    model_config = ConfigDict(frozen=True, extra="forbid", strict=True)

    service_name: str
    permissions: frozenset[str]


@inject
async def get_authenticated_service(
    settings: FromDishka[JournalSettings],
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
) -> ServicePrincipal:
    """Распознаёт сервис по отдельному Bearer-токену и назначает его права.

    Args:
        settings: Служебные токены из конфигурации Journal.
        credentials: Схема и токен, извлечённые из заголовка Authorization.

    Returns:
        Имя сервиса и назначенные ему права, без секретного токена.

    Raises:
        HTTPException: Credentials отсутствуют/неверны (401) или секреты
            разных сервисов совпадают и настройка неоднозначна (503).
    """
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid service token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    incoming_token = credentials.credentials

    homework_token = settings.homework_service_token
    backoffice_token = settings.backoffice_service_token
    gateway_read_token = settings.gateway_read_service_token
    gateway_write_token = settings.gateway_write_service_token
    billing_read_token = settings.billing_read_service_token
    tokens = [
        value
        for value in (
            homework_token,
            backoffice_token,
            gateway_read_token,
            gateway_write_token,
            billing_read_token,
        )
        if value
    ]
    if len(set(tokens)) != len(tokens):
        raise HTTPException(status_code=503, detail="Service credentials misconfigured")
    if billing_read_token and secrets.compare_digest(
        incoming_token.encode(), billing_read_token.encode()
    ):
        return ServicePrincipal(
            service_name="billing", permissions=frozenset({"classes:read"})
        )
    if gateway_read_token and secrets.compare_digest(
        incoming_token.encode(), gateway_read_token.encode()
    ):
        return ServicePrincipal(
            service_name="gateway",
            permissions=frozenset(
                {
                    "classes:read",
                    "student-current-class:read",
                    "diary:read",
                    "lesson-entries:read",
                }
            ),
        )
    if gateway_write_token and secrets.compare_digest(
        incoming_token.encode(), gateway_write_token.encode()
    ):
        return ServicePrincipal(
            service_name="gateway-write",
            permissions=frozenset({"lesson-records:write"}),
        )
    if homework_token and secrets.compare_digest(
        incoming_token.encode(), homework_token.encode()
    ):
        return ServicePrincipal(
            service_name="homework",
            permissions=frozenset(
                {"teacher-classes:read", "student-current-class:read"}
            ),
        )

    if not secrets.compare_digest(
        incoming_token.encode("utf-8"),
        backoffice_token.encode("utf-8"),
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid service token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return ServicePrincipal(
        service_name="backoffice",
        permissions=frozenset(
            {
                "classes:read",
                "classes:write",
                "class-periods:write",
                "teacher-classes:read",
                "teacher-classes:write",
                "student-current-class:read",
            }
        ),
    )
