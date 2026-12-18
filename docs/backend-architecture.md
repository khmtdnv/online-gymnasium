# Как устроен бэкенд «Орбиты»

Пять сервисов используют отдельный контейнер Dishka: [Gateway](../services/gateway/src/gateway_service/ioc.py), [Journal](../services/journal/src/journal_service/ioc.py), [Schedule](../services/schedule/src/schedule_service/ioc.py), [Homework](../services/homework/src/homework_service/ioc.py) и [Documents](../services/documents/src/document_service/ioc.py). Это независимые процессы: между ними — HTTP и события, а не импорт чужих репозиториев и моделей.

## Проследить один запрос: учитель ставит оценку

1. [Маршрут Gateway](../services/gateway/src/gateway_service/api/diary.py) получает личность из авторизации и проверяет роль. Тело запроса — не источник полномочий.
2. [RecordLessonEntriesHandler](../services/gateway/src/gateway_service/application/lesson_entries.py) запрашивает урок через `LessonReader`, проверяет преподавателя и статус. Дату вычисляет в часовом поясе школы. Класс и предмет берёт из расписания, даже если в теле передали другие значения. Исходный DTO не изменяет.
3. [Порт записи](../services/gateway/src/gateway_service/application/ports/journal.py) отделён от чтения. Его [HTTP-адаптер](../services/gateway/src/gateway_service/infrastructure/journal_client.py) использует отдельный сервисный токен. У запроса на просмотр дневника нет зависимости от клиента записи.
4. [Сценарий Journal](../services/journal/src/journal_service/application/lesson_records.py) проверяет записи и сохраняет их в рамках [Unit of Work](../services/journal/src/journal_service/infrastructure/unit_of_work.py). Репозитории не делают `commit`. Запросы чтения дневника и средних оценок — отдельные обработчики. Это разделение команд и запросов в коде, не две базы данных и не event sourcing.

Для родителя [проверка связи с ребёнком](../services/gateway/src/gateway_service/application/dependent_access.py) предшествует запросу дневника. Ученик не может выбрать чужой `student_id`.

## Куда добавлять код

- `domain` — инварианты и сущности без ORM и веб-фреймворка.
- `application` — сценарии, DTO и узкие интерфейсы (`Protocol`). Сценарий получает порты в конструкторе. Не передавайте ему `Request`, `AsyncSession` или контейнер.
- `infrastructure` — адаптеры SQLAlchemy, внешних API и файлов. Зависимость направлена к портам `application`, не наоборот.
- `ioc.py` — провайдеры приложения и запроса. Пулы и общие лимиты живут в `APP`, обработчики в основном в `REQUEST`. Транзакция короче запроса: её открывает сам сценарий. Синхронный Documents использует синхронный контейнер.
- `app.py` подключает контейнер и отвечает за остановку приложения. В `api` остаются транспорт, проверка HTTP-авторизации и преобразование ошибок. Некоторые прокси-маршруты Gateway по-прежнему используют `app.state` для доступа к клиентам; это не способ сборки новых сценариев.

## Как связаны домен и БД

[Классы и периоды](../services/journal/src/journal_service/infrastructure/models/school_class.py), [оценки и посещаемость](../services/journal/src/journal_service/infrastructure/models/lesson_record.py) и [уроки](../services/schedule/src/schedule_service/infrastructure/models/scheduled_lesson.py) используют гибридный декларативный маппинг SQLAlchemy. Адаптер задаёт `__table__` и регистрирует существующий dataclass через `Base.registry.mapped`. Имена `LessonGradeRow` и `ScheduledLessonRow` — ссылки на соответствующие классы, не вторые модели. Модули маппинга должны загружаться до создания объектов для сессии. Для агрегатов и проекций чтения отдельные DTO остаются уместными.

Особый случай — [редактирование урока](../services/schedule/src/schedule_service/infrastructure/lesson_repository.py): редактор работает с копией. Иначе `autoflush` мог бы записать изменения до `UPDATE ... WHERE version = :expected_version`. [Интеграционный тест](../services/schedule/tests/test_idempotency_postgres.py) проверяет конфликт с одновременной отменой урока.

## Проверка

Из корня, без запуска контейнеров и установки зависимостей сервисов:

```bash
python3.14 tools/check_architecture.py
```

Проверка запускается в CI и разбирает импорты через AST, включая локальные и относительные. Она не доказывает корректность поведения: права, транзакции и конкуренцию проверяют тесты. Например, из установленного окружения Journal:

```bash
cd services/journal
poetry install --with dev
poetry run pytest -q tests/test_api_dependencies.py tests/test_models.py
```

Для интеграционных тестов используйте **одноразовые** БД `journal_test_*`, `gateway_test_*`, `schedule_test_*`, `homework_test_*`, `document_test_*`. URL задаются переменными `JOURNAL_TEST_DATABASE_URL`, `GATEWAY_TEST_DATABASE_URL`, `SCHEDULE_TEST_DATABASE_URL`, `HOMEWORK_TEST_DATABASE_URL`, `DOCUMENT_TEST_DATABASE_URL`. Некоторые тесты очищают таблицы и повторяют миграции. Не направляйте их на демо или рабочие БД. Сквозные тесты требуют установленных окружений соседних сервисов, а файловые — отдельного MinIO. После изменения маппинга выполните `poetry run alembic check` с `DATABASE_URL` одноразовой БД, мигрированной до `head`.
