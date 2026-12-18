"""Хранение истории принадлежности ученика к классу."""

from sqlalchemy import (
    CheckConstraint,
    Column,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Table,
    Uuid,
    func,
)

from journal_service.domain.student_class_period import StudentClassPeriod
from journal_service.infrastructure.models.base import Base

StudentClassPeriod.__table__ = Table(
    "student_class_periods",
    Base.metadata,
    Column("id", Integer, primary_key=True),
    Column("student_id", Uuid, nullable=False),
    Column("class_id", Integer, ForeignKey("classes.id"), nullable=False),
    Column(
        "joined_at", DateTime(timezone=True), server_default=func.now(), nullable=False
    ),
    Column("left_at", DateTime(timezone=True)),
    CheckConstraint(
        "left_at IS NULL or left_at >= joined_at",
        name="student_class_periods_valid_period",
    ),
)
periods = StudentClassPeriod.__table__.c
Index(
    "student_class_periods_current_student_unique",
    periods.student_id,
    unique=True,
    postgresql_where=periods.left_at.is_(None),
)
StudentClassPeriodRow = Base.registry.mapped(StudentClassPeriod)
