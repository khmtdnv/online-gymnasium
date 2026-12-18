"""Journal отличает отсутствие периода от недоступного/некорректного ответа."""

import asyncio
from uuid import UUID

import httpx
import pytest


def test_journal_client_checks_subject_and_batch_contract():
    from gateway_service.application.ports.journal import JournalUnavailableError
    from gateway_service.infrastructure.journal_client import JournalClient

    async def run():
        mode = "missing"

        def respond(request):
            assert request.headers["Authorization"] == "Bearer read-only"
            if request.url.path.endswith("/lookup"):
                return httpx.Response(
                    200,
                    json=[]
                    if mode == "bad"
                    else [
                        {
                            "id": 7,
                            "name": "7А",
                            "study_year": 2026,
                            "created_at": "2026-10-21T00:00:00Z",
                        }
                    ],
                )
            if mode == "missing":
                return httpx.Response(404)
            return httpx.Response(
                200,
                json={
                    "id": 1,
                    "student_id": str(UUID(int=2)),
                    "class_id": 7,
                    "joined_at": "2026-10-21T00:00:00Z",
                    "left_at": None,
                },
            )

        async with httpx.AsyncClient(
            transport=httpx.MockTransport(respond), base_url="http://journal"
        ) as http:
            client = JournalClient(http, "read-only")
            assert await client.get_current_class_id(UUID(int=1)) is None
            assert await client.get_class_names([7]) == {7: "7А"}
            mode = "bad"
            with pytest.raises(JournalUnavailableError):
                await client.get_current_class_id(UUID(int=1))
            with pytest.raises(JournalUnavailableError):
                await client.get_class_names([7])

    asyncio.run(run())


def test_diary_methods_belong_to_the_client_class():
    """Методы дневника обязаны жить на JournalClient, не на моделях.

    Регрессия: методы diary_anchor/list_student_entries/subject_averages/
    lesson_entries однажды оказались вложенными в pydantic-модель
    LessonRecordResult — фейковые юнит-тесты обработчиков этого не
    заметили, и ошибка всплыла только на интеграционном стенде.
    """
    import ast
    from pathlib import Path

    source = Path(
        __import__(
            "gateway_service.infrastructure.journal_client", fromlist=["x"]
        ).__file__
    ).read_text()
    tree = ast.parse(source)
    classes = {
        node.name: {
            child.name
            for child in node.body
            if isinstance(child, (ast.FunctionDef, ast.AsyncFunctionDef))
        }
        for node in ast.walk(tree)
        if isinstance(node, ast.ClassDef)
    }
    journal = classes["JournalClient"]
    for name in (
        "diary_anchor",
        "list_student_entries",
        "subject_averages",
        "lesson_entries",
    ):
        assert name in journal, f"JournalClient lost the method {name}"
    for other, members in classes.items():
        if other != "JournalClient":
            assert not {"diary_anchor", "lesson_entries"} & members, (
                f"diary methods leaked into {other}"
            )
