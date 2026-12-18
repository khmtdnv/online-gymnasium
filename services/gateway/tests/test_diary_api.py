"""Дневник доступен владельцу, связанному родителю и admin."""

import asyncio
from contextlib import asynccontextmanager
from datetime import UTC, date, datetime
from types import SimpleNamespace
from unittest.mock import AsyncMock
from uuid import UUID

import httpx
from fastapi import FastAPI
from gateway_di import install_di

from gateway_service.api.diary import router
from gateway_service.api.security import get_authenticated_user
from gateway_service.application.auth import GetCurrentUserResult
from gateway_service.application.teacher_lessons import ScheduleUnavailableError
from gateway_service.domain.user import Role

STUDENT_ID = UUID(int=1)
PARENT_ID = UUID(int=2)
OTHER_STUDENT_ID = UUID(int=3)
TEACHER_ID = UUID(int=4)


def make_user(user_id: UUID, role: Role) -> GetCurrentUserResult:
    """Собирает активного пользователя для подмены авторизации."""
    return GetCurrentUserResult(id=user_id, email="user@example.test", role=role)


def make_app(
    user: GetCurrentUserResult,
    *,
    journal: SimpleNamespace | None = None,
    schedule: SimpleNamespace | None = None,
    homework: SimpleNamespace | None = None,
    linked: bool = True,
) -> FastAPI:
    """Собирает приложение с подменёнными клиентами и зависимостью авторизации."""
    app = FastAPI()
    app.include_router(router)
    app.dependency_overrides[get_authenticated_user] = lambda: user

    @asynccontextmanager
    async def uow():
        yield SimpleNamespace(
            users=SimpleNamespace(
                has_parent_student_link=AsyncMock(return_value=linked),
                get_by_id=AsyncMock(
                    return_value=SimpleNamespace(
                        id=STUDENT_ID, role=Role.STUDENT, is_active=True
                    )
                ),
            )
        )

    app.state.uow_factory = uow
    app.state.journal_client = journal
    app.state.journal_write_client = None
    app.state.schedule_client = schedule
    app.state.homework_client = homework
    install_di(app)
    return app


def make_journal(
    *,
    last_entry_date: date | None = date(2026, 11, 26),
    quarter: int = 2,
    class_id: int | None = 7,
) -> SimpleNamespace:
    """Собирает фейковый клиент Journal для дневника."""
    return SimpleNamespace(
        get_current_class_id=AsyncMock(return_value=class_id),
        diary_anchor=AsyncMock(
            return_value=SimpleNamespace(
                last_entry_date=last_entry_date,
                quarter=quarter,
                quarter_from=date(2026, 11, 9),
                quarter_to=date(2026, 12, 26),
            )
        ),
        list_student_entries=AsyncMock(
            return_value=SimpleNamespace(attendance=[], grades=[])
        ),
        subject_averages=AsyncMock(return_value=[]),
        lesson_entries=AsyncMock(
            return_value=SimpleNamespace(attendance=[], grades=[])
        ),
    )


def make_calendar_lesson() -> SimpleNamespace:
    """Собирает урок для сетки дневника."""
    return SimpleNamespace(
        id=42,
        subject_id=3,
        starts_at=datetime(2026, 11, 26, 9, 0, tzinfo=UTC),
        ends_at=datetime(2026, 11, 26, 9, 45, tzinfo=UTC),
        status="planned",
    )


def make_schedule() -> SimpleNamespace:
    """Собирает фейковый клиент Schedule с уроком недели."""
    return SimpleNamespace(
        get_lesson=AsyncMock(
            return_value=SimpleNamespace(
                id=42,
                class_id=7,
                subject_id=3,
                teacher_id=TEACHER_ID,
                starts_at=datetime(2026, 11, 26, 9, 0, tzinfo=UTC),
                ends_at=datetime(2026, 11, 26, 9, 45, tzinfo=UTC),
                status="planned",
                version=1,
            )
        ),
        get_subject_names=AsyncMock(return_value={}),
        list_calendar_lessons=AsyncMock(return_value=[]),
    )


def make_homework() -> SimpleNamespace:
    """Собирает фейковый клиент Homework."""
    return SimpleNamespace(
        list_my_homework=AsyncMock(
            return_value=SimpleNamespace(
                items=[],
                total=0,
                date_from=date(2026, 11, 23),
                date_to=date(2026, 11, 28),
            )
        )
    )


def call(app: FastAPI, method: str, path: str, **kwargs):
    """Выполняет HTTP-запрос через ASGI."""

    async def run():
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app, raise_app_exceptions=False),
            base_url="http://test",
        ) as client:
            return await client.request(method, path, **kwargs)

    return asyncio.run(run())


def test_student_gets_own_diary_week() -> None:
    """Ученик без student_id получает свою неделю."""
    journal = make_journal()
    schedule = make_schedule()
    app = make_app(
        make_user(STUDENT_ID, Role.STUDENT),
        journal=journal,
        schedule=schedule,
        homework=make_homework(),
    )
    response = call(app, "GET", "/api/v1/diary")
    assert response.status_code == 200
    assert response.headers["cache-control"] == "private, no-store"
    payload = response.json()
    assert payload["week_start"] == "2026-11-23"
    assert payload["quarter"] == 2
    assert payload["demo_cutoff"] == "2026-11-26"
    assert payload["summary"]["quarter"] == 2
    # Сетка запрашивается классом ученика: контракт calendar-lessons требует
    # ровно одного владельца (класс или учитель), оба None — 503.
    journal.get_current_class_id.assert_awaited_once_with(STUDENT_ID)
    assert schedule.list_calendar_lessons.await_args.kwargs["class_id"] == 7
    assert schedule.list_calendar_lessons.await_args.kwargs["teacher_id"] is None


def test_graded_homework_appears_in_diary() -> None:
    """Оценка за проверенное ДЗ возвращается в записи соответствующего урока."""
    schedule = make_schedule()
    schedule.list_calendar_lessons.return_value = [make_calendar_lesson()]
    schedule.get_subject_names.return_value = {3: "Математика"}
    homework = make_homework()
    homework.list_my_homework.return_value = SimpleNamespace(
        items=[
            SimpleNamespace(
                due_lesson_id=42,
                latest_answer_status="graded",
                grade=5,
            )
        ],
        total=1,
        date_from=date(2026, 11, 23),
        date_to=date(2026, 11, 28),
    )
    app = make_app(
        make_user(STUDENT_ID, Role.STUDENT),
        journal=make_journal(),
        schedule=schedule,
        homework=homework,
    )

    response = call(app, "GET", "/api/v1/diary")

    assert response.status_code == 200
    lesson = response.json()["lessons"][0]
    assert lesson["homework_status"] == "graded"
    assert lesson["homework_grade"] == 5
    assert lesson["subject_name"] == "Математика"
    schedule.get_subject_names.assert_awaited_once_with([3])


def test_missing_subject_name_keeps_diary_available() -> None:
    """Неизвестный предмет возвращает null, а не скрывает уроки."""
    schedule = make_schedule()
    schedule.list_calendar_lessons.return_value = [make_calendar_lesson()]
    app = make_app(
        make_user(STUDENT_ID, Role.STUDENT),
        journal=make_journal(),
        schedule=schedule,
        homework=make_homework(),
    )

    response = call(app, "GET", "/api/v1/diary")

    assert response.status_code == 200
    assert response.json()["lessons"][0]["subject_name"] is None
    schedule.get_subject_names.assert_awaited_once_with([3])


def test_subject_lookup_failure_keeps_diary_available() -> None:
    """Сбой необязательного lookup не ломает дневник и его основные данные."""
    schedule = make_schedule()
    schedule.list_calendar_lessons.return_value = [make_calendar_lesson()]
    schedule.get_subject_names.side_effect = ScheduleUnavailableError
    app = make_app(
        make_user(STUDENT_ID, Role.STUDENT),
        journal=make_journal(),
        schedule=schedule,
        homework=make_homework(),
    )

    response = call(app, "GET", "/api/v1/diary")

    assert response.status_code == 200
    assert response.json()["lessons"][0]["subject_name"] is None


def test_classless_student_gets_empty_grid() -> None:
    """Без текущего класса — пустая сетка, сводка из Journal живёт."""
    app = make_app(
        make_user(STUDENT_ID, Role.STUDENT),
        journal=make_journal(class_id=None),
        schedule=make_schedule(),
        homework=make_homework(),
    )
    response = call(app, "GET", "/api/v1/diary")
    assert response.status_code == 200
    payload = response.json()
    assert payload["lessons"] == []
    assert payload["summary"]["quarter"] == 2


def test_student_cannot_read_other_diary() -> None:
    """Ученик с чужим student_id получает 403."""
    app = make_app(
        make_user(STUDENT_ID, Role.STUDENT),
        journal=make_journal(),
        schedule=make_schedule(),
        homework=make_homework(),
    )
    response = call(
        app, "GET", "/api/v1/diary", params={"student_id": str(OTHER_STUDENT_ID)}
    )
    assert response.status_code == 403


def test_parent_requires_student_id() -> None:
    """Родитель без student_id получает 422."""
    app = make_app(
        make_user(PARENT_ID, Role.PARENT),
        journal=make_journal(),
        schedule=make_schedule(),
        homework=make_homework(),
    )
    response = call(app, "GET", "/api/v1/diary")
    assert response.status_code == 422


def test_parent_reads_linked_child_diary() -> None:
    """Родитель связанного ученика получает дневник с именем предмета."""
    schedule = make_schedule()
    schedule.list_calendar_lessons.return_value = [make_calendar_lesson()]
    schedule.get_subject_names.return_value = {3: "Математика"}
    app = make_app(
        make_user(PARENT_ID, Role.PARENT),
        journal=make_journal(),
        schedule=schedule,
        homework=make_homework(),
        linked=True,
    )
    response = call(app, "GET", "/api/v1/diary", params={"student_id": str(STUDENT_ID)})
    assert response.status_code == 200
    assert response.json()["quarter"] == 2
    assert response.json()["lessons"][0]["subject_name"] == "Математика"


def test_parent_unlinked_child_denied() -> None:
    """Родитель без связи с учеником получает 403."""
    app = make_app(
        make_user(PARENT_ID, Role.PARENT),
        journal=make_journal(),
        schedule=make_schedule(),
        homework=make_homework(),
        linked=False,
    )
    response = call(app, "GET", "/api/v1/diary", params={"student_id": str(STUDENT_ID)})
    assert response.status_code == 403


def test_diary_rejects_non_monday_week_start() -> None:
    """week_start не-понедельник отклоняется 422."""
    app = make_app(
        make_user(STUDENT_ID, Role.STUDENT),
        journal=make_journal(),
        schedule=make_schedule(),
        homework=make_homework(),
    )
    response = call(app, "GET", "/api/v1/diary", params={"week_start": "2026-11-27"})
    assert response.status_code == 422


def test_diary_summary_for_quarter() -> None:
    """Сводка четверти возвращает средние и пропуски."""
    journal = make_journal()
    app = make_app(
        make_user(STUDENT_ID, Role.STUDENT),
        journal=journal,
        schedule=make_schedule(),
        homework=make_homework(),
    )
    response = call(app, "GET", "/api/v1/diary/summary", params={"quarter": 2})
    assert response.status_code == 200
    assert response.json()["quarter"] == 2
    journal.subject_averages.assert_awaited_once_with(STUDENT_ID, 2)


def test_diary_summary_requires_valid_quarter() -> None:
    """Номер четверти вне 1–4 отклоняется 422."""
    app = make_app(
        make_user(STUDENT_ID, Role.STUDENT),
        journal=make_journal(),
        schedule=make_schedule(),
        homework=make_homework(),
    )
    response = call(app, "GET", "/api/v1/diary/summary", params={"quarter": 5})
    assert response.status_code == 422


def test_diary_unavailable_without_clients() -> None:
    """Без клиентов зависимостей страница возвращает 503."""
    app = make_app(make_user(STUDENT_ID, Role.STUDENT))
    response = call(app, "GET", "/api/v1/diary")
    assert response.status_code == 503
