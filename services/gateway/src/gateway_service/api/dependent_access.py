"""Зависимость доступа родителя к данным конкретного ученика."""

from typing import Annotated
from uuid import UUID

from fastapi import Depends, HTTPException, Query, Request
from sqlalchemy.exc import SQLAlchemyError

from gateway_service.api.security import get_authenticated_user
from gateway_service.application.auth import GetCurrentUserResult
from gateway_service.application.dependent_access import check_dependent_access


async def require_dependent_access(
    request: Request,
    viewer: Annotated[GetCurrentUserResult, Depends(get_authenticated_user)],
    student_id: Annotated[UUID, Query()],
) -> GetCurrentUserResult:
    """Проверяет право на данные ученика на каждый запрос дневника.

    Правила — общие с биллингом (см. `check_dependent_access`): родителю
    — по связи, ученику — свои данные, админу — любые.

    Args:
        request: Запрос с фабрикой UoW в состоянии приложения.
        viewer: Активный пользователь после проверки JWT и БД Gateway.
        student_id: Ученик, к чьим данным запрашивается доступ.

    Returns:
        Активный пользователь, прошедший проверку.

    Raises:
        HTTPException: 403 без права на данные ученика, 503 при сбое БД.
    """
    try:
        async with request.app.state.uow_factory() as uow:
            allowed = await check_dependent_access(viewer, student_id, uow)
    except SQLAlchemyError as exc:
        raise HTTPException(503, "User data unavailable") from exc
    if not allowed:
        raise HTTPException(403, "Access denied")
    return viewer
