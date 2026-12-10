"""Создание зависимостей HTTP и worker без побочных сетевых запросов при импорте."""

from billing_service.provider import YooKassaClient
from billing_service.sandbox import PreviewSettlement
from billing_service.service import BillingService
from billing_service.storage import BillingStore


def create_service(settings, http_client, sessions) -> BillingService:
    """Выбирает явно включённую песочницу, тестовый магазин или отключённый режим."""
    secret = settings.yookassa_secret_key.get_secret_value()
    provider = None
    if settings.billing_local_preview:
        provider = PreviewSettlement()
    elif settings.yookassa_shop_id and secret:
        provider = YooKassaClient(
            http_client,
            settings.yookassa_shop_id,
            secret,
            settings.public_origin.rstrip("/") + "/billing",
        )
    return BillingService(
        BillingStore(sessions),
        provider,
        settings.tuition_price_kopecks,
        settings.quarter_price_kopecks,
    )
