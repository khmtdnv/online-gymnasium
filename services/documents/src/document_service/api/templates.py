"""Личные задания учебных документов за служебной границей Gateway."""

from typing import Annotated
from uuid import UUID

from dishka.integrations.fastapi import DishkaSyncRoute, FromDishka
from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy.exc import SQLAlchemyError

from document_service.api.documents import (
    CreatedDocumentResponse,
    DocumentStatusResponse,
)
from document_service.api.security import get_creator
from document_service.application.personal_documents import (
    CreateTemplateHandler,
    DocumentNotFound,
    DocumentNotReady,
    DownloadDocumentHandler,
    InvalidDocumentContent,
    PersonalDocuments,
)
from document_service.application.templates import (
    CreateTemplateCommand,
    TemplateConflictError,
    TemplateRequest,
)
from document_service.domain.document import DocumentStatus

router = APIRouter(
    route_class=DishkaSyncRoute,
    prefix="/internal/documents",
    tags=["internal documents"],
)
Creator = Annotated[UUID, Depends(get_creator)]


def describe(job) -> DocumentStatusResponse:
    """Возвращает только статус, без снимка ФИО и внутреннего ключа MinIO."""
    return DocumentStatusResponse(
        id=job.id,
        document_type=job.document_type,
        status=job.status.value,
        created_at=job.created_at,
        download_url=f"/api/v1/documents/{job.id}/content"
        if job.status == DocumentStatus.COMPLETED
        else None,
    )


@router.post("", status_code=202, response_model=CreatedDocumentResponse)
def create(
    body: TemplateRequest,
    handler: FromDishka[CreateTemplateHandler],
    response: Response,
    creator: Creator,
):
    """Создаёт асинхронное задание с постоянным ключом запроса создателя."""
    response.headers["Cache-Control"] = "private, no-store"
    command = CreateTemplateCommand(**body.model_dump(), creator_id=creator)
    try:
        job = handler.handle(command)
    except TemplateConflictError as exc:
        raise HTTPException(409, "Document request key conflict") from exc
    except SQLAlchemyError as exc:
        raise HTTPException(503, "Document storage unavailable") from exc
    return CreatedDocumentResponse(
        id=job.id, document_type=job.document_type, status=job.status.value
    )


@router.get(
    "", response_model=list[DocumentStatusResponse], response_model_exclude_none=True
)
def list_jobs(
    documents: FromDishka[PersonalDocuments],
    response: Response,
    creator: Creator,
    offset: Annotated[int, Query(ge=0, le=2147483647)] = 0,
):
    """Показывает ограниченную страницу собственных заданий."""
    response.headers["Cache-Control"] = "private, no-store"
    return [describe(job) for job in documents.list_jobs(creator, offset)]


@router.get(
    "/{job_id}", response_model=DocumentStatusResponse, response_model_exclude_none=True
)
def status(
    job_id: UUID,
    documents: FromDishka[PersonalDocuments],
    response: Response,
    creator: Creator,
):
    """Читает только своё задание, без автоматической выдачи PDF по чужому UUID."""
    response.headers["Cache-Control"] = "private, no-store"
    try:
        return describe(documents.get(job_id, creator))
    except DocumentNotFound as exc:
        raise HTTPException(404, "Document not found") from exc


@router.get("/{job_id}/content")
def content(
    job_id: UUID, handler: FromDishka[DownloadDocumentHandler], creator: Creator
):
    """Выдаёт готовый PDF с запретом кеширования, не публичную ссылку MinIO."""
    try:
        data = handler.handle(job_id, creator)
    except DocumentNotFound as exc:
        raise HTTPException(404, "Document not found") from exc
    except DocumentNotReady as exc:
        raise HTTPException(409, "Document not ready") from exc
    except InvalidDocumentContent as exc:
        raise HTTPException(503, "Document content unavailable") from exc
    return Response(
        data,
        media_type="application/pdf",
        headers={
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
            "Content-Disposition": f'inline; filename="document-{job_id}.pdf"',
        },
    )
