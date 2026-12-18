"""Чтения Schedule: независимые права на урок, календарь и справочник."""

from datetime import date, datetime
from typing import Literal, Protocol
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from gateway_service.application.teacher_lessons import LessonInfo

HHMM_PATTERN = r"^([01]\d|2[0-3]):[0-5]\d$"


class SchoolPeriod(BaseModel):
    """Один период учебного дня в местном школьном времени HH:MM."""

    model_config = ConfigDict(frozen=True, extra="forbid")

    number: int = Field(strict=True, ge=1, le=7)
    start_at: str = Field(pattern=HHMM_PATTERN)
    end_at: str = Field(pattern=HHMM_PATTERN)


class SchoolPeriods(BaseModel):
    """Контракт сетки периодов; единственный владелец — сервис Schedule."""

    model_config = ConfigDict(frozen=True, extra="forbid")

    timezone: Literal["Asia/Yekaterinburg"]
    effective_from: date
    periods: list[SchoolPeriod]


class LessonReader(Protocol):
    async def get_lesson(self, lesson_id: int) -> LessonInfo | None: ...


class SubjectReader(Protocol):
    async def get_subject_names(
        self, subject_ids: list[int]
    ) -> dict[int, str | None]: ...


class CalendarReader(SubjectReader, Protocol):
    async def list_calendar_lessons(
        self,
        *,
        class_id: int | None,
        teacher_id: UUID | None,
        starts_at_from: datetime,
        starts_at_until: datetime,
    ) -> list[LessonInfo]: ...


class ScheduleReader(CalendarReader, Protocol):
    async def get_school_periods(self) -> SchoolPeriods: ...
