"""Сборка приложения не требует ASGI, а запрос ещё не открывает транзакцию."""

import asyncio
from unittest.mock import Mock

import pytest

from journal_service.application.classes import CreateClassHandler, ListClassesHandler
from journal_service.config import JournalSettings
from journal_service.ioc import build_container


@pytest.mark.parametrize("handler_type", [CreateClassHandler, ListClassesHandler])
def test_scope_without_http_or_early_transaction(handler_type) -> None:
    factory = Mock()
    container = build_container(
        JournalSettings(
            database_url="unused", backoffice_service_token="test", _env_file=None
        ),
        factory,
    )

    async def run():
        try:
            async with container() as scope:
                first = await scope.get(handler_type)
                assert first is await scope.get(handler_type)
            async with container() as scope:
                second = await scope.get(handler_type)
            assert isinstance(first, handler_type)
            assert first is not second
            assert first._uow_factory is factory
            factory.assert_not_called()
        finally:
            await container.close()

    asyncio.run(run())
