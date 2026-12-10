"""Мгновенный учебный расчёт. Не создаёт HTTP-клиент, редирект или отдельный баланс."""

from uuid import UUID, uuid5

from billing_service.contracts import (
    Money,
    PaymentSnapshot,
    ProviderPayment,
    ProviderRefund,
    Recipient,
    RefundSnapshot,
)
from billing_service.provider import ProviderUnavailableError

# Собственное пространство идентификаторов. Ввод — из зарезервированной записи БД,
# не из уведомления или браузера. Один и тот же ключ после рестарта даёт тот же ID.
_NAMESPACE = UUID("61f9aa82-bd1f-42d7-bea8-5cc21dcdefa2")


class PreviewSettlement:
    async def check_test_shop(self) -> None:
        """В этом режиме внешнего магазина нет."""

    async def create_payment(self, snapshot: PaymentSnapshot) -> ProviderPayment:
        identity = uuid5(
            _NAMESPACE,
            f"payment:{snapshot.provider_key}:{snapshot.id}:"
            f"{snapshot.order_id}:{snapshot.amount_kopecks}",
        )
        if snapshot.provider_id not in (None, identity):
            raise ProviderUnavailableError
        rubles, kopecks = divmod(snapshot.amount_kopecks, 100)
        return ProviderPayment(
            id=identity,
            status="succeeded",
            paid=True,
            test=True,
            amount=Money(value=f"{rubles}.{kopecks:02}", currency="RUB"),
            metadata={
                "order_id": str(snapshot.order_id),
                "payment_id": str(snapshot.id),
            },
            recipient=Recipient(account_id="local-preview"),
            refundable=True,
        )

    async def get_payment(self, snapshot: PaymentSnapshot) -> ProviderPayment:
        if snapshot.provider_id is None:
            raise ProviderUnavailableError
        return await self.create_payment(snapshot)

    async def create_refund(self, snapshot: RefundSnapshot) -> ProviderRefund:
        payment = await self.get_payment(snapshot.payment)
        identity = uuid5(
            _NAMESPACE, f"refund:{snapshot.provider_key}:{snapshot.id}:{payment.id}"
        )
        if snapshot.provider_id not in (None, identity):
            raise ProviderUnavailableError
        return ProviderRefund(
            id=identity,
            status="succeeded",
            payment_id=payment.id,
            amount=payment.amount,
        )

    async def get_refund(self, snapshot: RefundSnapshot) -> ProviderRefund:
        if snapshot.provider_id is None:
            raise ProviderUnavailableError
        return await self.create_refund(snapshot)
