"""Недостоверный ответ владельца не превращается в отчёт с выдуманной оценкой."""

import asyncio
from datetime import date

import httpx
import pytest


def test_analytics_client_rejects_invalid_average():
    from gateway_service.application.analytics import ProgressQuery
    from gateway_service.infrastructure.analytics_client import (
        AnalyticsClient,
        AnalyticsUnavailableError,
    )

    async def run():
        def response(request):
            assert request.headers["Authorization"] == "Bearer only-read"
            return httpx.Response(
                200,
                json=[
                    {
                        "student_id": "00000000-0000-0000-0000-000000000001",
                        "subject_id": 3,
                        "graded_count": 1,
                        "average_grade": 0,
                    }
                ],
            )

        async with httpx.AsyncClient(
            transport=httpx.MockTransport(response), base_url="http://analytics"
        ) as http:
            with pytest.raises(AnalyticsUnavailableError):
                await AnalyticsClient(http, "only-read").get_progress(
                    ProgressQuery(
                        class_id=7,
                        date_from=date(2026, 10, 1),
                        date_to=date(2026, 10, 22),
                    )
                )

    asyncio.run(run())


def test_analytics_client_get_workload_passes_token_and_maps_statuses():
    from datetime import UTC, date, datetime

    from gateway_service.infrastructure.analytics_client import (
        AnalyticsClient,
        AnalyticsUnavailableError,
        AnalyticsWorkloadNotFoundError,
    )

    valid = {
        "class_id": 10,
        "day": "2026-12-07",
        "planned_lessons_count": 5,
        "planned_minutes": 255,
        "refreshed_at": "2026-12-06T04:00:00Z",
    }

    async def run():
        def route(request):
            assert request.url.path == "/internal/workload"
            assert request.headers["Authorization"] == "Bearer only-read"
            return httpx.Response(200, json=valid)

        async with httpx.AsyncClient(
            transport=httpx.MockTransport(route), base_url="http://analytics"
        ) as http:
            client = AnalyticsClient(http, "only-read")
            row = await client.get_workload(10, date(2026, 12, 7))
            assert row.planned_minutes == 255
            assert row.refreshed_at == datetime(2026, 12, 6, 4, tzinfo=UTC)

    async def missing():
        async with httpx.AsyncClient(
            transport=httpx.MockTransport(
                lambda request: httpx.Response(404, json={"detail": "x"})
            ),
            base_url="http://analytics",
        ) as http:
            with pytest.raises(AnalyticsWorkloadNotFoundError):
                await AnalyticsClient(http, "only-read").get_workload(
                    10, date(2026, 12, 7)
                )

    async def unavailable():
        async with httpx.AsyncClient(
            transport=httpx.MockTransport(lambda request: httpx.Response(500)),
            base_url="http://analytics",
        ) as http:
            with pytest.raises(AnalyticsUnavailableError):
                await AnalyticsClient(http, "only-read").get_workload(
                    10, date(2026, 12, 7)
                )

    async def invalid_contract():
        payload = dict(valid, planned_minutes=-1)
        async with httpx.AsyncClient(
            transport=httpx.MockTransport(
                lambda request: httpx.Response(200, json=payload)
            ),
            base_url="http://analytics",
        ) as http:
            with pytest.raises(AnalyticsUnavailableError):
                await AnalyticsClient(http, "only-read").get_workload(
                    10, date(2026, 12, 7)
                )

    asyncio.run(run())
    asyncio.run(missing())
    asyncio.run(unavailable())
    asyncio.run(invalid_contract())
