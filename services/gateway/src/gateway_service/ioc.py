"""Контейнер Gateway для HTTP, скриптов и тестов без сервера."""

from collections.abc import AsyncIterator, Callable

from dishka import (
    AsyncContainer,
    Provider,
    Scope,
    alias,
    from_context,
    make_async_container,
    provide,
    provide_all,
)

from gateway_service.application.auth import (
    GetCurrentUserHandler,
    LoginHandler,
    LogoutHandler,
    RefreshHandler,
)
from gateway_service.application.backoffice import (
    CreateUserHandler,
    LinkParentStudentHandler,
    ListUsersHandler,
)
from gateway_service.application.dependent_access import ResolveDiaryStudent
from gateway_service.application.diary import GetDiaryHandler, GetDiarySummaryHandler
from gateway_service.application.homework_list import (
    HomeworkPageReader,
    ListMyHomeworkHandler,
)
from gateway_service.application.lesson_entries import (
    GetLessonEntriesHandler,
    RecordLessonEntriesHandler,
)
from gateway_service.application.my_schedule import GetMyScheduleHandler
from gateway_service.application.ports.journal import (
    DiaryReader,
    DiarySummaryReader,
    EnrollmentReader,
    LessonEntriesReader,
    LessonEntriesWriter,
)
from gateway_service.application.ports.password_service import PasswordService
from gateway_service.application.ports.schedule import (
    CalendarReader,
    LessonReader,
    ScheduleReader,
    SubjectReader,
)
from gateway_service.application.ports.token_service import TokenService
from gateway_service.application.ports.unit_of_work import UnitOfWork
from gateway_service.application.user_lookup import GetUserHandler
from gateway_service.application.user_profiles import UserProfilesHandler
from gateway_service.clients import GatewayClients, open_clients
from gateway_service.config import GatewaySettings
from gateway_service.infrastructure.journal_client import JournalClient
from gateway_service.infrastructure.schedule_client import ScheduleClient

UowFactory = Callable[[], UnitOfWork]


class ServiceNotConfigured(Exception):
    """Нет настройки необязательного внешнего сервиса для данного сценария."""


class GatewayProvider(Provider):
    scope = Scope.APP
    settings = from_context(GatewaySettings)
    uow = from_context(UowFactory)
    passwords = from_context(PasswordService)
    tokens = from_context(TokenService)

    def __init__(self, supplied: GatewayClients) -> None:
        super().__init__()
        self._supplied = supplied

    @provide
    async def clients(self, settings: GatewaySettings) -> AsyncIterator[GatewayClients]:
        async with open_clients(settings, self._supplied) as clients:
            yield clients

    @provide
    def journal(self, clients: GatewayClients) -> JournalClient:
        if clients.journal_client is None:
            raise ServiceNotConfigured
        return clients.journal_client

    diary = alias(JournalClient, provides=DiaryReader)
    summary = alias(JournalClient, provides=DiarySummaryReader)
    entries = alias(JournalClient, provides=LessonEntriesReader)
    enrollment = alias(JournalClient, provides=EnrollmentReader)

    @provide
    def writer(self, clients: GatewayClients) -> LessonEntriesWriter:
        if clients.journal_write_client is None:
            raise ServiceNotConfigured
        return clients.journal_write_client

    @provide
    def schedule(self, clients: GatewayClients) -> ScheduleClient:
        if clients.schedule_client is None:
            raise ServiceNotConfigured
        return clients.schedule_client

    lessons = alias(ScheduleClient, provides=LessonReader)
    calendar = alias(ScheduleClient, provides=CalendarReader)
    timetable = alias(ScheduleClient, provides=ScheduleReader)
    subjects = alias(ScheduleClient, provides=SubjectReader)

    @provide
    def homework(self, clients: GatewayClients) -> HomeworkPageReader:
        if clients.homework_client is None:
            raise ServiceNotConfigured
        return clients.homework_client

    # Stateless: открывает отдельный UoW при каждой проверке HTTP или WebSocket.
    current_user = provide(GetCurrentUserHandler)
    handlers = provide_all(
        LoginHandler,
        LogoutHandler,
        RefreshHandler,
        CreateUserHandler,
        LinkParentStudentHandler,
        ListUsersHandler,
        GetUserHandler,
        UserProfilesHandler,
        ResolveDiaryStudent,
        GetDiaryHandler,
        GetDiarySummaryHandler,
        GetLessonEntriesHandler,
        RecordLessonEntriesHandler,
        GetMyScheduleHandler,
        ListMyHomeworkHandler,
        scope=Scope.REQUEST,
    )


def build_container(
    settings: GatewaySettings,
    uow_factory: UowFactory,
    password_service: PasswordService,
    token_service: TokenService,
    clients: GatewayClients,
    *providers: Provider,
) -> AsyncContainer:
    return make_async_container(
        GatewayProvider(clients),
        *providers,
        context={
            GatewaySettings: settings,
            UowFactory: uow_factory,
            PasswordService: password_service,
            TokenService: token_service,
        },
    )
