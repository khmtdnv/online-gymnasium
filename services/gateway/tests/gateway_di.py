"""Граф для изолированных роутеров без реальных HTTP-пулов."""

from unittest.mock import Mock

from dishka import Provider, Scope
from dishka.integrations.fastapi import setup_dishka
from fastapi import FastAPI
from fastapi.responses import JSONResponse

from gateway_service.clients import GatewayClients
from gateway_service.config import GatewaySettings
from gateway_service.ioc import ServiceNotConfigured, build_container


def install_di(app: FastAPI, *providers: Provider) -> None:
    settings = GatewaySettings(
        database_url="unused",
        jwt_secret="test-signing-secret-for-hs256-32-bytes",
        backoffice_service_token="test",
        _env_file=None,
    )
    clients = GatewayClients(
        journal_client=getattr(app.state, "journal_client", None),
        journal_write_client=getattr(app.state, "journal_write_client", None),
        homework_client=getattr(app.state, "homework_client", None),
        schedule_client=getattr(app.state, "schedule_client", None),
    )
    overrides = Provider(scope=Scope.APP)
    overrides.provide(lambda: clients, provides=GatewayClients, override=True)

    @app.exception_handler(ServiceNotConfigured)
    async def unavailable(request, exc):
        return JSONResponse(status_code=503, content={"detail": "Service unavailable"})

    container = build_container(
        settings,
        getattr(app.state, "uow_factory", Mock()),
        Mock(),
        getattr(app.state, "token_service", Mock()),
        clients,
        overrides,
        *providers,
    )
    setup_dishka(container, app)
