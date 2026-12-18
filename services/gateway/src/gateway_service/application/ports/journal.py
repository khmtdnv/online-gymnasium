"""Контракты Journal со стороны потребителя. Чтение не даёт прав на запись."""

from datetime import date
from enum import Enum
from typing import Literal, Protocol
from uuid import UUID

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field


class JournalUnavailableError(Exception):
    """Journal не подтвердил данные или нарушил контракт ответа."""


class CurrentClassPeriod(BaseModel):
    """Проверенный открытый период именно запрошенного ученика."""

    model_config = ConfigDict(extra="forbid", frozen=True)
    id: int = Field(strict=True, ge=1)
    student_id: UUID
    class_id: int = Field(strict=True, ge=1, le=2147483647)
    joined_at: AwareDatetime
    left_at: AwareDatetime | None


class AttendanceStatus(str, Enum):
    """Посещаемость урока; «не отмечено» — отсутствие строки."""

    PRESENT = "present"
    ABSENT_SICK = "absent_sick"
    ABSENT_EXCUSED = "absent_excused"
    ABSENT_UNEXCUSED = "absent_unexcused"


class GradeKind(str, Enum):
    """Тип оценки за урок из закрытого словаря."""

    ORAL = "oral"
    WRITTEN = "written"
    CONTROL = "control"


class DiaryAttendanceEntry(BaseModel):
    """Проверенная строка посещаемости из Journal."""

    model_config = ConfigDict(extra="forbid", frozen=True)
    lesson_id: int = Field(strict=True, ge=1, le=2147483647)
    lesson_date: date
    class_id: int = Field(strict=True, ge=1, le=2147483647)
    student_id: UUID
    status: AttendanceStatus
    author_id: UUID
    generator: bool = Field(strict=True)
    created_at: AwareDatetime
    updated_at: AwareDatetime


class DiaryGradeEntry(BaseModel):
    """Проверенная строка оценки за урок из Journal."""

    model_config = ConfigDict(extra="forbid", frozen=True)
    lesson_id: int = Field(strict=True, ge=1, le=2147483647)
    lesson_date: date
    class_id: int = Field(strict=True, ge=1, le=2147483647)
    subject_id: int = Field(strict=True, ge=1, le=2147483647)
    student_id: UUID
    grade: int = Field(strict=True, ge=2, le=5)
    kind: GradeKind
    author_id: UUID
    generator: bool = Field(strict=True)
    created_at: AwareDatetime
    updated_at: AwareDatetime


class DiaryEntriesResult(BaseModel):
    """Посещаемость и оценки окна дат, проверенные контрактом Journal."""

    model_config = ConfigDict(extra="forbid", frozen=True)
    attendance: list[DiaryAttendanceEntry]
    grades: list[DiaryGradeEntry]


class DiaryAnchorResult(BaseModel):
    """Якорь дневника: дата последней записи и четверть опорной даты."""

    model_config = ConfigDict(extra="forbid", frozen=True)
    last_entry_date: date | None
    quarter: int = Field(strict=True, ge=1, le=4)
    quarter_from: date
    quarter_to: date


class SubjectAverageEntry(BaseModel):
    """Средняя и четвертная оценка по одному предмету."""

    model_config = ConfigDict(extra="forbid", frozen=True)
    subject_id: int = Field(strict=True, ge=1, le=2147483647)
    average: float = Field(strict=True, ge=2, le=5)
    grade_count: int = Field(strict=True, ge=1)
    quarter_grade: int = Field(strict=True, ge=2, le=5)


class LessonRecordValidationError(Exception):
    """Journal отверг данные записи урока; статус 422 проксируется."""


class LessonRecordConflictError(Exception):
    """Journal сообщил о конфликте учителя; статус 409 проксируется."""


class LessonContextBody(BaseModel):
    """Провалидированный Gateway'ем контекст урока в команде записи."""

    model_config = ConfigDict(extra="forbid")
    class_id: int = Field(ge=1, le=2147483647)
    subject_id: int = Field(ge=1, le=2147483647)
    lesson_date: date
    status: Literal["planned"]
    teacher_id: UUID


class AttendanceEntryBody(BaseModel):
    """Посещаемость одного ученика в пакете записи урока."""

    model_config = ConfigDict(extra="forbid")
    student_id: UUID
    status: AttendanceStatus


class GradeEntryBody(BaseModel):
    """Оценка одного ученика в пакете записи урока."""

    model_config = ConfigDict(extra="forbid")
    student_id: UUID
    kind: GradeKind
    grade: int = Field(ge=2, le=5)


class RecordLessonEntriesBody(BaseModel):
    """Тело команды записи урока без lesson_id (он в адресе)."""

    model_config = ConfigDict(extra="forbid")
    context: LessonContextBody
    attendance: list[AttendanceEntryBody] = Field(max_length=50)
    grades: list[GradeEntryBody] = Field(max_length=100)


class LessonRecordResult(DiaryEntriesResult):
    """Состояние записей урока после пакет-замены."""


class EnrollmentReader(Protocol):
    async def get_current_class_id(self, student_id: UUID) -> int | None: ...
    async def get_class_names(self, class_ids: list[int]) -> dict[int, str]: ...


class DiarySummaryReader(Protocol):
    async def diary_anchor(
        self, student_id: UUID, reference: date | None = None
    ) -> DiaryAnchorResult: ...
    async def list_student_entries(
        self,
        student_id: UUID,
        *,
        date_from: date | None = None,
        date_to: date | None = None,
        quarter: int | None = None,
    ) -> DiaryEntriesResult: ...
    async def subject_averages(
        self, student_id: UUID, quarter: int
    ) -> list[SubjectAverageEntry]: ...


class DiaryReader(DiarySummaryReader, Protocol):
    async def get_current_class_id(self, student_id: UUID) -> int | None: ...


class LessonEntriesReader(Protocol):
    async def lesson_entries(self, lesson_id: int) -> DiaryEntriesResult: ...


class LessonEntriesWriter(Protocol):
    async def record_lesson_entries(
        self, lesson_id: int, body: RecordLessonEntriesBody, teacher_id: UUID
    ) -> LessonRecordResult: ...
