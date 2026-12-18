"""Гибридный декларативный маппинг: таблица задаётся вне домена."""

from sqlalchemy import (
    CheckConstraint,
    Column,
    DateTime,
    Integer,
    String,
    Table,
    UniqueConstraint,
    func,
)

from journal_service.domain.school_class import Class
from journal_service.infrastructure.models.base import Base

Class.__table__ = Table(
    "classes",
    Base.metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(64), nullable=False),
    Column("study_year", Integer, nullable=False),
    Column(
        "created_at", DateTime(timezone=True), server_default=func.now(), nullable=False
    ),
    UniqueConstraint("name", "study_year", name="classes_name_study_year_unique"),
    CheckConstraint(
        "study_year BETWEEN 1900 AND 9998", name="classes_valid_study_year"
    ),
    CheckConstraint(
        "char_length(name) BETWEEN 1 AND 64 AND name = btrim(name)",
        name="classes_valid_name",
    ),
)
ClassRow = Base.registry.mapped(Class)
