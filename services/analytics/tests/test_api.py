from datetime import UTC, date, datetime
from pathlib import Path
from unittest.mock import Mock

from fastapi.testclient import TestClient

from analytics_service.application.workload import ClassDailyWorkload


class FakeWorkloadRepository:
    def __init__(self, workload: ClassDailyWorkload | None) -> None:
        self._workload = workload

    async def get(
        self,
        *,
        class_id: int,
        day: date,
    ) -> ClassDailyWorkload | None:
        return self._workload


class FailingWorkloadRepository:
    async def get(
        self,
        *,
        class_id: int,
        day: date,
    ) -> ClassDailyWorkload | None:
        raise RuntimeError("ClickHouse connection refused")


def build_workload_app(repository_factory, audit_repository_factory=lambda: None):
    """Собирает приложение с сервисным секретом для внутренних маршрутов."""
    from analytics_service.api.app import create_app

    return create_app(
        repository_factory,
        audit_repository_factory=audit_repository_factory,
        audit_service_token=WORKLOAD_TEST_TOKEN,
    )


WORKLOAD_TEST_TOKEN = "test-read"
INTERNAL_HEADERS = {"Authorization": f"Bearer {WORKLOAD_TEST_TOKEN}"}


def workload() -> ClassDailyWorkload:
    return ClassDailyWorkload(
        class_id=10,
        day=date(2026, 10, 2),
        planned_lessons_count=1,
        planned_minutes=60,
        refreshed_at=datetime(2026, 9, 19, 8, tzinfo=UTC),
    )


def test_get_workload_returns_materialized_result() -> None:
    app = build_workload_app(lambda: FakeWorkloadRepository(workload()))

    with TestClient(app) as client:
        response = client.get(
            "/internal/workload",
            params={"class_id": 10, "day": "2026-10-02"},
            headers=INTERNAL_HEADERS,
        )

    assert response.status_code == 200
    assert response.json() == {
        "class_id": 10,
        "day": "2026-10-02",
        "planned_lessons_count": 1,
        "planned_minutes": 60,
        "refreshed_at": "2026-09-19T08:00:00Z",
    }


def test_internal_workload_requires_service_token() -> None:
    app = build_workload_app(lambda: FakeWorkloadRepository(workload()))

    with TestClient(app) as client:
        without_token = client.get(
            "/internal/workload",
            params={"class_id": 10, "day": "2026-10-02"},
        )
        wrong_token = client.get(
            "/internal/workload",
            params={"class_id": 10, "day": "2026-10-02"},
            headers={"Authorization": "Bearer wrong-token"},
        )

    assert without_token.status_code == 401
    assert wrong_token.status_code == 401


def test_get_workload_uses_fastapi_repository_dependency_override() -> None:
    from analytics_service.api.dependencies import get_workload_repository

    repository_factory = Mock()
    app = build_workload_app(repository_factory)
    app.dependency_overrides[get_workload_repository] = lambda: FakeWorkloadRepository(
        workload()
    )

    with TestClient(app) as client:
        response = client.get(
            "/internal/workload",
            params={"class_id": 10, "day": "2026-10-02"},
            headers=INTERNAL_HEADERS,
        )

    assert response.status_code == 200
    repository_factory.assert_not_called()


def test_get_workload_returns_404_when_workload_is_missing() -> None:
    app = build_workload_app(lambda: FakeWorkloadRepository(None))

    with TestClient(app) as client:
        response = client.get(
            "/internal/workload",
            params={"class_id": 10, "day": "2026-10-02"},
            headers=INTERNAL_HEADERS,
        )

    assert response.status_code == 404
    assert response.json() == {"detail": "Workload was not found"}


def test_get_workload_returns_503_when_clickhouse_query_fails() -> None:
    app = build_workload_app(FailingWorkloadRepository)

    with TestClient(app, raise_server_exceptions=False) as client:
        response = client.get(
            "/internal/workload",
            params={"class_id": 10, "day": "2026-10-02"},
            headers=INTERNAL_HEADERS,
        )

    assert response.status_code == 503
    assert response.json() == {"detail": "Analytics storage is unavailable"}


def test_get_workload_rejects_non_positive_class_id() -> None:
    repository_factory = Mock()
    app = build_workload_app(repository_factory)

    with TestClient(app) as client:
        response = client.get(
            "/internal/workload",
            params={"class_id": 0, "day": "2026-10-02"},
            headers=INTERNAL_HEADERS,
        )

    assert response.status_code == 422


def test_get_workload_rejects_invalid_day() -> None:
    repository_factory = Mock()
    app = build_workload_app(repository_factory)

    with TestClient(app) as client:
        response = client.get(
            "/internal/workload",
            params={"class_id": 10, "day": "not-a-date"},
            headers=INTERNAL_HEADERS,
        )

    assert response.status_code == 422


def test_live_endpoint_does_not_create_workload_repository() -> None:
    from analytics_service.api.app import create_app

    repository_factory = Mock()
    app = create_app(repository_factory=repository_factory)

    with TestClient(app) as client:
        response = client.get("/health/live")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
    repository_factory.assert_not_called()


def test_compose_defines_independent_analytics_api_service() -> None:
    compose = (Path(__file__).parents[3] / "compose.yaml").read_text()
    runtime_env_example = (Path(__file__).parents[1] / ".env.example").read_text()

    assert "  analytics-api:" in compose
    assert "context: ./services/analytics" in compose
    assert "analytics_service.main:app" in compose
    assert '"127.0.0.1:8001:8000"' in compose
    assert "- ./services/analytics/.env" in compose
    assert "CLICKHOUSE_HOST=analytics-clickhouse" in runtime_env_example
    assert "CLICKHOUSE_PORT=8123" in runtime_env_example
    assert "analytics-clickhouse:\n        condition: service_healthy" in compose
    assert "restart: unless-stopped" in compose
    assert "http://127.0.0.1:8000/health/live" in compose
