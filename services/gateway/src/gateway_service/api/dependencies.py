import secrets
from typing import Annotated

from fastapi import Depends, Header, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

journal_bearer_scheme = HTTPBearer(auto_error=False)


def require_journal_service_token(
    request: Request,
    credentials: Annotated[
        HTTPAuthorizationCredentials | None, Depends(journal_bearer_scheme)
    ],
) -> None:
    """Проверяет отдельный служебный секрет Journal, а не JWT пользователя.

    Args:
        request: Запрос с настройками служебного доступа.
        credentials: Bearer-секрет из заголовка Authorization, если он передан.

    Raises:
        HTTPException: Доступ не настроен (503) или секрет не подходит (401).
    """
    expected_token = request.app.state.settings.journal_service_token
    if not expected_token:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Service unavailable",
        )
    if credentials is None or not secrets.compare_digest(
        credentials.credentials.encode("utf-8"), expected_token.encode("utf-8")
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid service credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )


def require_backoffice_service_token(
    request: Request,
    x_backoffice_service_token: Annotated[str | None, Header()] = None,
) -> None:
    """Проверяет служебный токен закрытых ручек Backoffice.

    Args:
        request: HTTP-запрос с зависимостями приложения в app.state.
        x_backoffice_service_token: Служебный токен из заголовка
            X-Backoffice-Service-Token.

    Raises:
        HTTPException: Заголовок отсутствует или токен неверен; HTTP-статус 403.
    """
    expected_token = request.app.state.settings.backoffice_service_token

    if not x_backoffice_service_token or not secrets.compare_digest(
        x_backoffice_service_token, expected_token
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid backoffice service token",
        )
