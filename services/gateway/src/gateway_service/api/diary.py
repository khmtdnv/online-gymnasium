from gateway_service.application.teacher_lessons import ScheduleUnavailableError

"""Публичные ручки дневника: сетка недели, сводка и запись урока."""

from datetime import date
from typing import Annotated
from uuid import UUID

from dishka.integrations.fastapi import DishkaRoute, FromDishka, inject
from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Path,
    Query,
    Response,
)
from sqlalchemy.exc import SQLAlchemyError

from gateway_service.api.security import RequireRoles
from gateway_service.application.auth import GetCurrentUserResult
from gateway_service.application.dependent_access import (
    DiaryAccessDeniedError,
    ResolveDiaryStudent,
    StudentRequiredError,
)
from gateway_service.application.diary import (
    MAX_LESSON_ID,
    MAX_QUARTER,
    DiarySummaryResult,
    DiaryWeekResult,
    GetDiaryHandler,
    GetDiaryQuery,
    GetDiarySummaryHandler,
    GetDiarySummaryQuery,
)
from gateway_service.application.homework import HomeworkUnavailableError
from gateway_service.application.lesson_entries import (
    GetLessonEntriesHandler,
    LessonCanceledError,
    LessonNotFoundError,
    LessonOwnerError,
    RecordLessonEntriesHandler,
)
from gateway_service.application.ports.journal import (
    DiaryEntriesResult,
    JournalUnavailableError,
    LessonRecordConflictError,
    LessonRecordValidationError,
    RecordLessonEntriesBody,
)
from gateway_service.domain.user import Role

router = APIRouter(route_class=DishkaRoute, prefix="/api/v1", tags=["diary"])

Viewer = Annotated[
    GetCurrentUserResult,
    Depends(RequireRoles((Role.STUDENT, Role.PARENT, Role.ADMIN))),
]
Teacher = Annotated[GetCurrentUserResult, Depends(RequireRoles((Role.TEACHER,)))]
StudentId = Annotated[UUID | None, Query()]
WeekStart = Annotated[date | None, Query()]
Quarter = Annotated[int, Query(ge=1, le=MAX_QUARTER)]
LessonId = Annotated[int, Path(ge=1, le=MAX_LESSON_ID)]


@inject
async def resolve_student_id(
    viewer: Viewer,
    resolver: FromDishka[ResolveDiaryStudent],
    student_id: StudentId = None,
) -> UUID:
    try:
        return await resolver.handle(viewer, student_id)
    except DiaryAccessDeniedError as exc:
        raise HTTPException(403, "Access denied") from exc
    except StudentRequiredError as exc:
        raise HTTPException(422, "student_id is required for parent") from exc
    except (SQLAlchemyError, OSError) as exc:
        raise HTTPException(503, "User data unavailable") from exc


ResolvedStudent = Annotated[UUID, Depends(resolve_student_id)]


@router.get("/diary", response_model=DiaryWeekResult)
async def get_diary(
    response: Response,
    student_id: ResolvedStudent,
    handler: FromDishka[GetDiaryHandler],
    week_start: WeekStart = None,
) -> DiaryWeekResult:
    """Возвращает сетку недели со встроенной сводкой четверти.

    Args:
        response: Ответ для установки заголовков кэша.
        handler: Композитор недели.
        week_start: Понедельник недели; без него — дефолт по якорю.
        student_id: Проверенный идентификатор ученика.

    Returns:
        Сетка недели со сводкой четверти.

    Raises:
        HTTPException: 403 без права, 422 при неверных параметрах, 503 при сбое.
    """
    response.headers["Cache-Control"] = "private, no-store"
    try:
        return await handler.handle(
            GetDiaryQuery(student_id=student_id, week_start=week_start)
        )
    except (
        JournalUnavailableError,
        HomeworkUnavailableError,
        ScheduleUnavailableError,
    ) as exc:
        raise HTTPException(503, "Service unavailable") from exc
    except ValueError as exc:
        raise HTTPException(422, "Expected school week Monday") from exc


@router.get("/diary/summary", response_model=DiarySummaryResult)
async def get_diary_summary(
    response: Response,
    student_id: ResolvedStudent,
    handler: FromDishka[GetDiarySummaryHandler],
    quarter: Quarter,
) -> DiarySummaryResult:
    """Возвращает сводку выбранной четверти.

    Args:
        response: Ответ для установки заголовков кэша.
        handler: Композитор сводки.
        quarter: Номер четверти от 1 до 4.
        student_id: Проверенный идентификатор ученика.

    Returns:
        Средние, четвертные оценки и пропуски.

    Raises:
        HTTPException: 403 без права, 422 при неверных параметрах, 503 при сбое.
    """
    response.headers["Cache-Control"] = "private, no-store"
    try:
        return await handler.handle(
            GetDiarySummaryQuery(student_id=student_id, quarter=quarter)
        )
    except (
        JournalUnavailableError,
        HomeworkUnavailableError,
        ScheduleUnavailableError,
    ) as exc:
        raise HTTPException(503, "Service unavailable") from exc
    except ValueError as exc:
        raise HTTPException(422, "Expected quarter 1 to 4") from exc


def _public_entries(entries: DiaryEntriesResult) -> dict:
    # Явная проекция: автор, класс и служебные признаки не попадают в API.
    return {
        "attendance": [
            {
                "lesson_id": row.lesson_id,
                "student_id": str(row.student_id),
                "status": row.status,
            }
            for row in entries.attendance
        ],
        "grades": [
            {
                "lesson_id": row.lesson_id,
                "student_id": str(row.student_id),
                "grade": row.grade,
                "kind": row.kind,
            }
            for row in entries.grades
        ],
    }


@router.post("/lessons/{lesson_id}/entries")
async def record_lesson_entries(
    lesson_id: LessonId,
    body: RecordLessonEntriesBody,
    teacher: Teacher,
    handler: FromDishka[RecordLessonEntriesHandler],
) -> dict:
    """Заменяет записи урока от имени преподавателя."""
    try:
        return _public_entries(await handler.handle(lesson_id, teacher.id, body))
    except LessonCanceledError as exc:
        raise HTTPException(422, "Lesson is canceled") from exc
    except LessonRecordValidationError as exc:
        raise HTTPException(422, "Invalid lesson record data") from exc
    except LessonRecordConflictError as exc:
        raise HTTPException(409, "Lesson teacher conflict") from exc
    except LessonOwnerError as exc:
        raise HTTPException(403, "Not the lesson owner") from exc
    except LessonNotFoundError as exc:
        raise HTTPException(404, "Lesson not found") from exc
    except ScheduleUnavailableError as exc:
        raise HTTPException(503, "Schedule unavailable") from exc
    except JournalUnavailableError as exc:
        raise HTTPException(503, "Journal unavailable") from exc


@router.get("/lessons/{lesson_id}/entries")
async def get_lesson_entries(
    lesson_id: LessonId,
    teacher: Teacher,
    response: Response,
    handler: FromDishka[GetLessonEntriesHandler],
) -> dict:
    """Возвращает существующие записи урока для формы правки."""
    response.headers["Cache-Control"] = "private, no-store"
    try:
        return _public_entries(await handler.handle(lesson_id, teacher.id))
    except LessonOwnerError as exc:
        raise HTTPException(403, "Not the lesson owner") from exc
    except LessonNotFoundError as exc:
        raise HTTPException(404, "Lesson not found") from exc
    except ScheduleUnavailableError as exc:
        raise HTTPException(503, "Schedule unavailable") from exc
    except JournalUnavailableError as exc:
        raise HTTPException(503, "Journal unavailable") from exc
