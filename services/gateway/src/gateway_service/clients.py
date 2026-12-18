"""Внешние адаптеры Gateway. Владение пулами не зависит от ASGI."""

from collections.abc import AsyncIterator
from contextlib import AsyncExitStack, asynccontextmanager
from dataclasses import dataclass, replace

import httpx

from gateway_service.config import GatewaySettings
from gateway_service.infrastructure.analytics_client import AnalyticsClient
from gateway_service.infrastructure.billing_client import BillingClient
from gateway_service.infrastructure.document_client import DocumentClient
from gateway_service.infrastructure.homework_client import HomeworkClient
from gateway_service.infrastructure.homework_file_client import HomeworkFileClient
from gateway_service.infrastructure.journal_client import (
    JournalClient,
    JournalWriteClient,
)
from gateway_service.infrastructure.notification_client import NotificationClient
from gateway_service.infrastructure.pen_client import PenClient
from gateway_service.infrastructure.schedule_client import ScheduleClient


@dataclass(slots=True)
class GatewayClients:
    journal_client: JournalClient | None = None
    journal_write_client: JournalWriteClient | None = None
    homework_client: HomeworkClient | None = None
    homework_file_client: HomeworkFileClient | None = None
    schedule_client: ScheduleClient | None = None
    notifications_client: NotificationClient | None = None
    documents_client: DocumentClient | None = None
    billing_client: BillingClient | None = None
    pen_client: PenClient | None = None
    analytics_client: AnalyticsClient | None = None


@asynccontextmanager
async def open_clients(
    settings: GatewaySettings, supplied: GatewayClients
) -> AsyncIterator[GatewayClients]:
    """Переиспользует переданные адаптеры, закрывает только собственные пулы."""
    clients = replace(supplied)
    async with AsyncExitStack() as stack:

        async def pool(
            url: str, timeout: float | httpx.Timeout = 5.0, *, limit: int | None = None
        ) -> httpx.AsyncClient:
            limits = (
                httpx.Limits(
                    max_connections=limit, max_keepalive_connections=min(5, limit)
                )
                if limit
                else httpx.Limits(max_connections=100, max_keepalive_connections=20)
            )
            return await stack.enter_async_context(
                httpx.AsyncClient(
                    base_url=url, timeout=timeout, follow_redirects=False, limits=limits
                )
            )

        if (
            clients.journal_client is None
            and settings.journal_base_url
            and settings.journal_read_service_token
        ):
            clients.journal_client = JournalClient(
                await pool(settings.journal_base_url),
                settings.journal_read_service_token,
            )
        if (
            clients.journal_write_client is None
            and settings.journal_base_url
            and settings.journal_write_service_token
        ):
            clients.journal_write_client = JournalWriteClient(
                await pool(settings.journal_base_url),
                settings.journal_write_service_token,
            )
        if settings.homework_base_url and settings.homework_service_token:
            if clients.homework_client is None:
                clients.homework_client = HomeworkClient(
                    await pool(settings.homework_base_url),
                    settings.homework_service_token,
                )
            if clients.homework_file_client is None:
                timeout = httpx.Timeout(connect=5.0, read=120.0, write=120.0, pool=5.0)
                clients.homework_file_client = HomeworkFileClient(
                    await pool(settings.homework_base_url, timeout, limit=4),
                    settings.homework_service_token,
                )
        if (
            clients.schedule_client is None
            and settings.schedule_base_url
            and settings.schedule_service_token
        ):
            clients.schedule_client = ScheduleClient(
                await pool(settings.schedule_base_url), settings.schedule_service_token
            )
        if (
            clients.notifications_client is None
            and settings.notifications_base_url
            and settings.notifications_service_token
        ):
            clients.notifications_client = NotificationClient(
                await pool(settings.notifications_base_url, limit=5),
                settings.notifications_service_token,
            )
        if (
            clients.documents_client is None
            and settings.documents_base_url
            and settings.documents_service_token
        ):
            clients.documents_client = DocumentClient(
                await pool(settings.documents_base_url, 30.0, limit=5),
                settings.documents_service_token,
            )
        if (
            clients.billing_client is None
            and settings.billing_base_url
            and settings.billing_service_token
        ):
            clients.billing_client = BillingClient(
                await pool(settings.billing_base_url, 60.0, limit=10),
                settings.billing_service_token,
            )
        if (
            clients.pen_client is None
            and settings.pen_base_url
            and settings.pen_service_token
        ):
            clients.pen_client = PenClient(
                await pool(settings.pen_base_url), settings.pen_service_token
            )
        if (
            clients.analytics_client is None
            and settings.analytics_base_url
            and settings.analytics_read_service_token
        ):
            clients.analytics_client = AnalyticsClient(
                await pool(settings.analytics_base_url, 10.0),
                settings.analytics_read_service_token,
            )
        yield clients
