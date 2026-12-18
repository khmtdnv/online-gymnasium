"""Граф Homework без ASGI. Пулы и лимиты общие, сценарии на одну операцию."""

from __future__ import annotations

from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import AsyncExitStack, asynccontextmanager
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import TYPE_CHECKING, BinaryIO
from uuid import UUID

import anyio
import httpx
from dishka import (
    AsyncContainer,
    Provider,
    Scope,
    from_context,
    make_async_container,
    provide,
    provide_all,
)

from homework_service.application import file_access
from homework_service.application.homework import CreateHomeworkHandler
from homework_service.application.homework_answer_files import (
    HomeworkAnswerFilesHandler,
)
from homework_service.application.homework_answers import (
    ReadHomeworkAnswersHandler,
    ReviewHomeworkAnswerHandler,
    SubmitHomeworkAnswerHandler,
)
from homework_service.application.homework_files import (
    GetHomeworkFileHandler,
    UploadHomeworkFileHandler,
)
from homework_service.application.homework_list import ListMyHomeworkHandler
from homework_service.application.ports.file_storage import FileStorage
from homework_service.application.ports.journal_reader import JournalReader
from homework_service.application.ports.schedule_reader import ScheduleReader
from homework_service.application.ports.unit_of_work import UnitOfWork
from homework_service.application.student_lessons import GetStudentLessonHandler
from homework_service.application.student_reads import (
    GetStudentHomeworkHandler,
    ListStudentHomeworkHandler,
)
from homework_service.application.teacher_lessons import GetTeacherLessonHandler
from homework_service.config import HomeworkSettings
from homework_service.infrastructure.journal_client import HttpJournalReader
from homework_service.infrastructure.schedule_client import HttpScheduleReader

if TYPE_CHECKING:
    from homework_service.application.homework_files import HomeworkFileResult
    from homework_service.domain.homework import Homework
    from homework_service.domain.homework_file import HomeworkFile
    from homework_service.infrastructure.minio_file_storage import MinioFileStorage


def create_file_storage(settings: HomeworkSettings) -> MinioFileStorage | None:
    """Подключает SDK только при включённом хранилище.

    Args:
        settings: Настройки процесса, включая необязательный MinIO.

    Returns:
        Адаптер приватного bucket либо None без настроек файлов.
    """
    if not all(
        (
            settings.minio_endpoint,
            settings.minio_bucket,
            settings.minio_access_key,
            settings.minio_secret_key,
        )
    ):
        return None
    from homework_service.infrastructure.minio_file_storage import (
        create_file_storage as build_storage,
    )

    return build_storage(settings)


UowFactory = Callable[[], UnitOfWork]
Clock = Callable[[], datetime]
DatabaseProbe = Callable[[], Awaitable[None]]


class DependencyUnavailable(Exception):
    """Для запрошенного сценария не настроен внешний адаптер."""


@dataclass(slots=True)
class Resources:
    schedule: ScheduleReader | None
    journal: JournalReader | None
    storage: FileStorage | None
    upload_limiter: anyio.CapacityLimiter


@asynccontextmanager
async def open_resources(settings: HomeworkSettings) -> AsyncIterator[Resources]:
    async with AsyncExitStack() as stack:

        async def open_client(url: str) -> httpx.AsyncClient:
            return await stack.enter_async_context(
                httpx.AsyncClient(base_url=url, timeout=5.0, follow_redirects=False)
            )

        storage = create_file_storage(settings)
        if storage is not None:
            stack.callback(storage.close)
        schedule = journal = None
        if settings.schedule_base_url and settings.schedule_service_token:
            schedule = HttpScheduleReader(
                await open_client(settings.schedule_base_url),
                settings.schedule_service_token,
            )
        if settings.journal_base_url and settings.journal_service_token:
            journal = HttpJournalReader(
                await open_client(settings.journal_base_url),
                settings.journal_service_token,
            )
        yield Resources(schedule, journal, storage, anyio.CapacityLimiter(2))


class HomeworkProvider(Provider):
    scope = Scope.APP
    settings = from_context(HomeworkSettings)
    uow = from_context(UowFactory)
    probe = from_context(DatabaseProbe)
    clock = from_context(Clock)

    @provide
    async def resources(self, settings: HomeworkSettings) -> AsyncIterator[Resources]:
        async with open_resources(settings) as resources:
            yield resources

    @provide
    def schedule(self, resources: Resources) -> ScheduleReader:
        if resources.schedule is None:
            raise DependencyUnavailable
        return resources.schedule

    @provide
    def journal(self, resources: Resources) -> JournalReader:
        if resources.journal is None:
            raise DependencyUnavailable
        return resources.journal

    @provide
    def storage(self, resources: Resources) -> FileStorage:
        if resources.storage is None:
            raise DependencyUnavailable
        return resources.storage

    @provide
    def file_download_limiter(self) -> anyio.CapacityLimiter:
        return anyio.CapacityLimiter(2)

    @provide(scope=Scope.REQUEST)
    def file_reader(
        self, uow: UowFactory, journal: JournalReader, schedule: ScheduleReader
    ) -> GetHomeworkFileHandler:
        return GetHomeworkFileHandler(uow, journal, schedule)

    @provide(scope=Scope.REQUEST)
    def answer_files(
        self,
        uow: UowFactory,
        journal: JournalReader,
        schedule: ScheduleReader,
        resources: Resources,
    ) -> HomeworkAnswerFilesHandler:
        from homework_service.infrastructure.file_validation import validate_file

        return HomeworkAnswerFilesHandler(
            uow,
            journal,
            schedule,
            validate_file,
            resources.storage,
            resources.upload_limiter,
        )

    @provide(scope=Scope.REQUEST)
    def upload(
        self,
        uow_factory: UowFactory,
        journal_reader: JournalReader,
        schedule_reader: ScheduleReader,
        resources: Resources,
        storage: FileStorage,
    ) -> UploadHomeworkFileHandler:
        from homework_service.infrastructure import file_upload

        limiter = resources.upload_limiter

        async def check_teacher_access(teacher_id: UUID, homework: Homework) -> None:
            """Проверяет преподавателя через текущие данные владельцев."""
            await file_access.check_teacher_access(
                teacher_id, homework, schedule_reader, journal_reader
            )

        async def save_file(
            file: HomeworkFile, stream: BinaryIO
        ) -> tuple[str, datetime]:
            """Ограничивает число одновременных проверок и загрузок."""
            return await file_upload.save_file(
                file, stream, uow_factory, storage, limiter=limiter
            )

        async def finish_upload(
            file: HomeworkFile, storage_key: str, started_at: datetime
        ) -> HomeworkFileResult:
            """Фиксирует готовность вложения короткой транзакцией."""
            return await file_upload.finish_upload(
                file, storage_key, started_at, uow_factory, storage
            )

        return UploadHomeworkFileHandler(
            uow_factory, check_teacher_access, save_file, finish_upload
        )

    handlers = provide_all(
        CreateHomeworkHandler,
        GetTeacherLessonHandler,
        GetStudentLessonHandler,
        ListStudentHomeworkHandler,
        GetStudentHomeworkHandler,
        ListMyHomeworkHandler,
        SubmitHomeworkAnswerHandler,
        ReadHomeworkAnswersHandler,
        ReviewHomeworkAnswerHandler,
        scope=Scope.REQUEST,
    )


def utc_now() -> datetime:
    return datetime.now(UTC)


def build_container(
    settings: HomeworkSettings,
    uow_factory: UowFactory,
    database_probe: DatabaseProbe,
    *providers: Provider,
    clock: Clock = utc_now,
) -> AsyncContainer:
    return make_async_container(
        HomeworkProvider(),
        *providers,
        context={
            HomeworkSettings: settings,
            UowFactory: uow_factory,
            DatabaseProbe: database_probe,
            Clock: clock,
        },
    )


def override_handler[T](handler: type[T], instance: T) -> Provider:
    """Подключить готовый сценарий к контейнеру без изменения фабрики приложения."""
    provider = Provider(scope=Scope.REQUEST)
    provider.provide(lambda: instance, provides=handler, override=True)
    return provider
