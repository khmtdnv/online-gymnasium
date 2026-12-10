"""Песочница: нет внешнего транспорта, дубликаты не меняют факты в журнале."""

import asyncio
import os
from datetime import date
from unittest.mock import Mock
from uuid import uuid4

import httpx
import pytest
from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.engine import make_url
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from billing_service.app import create_app
from billing_service.config import BillingSettings
from billing_service.contracts import (
    PaymentSnapshot,
    RefundSnapshot,
    StartPayment,
    StartRefund,
)
from billing_service.models import Base, BillingEventRow
from billing_service.provider import ProviderUnavailableError, YooKassaClient
from billing_service.runtime import create_service
from billing_service.sandbox import PreviewSettlement
from billing_service.storage import BillingConflictError


def settings(**overrides):
    return BillingSettings(
        _env_file=None,
        **(
            {
                "database_url": "postgresql+asyncpg://billing@postgres/billing",
                "gateway_service_token": "unit-test",
                "public_origin": "http://127.0.0.1:41821",
                "yookassa_shop_id": "",
                "yookassa_secret_key": "",
                "billing_local_preview": True,
            }
            | overrides
        ),
    )


@pytest.mark.parametrize(
    "override",
    [
        {"public_origin": "https://example.test"},
        {"yookassa_shop_id": "another-shop"},
        {"yookassa_secret_key": "test-key"},
        {"database_url": "postgresql+asyncpg://billing@other/billing"},
        {
            "database_url": "postgresql+asyncpg://billing@billing-postgres/billing?host=other"
        },
    ],
)
def test_preview_rejects_mixed_configuration(override):
    with pytest.raises(ValidationError):
        settings(**override)


def test_default_path_does_not_simulate_payment():
    assert BillingSettings.model_fields["billing_local_preview"].default is False
    assert (
        create_service(settings(billing_local_preview=False), None, None).provider
        is None
    )
    real = create_service(
        settings(
            billing_local_preview=False,
            yookassa_shop_id="only-test",
            yookassa_secret_key="test-key",
        ),
        None,
        None,
    )
    assert isinstance(real.provider, YooKassaClient)


def test_preview_config_labels_simulation_without_revealing_credentials():
    async def run():
        app = create_app(create_service(settings(), None, None), "test-gateway")
        async with httpx.AsyncClient(
            base_url="http://test", transport=httpx.ASGITransport(app=app)
        ) as client:
            assert (await client.get("/internal/config")).status_code == 401
            response = await client.get(
                "/internal/config", headers={"Authorization": "Bearer test-gateway"}
            )
            assert response.status_code == 200
            assert response.json() == {
                "local_preview": True,
                "configured": True,
                "test_only": True,
                "price_kopecks": 300000,
                "quarter_price_kopecks": 900000,
                "currency": "RUB",
            }

    asyncio.run(run())


def test_preview_rechecks_snapshot_identity_across_instances():
    async def run():
        transport = Mock(spec_set=[])
        client = create_service(settings(), transport, None).require_provider()
        p = PaymentSnapshot(
            id=3, order_id=8, amount_kopecks=10001, provider_key=uuid4()
        )
        settled = await client.create_payment(p)
        assert settled.amount.value == "100.01" and settled.test and settled.paid
        assert settled.confirmation is None
        saved = p.model_copy(update={"provider_id": settled.id})
        assert await PreviewSettlement().get_payment(saved) == settled
        with pytest.raises(ProviderUnavailableError):
            await client.get_payment(saved.model_copy(update={"order_id": 9}))
        r = RefundSnapshot(id=4, provider_key=uuid4(), payment=saved)
        refund = await client.create_refund(r)
        assert refund.payment_id == settled.id and refund.amount == settled.amount
        assert (
            await PreviewSettlement().get_refund(
                r.model_copy(update={"provider_id": refund.id})
            )
            == refund
        )
        with pytest.raises(ProviderUnavailableError):
            await client.get_refund(r.model_copy(update={"provider_id": uuid4()}))
        assert not transport.mock_calls

    asyncio.run(run())


def test_preview_payment_and_refund_emit_once_in_postgres():
    dsn = os.getenv("BILLING_TEST_DATABASE_URL")
    if not dsn:
        pytest.skip("BILLING_TEST_DATABASE_URL missing")
    assert make_url(dsn).database.startswith("billing_test_")

    async def run():
        engine = create_async_engine(dsn)
        try:
            async with engine.begin() as conn:
                await conn.run_sync(Base.metadata.create_all)
            sessions = async_sessionmaker(engine, expire_on_commit=False)
            service = create_service(settings(), Mock(spec_set=[]), sessions)
            cmd = StartPayment(
                student_id=uuid4(),
                payer_id=uuid4(),
                study_month=date(2026, 11, 1),
                period_type="quarter",
                request_key=uuid4(),
            )
            with pytest.raises(BillingConflictError):
                await service.start_payment(cmd)  # quarter must already be invoiced
            await service.store.ensure_quarter_order(
                cmd.student_id, cmd.study_month, service.quarter_price_kopecks
            )
            first = await service.start_payment(cmd)
            assert first.status == "succeeded" and first.confirmation_url is None
            assert first.amount_kopecks == service.quarter_price_kopecks
            assert (await service.start_payment(cmd)).id == first.id
            for event in ("payment.succeeded", "payment.canceled", "payment.succeeded"):
                await service.webhook(event, first.provider_id)
            assert await service.quarter_access(cmd.student_id, cmd.study_month)
            refund_cmd = StartRefund(actor_id=uuid4(), request_key=uuid4())
            refunded = await service.request_refund(first.id, refund_cmd)
            assert (
                refunded.status == "refunded" and refunded.refund_status == "succeeded"
            )
            assert await service.request_refund(first.id, refund_cmd) == refunded
            state = await service.store.refund_by_request(
                refund_cmd.actor_id, refund_cmd.request_key
            )
            await service.webhook("refund.succeeded", state.provider_id)
            await service.webhook("payment.succeeded", first.provider_id)
            assert not await service.quarter_access(cmd.student_id, cmd.study_month)
            with pytest.raises(BillingConflictError):
                await service.request_refund(
                    first.id, refund_cmd.model_copy(update={"request_key": uuid4()})
                )
            async with sessions() as session:
                rows = await session.scalars(
                    select(BillingEventRow).where(
                        BillingEventRow.envelope["payload"]["payment_id"].as_integer()
                        == first.id
                    )
                )
                assert sorted(row.envelope["event_type"] for row in rows) == [
                    "billing.payment.refunded",
                    "billing.payment.succeeded",
                ]
        finally:
            await engine.dispose()

    asyncio.run(run())
