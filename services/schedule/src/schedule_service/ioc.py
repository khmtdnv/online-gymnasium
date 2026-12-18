"""Сборка Schedule без зависимости от веб-фреймворка."""

from dishka import (
    AsyncContainer,
    Provider,
    Scope,
    from_context,
    make_async_container,
    provide,
    provide_all,
)
from sqlalchemy.ext.asyncio import AsyncEngine

from schedule_service.application.calendar_lessons import ListCalendarLessonsHandler
from schedule_service.application.cancel_lesson import CancelLessonHandler
from schedule_service.application.create_lesson import CreateLessonHandler
from schedule_service.application.homework_reads import (
    GetHomeworkLessonHandler,
    GetNextHomeworkLessonHandler,
    LookupHomeworkLessonsHandler,
)
from schedule_service.application.list_lessons import ListLessonsHandler
from schedule_service.application.ports.schedule_cache import ScheduleCache
from schedule_service.application.ports.unit_of_work import UnitOfWorkFactory
from schedule_service.application.subjects import ListSubjectsHandler
from schedule_service.application.teacher_lessons import ListTeacherLessonsHandler
from schedule_service.application.update_lesson import UpdateLessonHandler
from schedule_service.config import Settings


class ScheduleProvider(Provider):
    settings = from_context(Settings, scope=Scope.APP)
    uow = from_context(UnitOfWorkFactory, scope=Scope.APP)
    engine = from_context(AsyncEngine, scope=Scope.APP)
    cache = from_context(ScheduleCache, scope=Scope.APP)
    commands = provide_all(
        CreateLessonHandler,
        CancelLessonHandler,
        UpdateLessonHandler,
        scope=Scope.REQUEST,
    )
    queries = provide_all(
        ListTeacherLessonsHandler,
        ListCalendarLessonsHandler,
        ListSubjectsHandler,
        GetHomeworkLessonHandler,
        GetNextHomeworkLessonHandler,
        LookupHomeworkLessonsHandler,
        scope=Scope.REQUEST,
    )

    @provide(scope=Scope.REQUEST)
    def list_lessons(
        self, settings: Settings, uow_factory: UnitOfWorkFactory, cache: ScheduleCache
    ) -> ListLessonsHandler:
        return ListLessonsHandler(
            uow_factory=uow_factory,
            cache=cache,
            schedule_cache_ttl_seconds=settings.schedule_cache_ttl_seconds,
            schedule_cache_lock_ttl_ms=settings.schedule_cache_lock_ttl_ms,
            schedule_cache_lock_retry_delay_ms=settings.schedule_cache_lock_retry_delay_ms,
            schedule_cache_lock_retry_limit=settings.schedule_cache_lock_retry_limit,
        )


def build_container(
    settings: Settings,
    engine: AsyncEngine,
    uow_factory: UnitOfWorkFactory,
    schedule_cache: ScheduleCache,
) -> AsyncContainer:
    return make_async_container(
        ScheduleProvider(),
        context={
            Settings: settings,
            AsyncEngine: engine,
            UnitOfWorkFactory: uow_factory,
            ScheduleCache: schedule_cache,
        },
    )
