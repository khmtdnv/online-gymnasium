"""Сценарии личных документов. Принадлежность проверяется до чтения PDF."""

from uuid import UUID

from document_service.application.ports.document_storage import DocumentStorage
from document_service.application.ports.unit_of_work import DocumentUnitOfWorkFactory
from document_service.application.templates import CreateTemplateCommand
from document_service.domain.document import DocumentJob, DocumentStatus


class DocumentNotFound(Exception):
    pass


class DocumentNotReady(Exception):
    pass


class InvalidDocumentContent(Exception):
    pass


class CreateTemplateHandler:
    def __init__(self, uow_factory: DocumentUnitOfWorkFactory) -> None:
        self._uow_factory = uow_factory

    def handle(self, command: CreateTemplateCommand) -> DocumentJob:
        with self._uow_factory() as uow:
            return uow.documents.create_template_job(command)


class PersonalDocuments:
    def __init__(self, uow_factory: DocumentUnitOfWorkFactory) -> None:
        self._uow_factory = uow_factory

    def list_jobs(self, creator: UUID, offset: int) -> list[DocumentJob]:
        with self._uow_factory() as uow:
            return uow.documents.list_jobs(creator, 50, offset)

    def get(self, job_id: UUID, creator: UUID) -> DocumentJob:
        with self._uow_factory() as uow:
            job = uow.documents.get_job(job_id)
        if job is None or job.creator_id != creator:
            raise DocumentNotFound
        return job


class DownloadDocumentHandler:
    def __init__(self, documents: PersonalDocuments, storage: DocumentStorage) -> None:
        self._documents = documents
        self._storage = storage

    def handle(self, job_id: UUID, creator: UUID) -> bytes:
        job = self._documents.get(job_id, creator)
        if job.status != DocumentStatus.COMPLETED or not job.object_key:
            raise DocumentNotReady
        data = self._storage.read(job.object_key)
        if len(data) > 5 * 1024 * 1024 or not data.startswith(b"%PDF"):
            raise InvalidDocumentContent
        return data
