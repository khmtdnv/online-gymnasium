"""Служебные read-only маршруты; публичные роли проверяет Gateway."""

import secrets
from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from analytics_service.api.dependencies import get_workload_repository
from analytics_service.application.audit import (
    AuditEvent,
    AuditQuery,
    ProgressQuery,
    ProgressRow,
)
from analytics_service.application.ports.workload_repository import WorkloadRepository
from analytics_service.application.workload import ClassDailyWorkload

bearer = HTTPBearer(auto_error=False)


def require_gateway(
    request: Request,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> None:
    """Закрывает чтение при отсутствующем или неверном отдельном read-секрете."""
    expected = request.app.state.audit_service_token
    if not expected or request.app.state.audit_repository_factory is None:
        raise HTTPException(503, "Audit integration unavailable")
    if credentials is None or not secrets.compare_digest(
        credentials.credentials.encode(), expected.encode()
    ):
        raise HTTPException(
            401, "Invalid service token", headers={"WWW-Authenticate": "Bearer"}
        )


router = APIRouter(
    prefix="/internal", dependencies=[Depends(require_gateway)], include_in_schema=False
)


@router.get("/audit", response_model=list[AuditEvent])
async def audit_events(
    request: Request, response: Response, query: Annotated[AuditQuery, Query()]
) -> list[AuditEvent]:
    """Возвращает только запрошенную страницу подтверждённых событий."""
    response.headers["Cache-Control"] = "private, no-store"
    try:
        return await request.app.state.audit_repository_factory().list_events(query)
    except Exception as exc:
        raise HTTPException(503, "Audit storage unavailable") from exc


@router.get("/progress", response_model=list[ProgressRow])
async def progress(
    request: Request, response: Response, query: Annotated[ProgressQuery, Query()]
) -> list[ProgressRow]:
    """Возвращает исторические оценки класса, не текущее членство учеников."""
    response.headers["Cache-Control"] = "private, no-store"
    try:
        return await request.app.state.audit_repository_factory().get_progress(query)
    except ValueError as exc:
        raise HTTPException(422, "Narrow the report period") from exc
    except Exception as exc:
        raise HTTPException(503, "Progress storage unavailable") from exc


@router.get("/workload", response_model=ClassDailyWorkload)
async def get_workload(
    class_id: Annotated[int, Query(gt=0)],
    day: date,
    repository: Annotated[WorkloadRepository, Depends(get_workload_repository)],
) -> ClassDailyWorkload:
    """Возвращает готовую дневную нагрузку класса.

    Args:
        class_id: ID класса, для которого выполняется операция.
        day: Календарная дата запрашиваемого дня.
        repository: Репозиторий готовой дневной нагрузки.

    Returns:
        Число плановых уроков, минуты и время обновления расчёта.

    Raises:
        HTTPException: Нет расчёта (404) или хранилище недоступно (503).
    """
    try:
        workload = await repository.get(
            class_id=class_id,
            day=day,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail="Analytics storage is unavailable",
        ) from exc

    if workload is None:
        raise HTTPException(
            status_code=404,
            detail="Workload was not found",
        )

    return workload
