"""Таблицы Journal и декларативный маппинг существующих dataclass."""

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Date,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    Integer,
    SmallInteger,
    Table,
    UniqueConstraint,
    Uuid,
    false,
    func,
)

from journal_service.domain.lesson_records import (
    AttendanceStatus,
    GradeKind,
    LessonAttendance,
    LessonGrade,
)
from journal_service.infrastructure.models.base import Base


def _enum_column(enum_class: type, name: str) -> Enum:
    # В PostgreSQL хранятся значения (present), а не имена (PRESENT).
    return Enum(
        enum_class,
        name=name,
        values_callable=lambda items: [item.value for item in items],
    )


def _lesson_columns() -> tuple[Column, ...]:
    return (
        Column("id", Integer, primary_key=True),
        Column("lesson_id", Integer, nullable=False),
        Column("lesson_date", Date, nullable=False),
        Column("class_id", Integer, ForeignKey("classes.id"), nullable=False),
        Column("student_id", Uuid, nullable=False),
        Column("generator", Boolean, server_default=false(), nullable=False),
        Column("author_id", Uuid, nullable=False),
        Column(
            "created_at",
            DateTime(timezone=True),
            server_default=func.now(),
            nullable=False,
        ),
        Column(
            "updated_at",
            DateTime(timezone=True),
            server_default=func.now(),
            onupdate=func.now(),
            nullable=False,
        ),
    )


LessonAttendance.__table__ = Table(
    "lesson_attendance",
    Base.metadata,
    *_lesson_columns(),
    Column(
        "status", _enum_column(AttendanceStatus, "attendance_status"), nullable=False
    ),
    UniqueConstraint(
        "lesson_id", "student_id", name="lesson_attendance_lesson_student_unique"
    ),
    Index("lesson_attendance_student_date", "student_id", "lesson_date"),
    Index("lesson_attendance_class_date", "class_id", "lesson_date"),
)
LessonAttendanceRow = Base.registry.mapped(LessonAttendance)

LessonGrade.__table__ = Table(
    "lesson_grades",
    Base.metadata,
    *_lesson_columns(),
    Column("subject_id", Integer, nullable=False),
    Column("grade", SmallInteger, nullable=False),
    Column("kind", _enum_column(GradeKind, "grade_kind"), nullable=False),
    CheckConstraint("grade BETWEEN 2 AND 5", name="lesson_grades_grade_range"),
    UniqueConstraint(
        "lesson_id",
        "student_id",
        "kind",
        name="lesson_grades_lesson_student_kind_unique",
    ),
    Index(
        "lesson_grades_student_subject_date", "student_id", "subject_id", "lesson_date"
    ),
)
LessonGradeRow = Base.registry.mapped(LessonGrade)
