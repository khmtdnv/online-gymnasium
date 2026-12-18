"""Синхронный граф для Document Service. Сессии живут только внутри UoW."""

from dishka import Container, Provider, Scope, from_context, make_container, provide_all

from document_service.application.create_certificate import CreateCertificateHandler
from document_service.application.personal_documents import (
    CreateTemplateHandler,
    DownloadDocumentHandler,
    PersonalDocuments,
)
from document_service.application.ports.document_storage import DocumentStorage
from document_service.application.ports.unit_of_work import DocumentUnitOfWorkFactory
from document_service.config import DocumentSettings


class DocumentProvider(Provider):
    settings = from_context(DocumentSettings, scope=Scope.APP)
    uow = from_context(DocumentUnitOfWorkFactory, scope=Scope.APP)
    storage = from_context(DocumentStorage, scope=Scope.APP)
    handlers = provide_all(
        CreateCertificateHandler,
        CreateTemplateHandler,
        PersonalDocuments,
        DownloadDocumentHandler,
        scope=Scope.REQUEST,
    )


def build_container(
    settings: DocumentSettings,
    uow_factory: DocumentUnitOfWorkFactory,
    storage: DocumentStorage,
) -> Container:
    return make_container(
        DocumentProvider(),
        context={
            DocumentSettings: settings,
            DocumentUnitOfWorkFactory: uow_factory,
            DocumentStorage: storage,
        },
    )
