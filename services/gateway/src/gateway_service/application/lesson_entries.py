"""Владение уроком проверяется у Schedule до любого обращения в Journal."""

from uuid import UUID

from gateway_service.application.diary import SCHOOL_TIMEZONE
from gateway_service.application.ports.journal import (
    DiaryEntriesResult,
    LessonContextBody,
    LessonEntriesReader,
    LessonEntriesWriter,
    LessonRecordResult,
    RecordLessonEntriesBody,
)
from gateway_service.application.ports.schedule import LessonReader
from gateway_service.application.teacher_lessons import LessonInfo


class LessonNotFoundError(Exception):
    pass


class LessonOwnerError(Exception):
    pass


class LessonCanceledError(Exception):
    pass


async def _owned_lesson(
    schedule: LessonReader, lesson_id: int, teacher_id: UUID
) -> LessonInfo:
    lesson = await schedule.get_lesson(lesson_id)
    if lesson is None:
        raise LessonNotFoundError
    if lesson.teacher_id != teacher_id:
        raise LessonOwnerError
    return lesson


class GetLessonEntriesHandler:
    def __init__(self, schedule: LessonReader, journal: LessonEntriesReader) -> None:
        self._schedule = schedule
        self._journal = journal

    async def handle(self, lesson_id: int, teacher_id: UUID) -> DiaryEntriesResult:
        await _owned_lesson(self._schedule, lesson_id, teacher_id)
        return await self._journal.lesson_entries(lesson_id)


class RecordLessonEntriesHandler:
    def __init__(self, schedule: LessonReader, writer: LessonEntriesWriter) -> None:
        self._schedule = schedule
        self._writer = writer

    async def handle(
        self, lesson_id: int, teacher_id: UUID, body: RecordLessonEntriesBody
    ) -> LessonRecordResult:
        lesson = await _owned_lesson(self._schedule, lesson_id, teacher_id)
        if lesson.status != "planned":
            raise LessonCanceledError
        # Старые клиенты передают context, но источник истины — расписание и JWT.
        trusted = LessonContextBody(
            teacher_id=teacher_id,
            class_id=lesson.class_id,
            subject_id=lesson.subject_id,
            lesson_date=lesson.starts_at.astimezone(SCHOOL_TIMEZONE).date(),
            status="planned",
        )
        command = body.model_copy(update={"context": trusted})
        return await self._writer.record_lesson_entries(lesson_id, command, teacher_id)
