"""Настройки собственного процесса; реальные ключи в чат не передаются."""

from typing import Self

from pydantic import Field, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import make_url
from sqlalchemy.exc import ArgumentError


class BillingSettings(BaseSettings):
    """Пустые ключи означают отключённую оплату, а не локальную подделку ЮKassa."""

    model_config = SettingsConfigDict(
        env_file=".env", extra="ignore", hide_input_in_errors=True
    )
    database_url: str
    gateway_service_token: str = Field(min_length=1)
    yookassa_shop_id: str = ""
    yookassa_secret_key: SecretStr = SecretStr("")
    # Не выводить режим из пустых ключей. Старые установки остаются отключёнными.
    billing_local_preview: bool = False
    public_origin: str = "http://localhost:8080"
    tuition_price_kopecks: int = Field(default=300000, ge=100, le=100000000)
    quarter_price_kopecks: int = Field(default=900000, ge=100, le=100000000)

    @model_validator(mode="after")
    def isolate_local_preview(self) -> Self:
        if not self.billing_local_preview:
            return self
        if (
            self.public_origin != "http://127.0.0.1:41821"
            or self.yookassa_shop_id
            or self.yookassa_secret_key.get_secret_value()
        ):
            raise ValueError("Local settlement requires a keyless loopback preview")
        try:
            db = make_url(self.database_url)
        except ArgumentError, ValueError:
            raise ValueError("Invalid preview database location") from None
        # Only V2 uses a consolidated service named postgres for billing.
        if (
            (db.drivername, db.username, db.host, db.database)
            != ("postgresql+asyncpg", "billing", "postgres", "billing")
            or db.query
            or db.port not in (None, 5432)
        ):
            raise ValueError("Local settlement requires the isolated billing database")
        return self
