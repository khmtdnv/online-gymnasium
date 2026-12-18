from sqlalchemy import (
    CheckConstraint,
    Column,
    DateTime,
    Index,
    Integer,
    String,
    Table,
    Uuid,
    column,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import ExcludeConstraint

from schedule_service.domain.lesson import Lesson
from schedule_service.infrastructure.models.base import Base

# Домен не импортирует SQLAlchemy. Метаданные используются также Alembic.
Lesson.__table__ = Table(
    "scheduled_lessons",
    Base.metadata,
    Column("id", Integer, primary_key=True),
    Column("class_id", Integer, nullable=False),
    Column("teacher_id", Uuid, nullable=False),
    Column("subject_id", Integer, nullable=False),
    Column("starts_at", DateTime(timezone=True), nullable=False),
    Column("ends_at", DateTime(timezone=True), nullable=False),
    Column("status", String(20), nullable=False, server_default="planned"),
    Column("version", Integer, nullable=False, server_default="1"),
    Index("scheduled_lessons_teacher_starts_id_idx", "teacher_id", "starts_at", "id"),
    CheckConstraint(
        "starts_at < ends_at",
        name="scheduled_lessons_valid_interval",
    ),
    ExcludeConstraint(
        ("class_id", "="),
        (func.tstzrange(column("starts_at"), column("ends_at"), "[)"), "&&"),
        where=text("status = 'planned'"),
        name="scheduled_lessons_no_class_overlap",
    ),
    ExcludeConstraint(
        ("teacher_id", "="),
        (func.tstzrange(column("starts_at"), column("ends_at"), "[)"), "&&"),
        where=text("status = 'planned'"),
        name="scheduled_lessons_no_teacher_overlap",
    ),
)
ScheduledLessonRow = Base.registry.mapped(Lesson)
