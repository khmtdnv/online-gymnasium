"""Правила доступа к дневнику не зависят от HTTP и пути запроса."""

from collections.abc import Callable
from uuid import UUID

from gateway_service.application.auth import GetCurrentUserResult
from gateway_service.application.ports.unit_of_work import UnitOfWork
from gateway_service.domain.user import Role


async def check_dependent_access(
    viewer: GetCurrentUserResult, student_id: UUID, uow: UnitOfWork
) -> bool:
    """Проверяет право на данные ученика в рамках одной транзакции UoW.

    Родителю разрешены только ученики из `parent_student_links`;
    ученику — только собственные данные; админу — любые.

    Args:
        viewer: Активный пользователь после проверки JWT и БД Gateway.
        student_id: Ученик, к чьим данным запрашивается доступ.
        uow: Открытая транзакция Gateway для чтения связей.

    Returns:
        True, если доступ разрешён.
    """
    if viewer.role == Role.PARENT:
        return await uow.users.has_parent_student_link(viewer.id, student_id)
    return viewer.role == Role.ADMIN or (
        viewer.role == Role.STUDENT and viewer.id == student_id
    )


class StudentRequiredError(Exception):
    pass


class DiaryAccessDeniedError(Exception):
    pass


class ResolveDiaryStudent:
    def __init__(self, uow_factory: Callable[[], UnitOfWork]) -> None:
        self._uow_factory = uow_factory

    async def handle(
        self, viewer: GetCurrentUserResult, student_id: UUID | None
    ) -> UUID:
        if viewer.role == Role.STUDENT:
            if student_id is not None and student_id != viewer.id:
                raise DiaryAccessDeniedError
            return viewer.id
        if student_id is None:
            raise StudentRequiredError
        async with self._uow_factory() as uow:
            if not await check_dependent_access(viewer, student_id, uow):
                raise DiaryAccessDeniedError
        return student_id
