"""Чтение справочника в короткой транзакции."""

from schedule_service.application.ports.unit_of_work import UnitOfWorkFactory
from schedule_service.domain.subject import Subject


class ListSubjectsHandler:
    def __init__(self, uow_factory: UnitOfWorkFactory) -> None:
        self._uow_factory = uow_factory

    async def handle(self, ids: list[int] | None = None) -> list[Subject]:
        async with self._uow_factory() as uow:
            if ids is None:
                return await uow.subjects.list_all()
            return await uow.subjects.get_many(ids)
