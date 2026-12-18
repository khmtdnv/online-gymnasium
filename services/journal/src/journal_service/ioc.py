"""Граф зависимостей Journal: сборка сценариев без приложения FastAPI."""

from collections.abc import AsyncIterator, Awaitable, Callable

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

from journal_service.application.add_student_to_class import AddStudentToClassHandler
from journal_service.application.class_periods import (
    GetCurrentPeriodForStudentHandler,
    ListCurrentPeriodsForClassHandler,
    ListPeriodsForStudentHandler,
)
from journal_service.application.classes import (
    CreateClassHandler,
    ListClassesHandler,
    LookupClassesHandler,
)
from journal_service.application.end_student_class_period import (
    EndStudentClassPeriodHandler,
)
from journal_service.application.homework_reads import CheckTeacherClassHandler
from journal_service.application.lesson_records import (
    GetLastEntryDateHandler,
    GetSubjectAveragesHandler,
    ListLessonEntriesHandler,
    ListStudentDiaryEntriesHandler,
    RecordLessonEntriesHandler,
)
from journal_service.application.ports.errors import UserLookupUnavailableError
from journal_service.application.ports.gateway_user_reader import GatewayUserReader
from journal_service.application.ports.unit_of_work import UnitOfWork
from journal_service.application.teacher_classes import (
    AssignTeacherToClassHandler,
    ListClassesForTeacherHandler,
    UnassignTeacherFromClassHandler,
)
from journal_service.application.transfer_student_to_class import (
    TransferStudentToClassHandler,
)
from journal_service.config import JournalSettings
from journal_service.infrastructure.gateway_user_reader import HttpGatewayUserReader

UowFactory = Callable[[], UnitOfWork]
ReadinessCheck = Callable[[], Awaitable[None]]


class JournalProvider(Provider):
    scope = Scope.APP
    settings = from_context(JournalSettings)
    uow_factory = from_context(UowFactory)
    readiness = from_context(ReadinessCheck)

    commands = provide_all(
        CreateClassHandler,
        AddStudentToClassHandler,
        TransferStudentToClassHandler,
        EndStudentClassPeriodHandler,
        AssignTeacherToClassHandler,
        UnassignTeacherFromClassHandler,
        RecordLessonEntriesHandler,
        scope=Scope.REQUEST,
    )
    queries = provide_all(
        ListClassesHandler,
        LookupClassesHandler,
        GetCurrentPeriodForStudentHandler,
        ListPeriodsForStudentHandler,
        ListCurrentPeriodsForClassHandler,
        CheckTeacherClassHandler,
        ListClassesForTeacherHandler,
        ListLessonEntriesHandler,
        ListStudentDiaryEntriesHandler,
        GetLastEntryDateHandler,
        GetSubjectAveragesHandler,
        scope=Scope.REQUEST,
    )

    def __init__(self, reader: GatewayUserReader | None) -> None:
        super().__init__()
        self._reader = reader

    @provide
    async def gateway_reader(
        self, settings: JournalSettings
    ) -> AsyncIterator[GatewayUserReader]:
        if self._reader is not None:
            yield self._reader
            return
        if not settings.gateway_base_url or not settings.gateway_service_token:
            raise UserLookupUnavailableError
        client = httpx.AsyncClient(
            base_url=settings.gateway_base_url, timeout=5.0, follow_redirects=False
        )
        try:
            yield HttpGatewayUserReader(client, settings.gateway_service_token)
        finally:
            await client.aclose()


async def _not_configured() -> None:
    raise OSError("Readiness check is not configured")


def build_container(
    settings: JournalSettings,
    uow_factory: UowFactory,
    *providers: Provider,
    readiness_check: ReadinessCheck | None = None,
    gateway_user_reader: GatewayUserReader | None = None,
) -> AsyncContainer:
    return make_async_container(
        JournalProvider(gateway_user_reader),
        *providers,
        context={
            JournalSettings: settings,
            UowFactory: uow_factory,
            ReadinessCheck: readiness_check
            if readiness_check is not None
            else _not_configured,
        },
    )
