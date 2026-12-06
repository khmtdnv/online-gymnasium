# OG Frontend

## Личное недельное расписание

Ученик и преподаватель после входа попадают на `/my-schedule`. На компьютере
видны понедельник–суббота; на небольшом экране выбирается один день. Даты и часы
вычисляются в `Asia/Yekaterinburg`, независимо от часового пояса браузера.
Стрелки переключают неделю, «Сегодня» возвращает текущую школьную неделю.
Названия предметов, классов и ФИО приходят с backend, а не подставляются по ID.
Если название старого предмета неизвестно, это явно указано в карточке.

Клик по предмету открывает `/lessons/{id}`: «Подготовить к этому уроку» и
«Задано на этом уроке». У преподавателя сохранены выдача и проверка ДЗ;
у ученика — переход к существующей форме ответа. `/homework` ученика показывает
задания по итоговому сроку, состояние последней попытки и оценку. Фильтры и
пагинация применяются на сервере ко всему выбранному периоду (1–31 день).
Это не поиск по неограниченному архиву. Отменённый урок срока даёт отдельную
группу «Срок уточняется»; вручную указанная дата не становится ссылкой на урок.

Публичные чтения Gateway:

- `GET /api/v1/my-schedule?week_start=2026-10-19` — понедельник и шесть дней.
- `GET /api/v1/my-schedule/lessons/{id}` — обогащённая карточка своего урока.
- `GET /api/v1/my-homework?date_from=2026-10-19&date_to=2026-10-25&state=all&limit=50&offset=0` — список ученика.

Личность берётся из access token, не из query-параметров. Старые API расписания
и `GET /api/v1/lessons/{id}` преподавателя сохраняют прежний контракт.
Ошибки владельцев данных не выдаются за пустую неделю. Ответы приватные/no-store.

Запуск после согласования локальных `.env` (из корня проекта):

```bash
docker compose -f compose.yaml -f compose.dev.yaml up --build -d web
python3 tools/create_demo_data.py --apply
```

Открыть `http://localhost:8080/my-schedule`. Демо-учитель:
`teacher01@demo.og.test`, ученик: `student01.1@demo.og.test`;
пароль `DemoSchool2026!`. Демо-недели: 19 и 26 октября 2026 года.
Наполнение повторяемое, не очищает базы и не меняет существующие пароли.
Демо-учётки публичны: сайт — портфолио-витрина, на `/login` блок «Демо-доступ»
логинит учителя, ученика и родителя одним кликом. Демо-админ в блок не входит —
его вход через Backoffice `/admin/` с отдельным паролем.

`weekly-schedule.spec.ts` проверяет новый интерфейс с подставными API.
Для стабильного запуска браузеров на ограниченной машине:

```bash
pnpm --dir services/frontend exec playwright test --project=chromium --project=firefox --workers=1
```

Русский портал: вход, профиль, расписание, дневник, домашние задания,
нагрузка класса, создание справки и просмотр PDF. Тема — светлая и тёмная,
выбор сохраняется в браузере. Django Admin остаётся
серверной админкой с отдельной staff-сессией.

## Текущий статус

Frontend реализован под согласованные контракты. **Полная интеграция ещё не
готова:** учебные backend-задачи остаются за автором проекта:

1. Gateway: проверка Origin, единые refresh cookie helpers и POST logout `204`.
2. Gateway: защищённые admin-only маршруты Schedule, Analytics и Documents.
3. Django: read-only список продуктовых пользователей `/admin/users/`.

Без пункта 2 операционные страницы честно покажут ошибку, а не тестовые данные.
Нельзя открыть доступ напрямую к сервисам ради обхода этой ошибки. Без logout
локальный выход выполняется, но UI предупреждает о неподтверждённом отзыве.
Тестовые ответы находятся **только в тестах**, не в приложении.

Проверка реализации на 04.10.2026: 68 unit-тестов, strict typecheck, lint,
форматирование и SPA build прошли. Прошли 10 UI-проверок Chromium/Firefox
с синтетическими ответами и 3 проверки настоящего изолированного Nginx →
Gateway/Django. WebKit не запустился из-за отсутствующих системных библиотек;
frontend Docker build не завершился из-за DNS `EAI_AGAIN` к npm внутри сборки.
Эти ограничения не означают проверенную работу полного backend-потока.

## Локальный запуск

Node **24.19.0**, pnpm **11.25.0**: версии в `.node-version` и `packageManager`.
Используйте отдельную установку Node; Python/Poetry-окружения не меняются.
Из корня репозитория:

```bash
pnpm --dir services/frontend install --frozen-lockfile
docker compose -f compose.yaml -f compose.dev.yaml config --quiet
docker compose -f compose.yaml -f compose.dev.yaml up --build -d web
```

Откройте **http://localhost:8080**. `/admin/` — Django staff-вход. Нужны локальные
env-файлы по примерам всех сервисов; реальные секреты не коммитятся. Для frontend
env-файл не нужен: API относительно того же origin. `localhost` и `127.0.0.1`
имеют разные cookie/origin — используйте один адрес последовательно.

В dev Vite обновляет код из `app/` без сборки image; изменения зависимостей
требуют пересборки. Отдельный volume `frontend_node_modules` хранит контейнерные
пакеты: при смене lock можно выполнить `docker compose -f compose.yaml -f
compose.dev.yaml run --rm frontend-dev pnpm install --frozen-lockfile`.
Не удаляйте тома баз данных. Статика Django собирается отдельным контейнером
`backoffice-static`; после изменения темы повторите его запуск.

Собранный режим без Vite и без Node web-server:

```bash
docker compose -f compose.yaml -f compose.production.yaml config --quiet
docker compose -f compose.yaml -f compose.production.yaml up --build -d web
```

Это локальная проверка production **сборки**, не разрешение разместить платформу
в Интернете. TLS, Secure-cookie и доверенный ingress описаны в
[настройке proxy](../../deploy/web/README.md). Оба режима занимают порт 8080;
не запускайте их одновременно для одного Compose-проекта.

Для одного frontend без контейнеров: `pnpm --dir services/frontend dev` открывает
Vite на 5173, но API на этом origin не подключён. Это не полноценный запуск.

## Как устроен код

| Где                                                 | Ответственность                                                  |
| --------------------------------------------------- | ---------------------------------------------------------------- |
| `app/routes/`                                       | Экран и композиция компонентов                                   |
| `app/features/schedule/`, `documents/`, `workload/` | Формы, состояния, DTO и вызовы конкретного API                   |
| `app/lib/api/client.ts`                             | Bearer, один refresh/replay, проверка поколения сессии, JSON/PDF |
| `app/features/auth/session.ts`                      | Сессия в памяти, Web Locks, уведомления вкладок                  |
| `app/lib/api/contracts.ts`                          | Проверка внешних данных через Zod                                |
| `app/styles/tokens.css`                             | Палитра, шрифт, радиусы                                          |
| `app/components/ui/`                                | Наши компоненты на Radix/CVA в стиле shadcn/ui                   |

Поток: **компонент → feature API → общий client → Gateway → сервис**.
React Router хранит навигацию; TanStack Query — серверные выборки. Access JWT
не попадает в localStorage/sessionStorage/URL. Refresh — HttpOnly-cookie.
Web Locks сериализуют cookie-операции вкладок; BroadcastChannel передаёт только
события смены аккаунта/выхода. Без Web Locks показана ошибка совместимости,
не небезопасный самодельный fallback.

## Важные границы

- Операции сейчас доступны только роли `admin`. Остальным — главная и профиль.
  Это ограничение UI; **сервер тоже обязан проверять роль**.
- Числовые Schedule ID не являются UUID пользователей Gateway. ID безопасны
  для JavaScript, время ввода/показа — UTC. Пояс компьютера не сдвигает день.
- `404` нагрузки означает отсутствие расчёта, не ноль уроков.
- Сетевую ошибку POST не повторяем автоматически. Для создания урока повтор
  неизвестного результата сохраняет те же данные и Idempotency-Key.
- Справки без общей истории: можно открыть известный UUID. Проверка статуса:
  2s первую минуту, 5s следующую, затем ручное продолжение. Фоновая вкладка
  не опрашивает сервер. Blob URL освобождается при смене PDF/уходе со страницы.
- Нет общей авторизации с Django, личных классов и центрального аудита.

## Проверки

```bash
pnpm --dir services/frontend test --run
pnpm --dir services/frontend typecheck
pnpm --dir services/frontend lint
pnpm --dir services/frontend format:check
pnpm --dir services/frontend build
pnpm --dir services/frontend exec playwright install chromium firefox webkit
pnpm --dir services/frontend test:e2e
```

По умолчанию Playwright проверяет **собранный UI с тестовыми API-ответами**;
его локальный static server нужен только для тестов. Chromium/Firefox/WebKit
не подтверждают работу PostgreSQL, Kafka или Celery. Для настоящих routing/auth
проверок после backend-задач:

```bash
E2E_REAL=1 BASE_URL=http://localhost:8080 pnpm --dir services/frontend test:e2e
```

Dev-proxy можно проверить отдельно, без паролей и создания данных:

```bash
E2E_REAL=1 E2E_DEV=1 BASE_URL=http://localhost:8080 pnpm --dir services/frontend exec playwright test proxy-routing.spec.ts --project=chromium --project=firefox --workers=1
```

Проверка включает реальную форму входа и загрузку модулей `.vite`/`.pnpm`;
остальные скрытые пути, в том числе вложенные `.env`, должны оставаться закрыты.

Реальные auth-данные передавайте через локальное окружение
`E2E_ADMIN_EMAIL`, `E2E_ADMIN_PASSWORD`, не через committed файл. Не запускайте
mutation-тесты на чужой/рабочей базе. Полная приёмка расписания и цепочки PDF
через outbox/RabbitMQ/Celery/MinIO остаётся после реализации Gateway routes.

Шрифты Manrope поставляются локально с OFL в `public/fonts/OFL.txt`.
Основные источники: [React Router SPA](https://reactrouter.com/how-to/spa),
[TanStack Query](https://tanstack.com/query/latest/docs/framework/react/overview),
[Web Locks](https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API).

Первое безопасное учебное изменение: поменять подпись карточки в
`app/routes/home.tsx`, затем проверить тесты и сборку. Цвет меняется через
`tokens.css`; согласованный token-тест Django попросит обновить и его тему.

## Ответы на домашние задания

На странице ученика `/homework/{id}` компонент `HomeworkAnswerForm` отправляет
текст и файлы, показывает историю и оценки. Ключ отправки создаётся один раз:
при неизвестном результате кнопка повторяет тот же запрос, а редактирование
заморожено до подтверждения. После перезагрузки сначала читается история.
После возврата появляется новая попытка; после оценки сдача закрывается.

На странице преподавателя `/lessons/{id}` компонент `HomeworkAnswerReview`
показывает последние ответы с ФИО и позволяет открыть историю ученика.
Преподаватель выставляет2–5 либо возвращает работу с обязательным комментарием.
При pending-файлах оценка недоступна, возврат разрешён. Файлы ответа скачиваются
по отдельному приватному пути, а не становятся вложениями общего задания.
Оба списка разбиты на страницы по50записей.

Новые контракты и запросы находятся в `app/features/homework/api.ts`.
Реальные права и конкуренцию проверяет backend, UI не является границей доступа.
Тест `homework-answers.spec.ts` проверяет UI с подставными API: файл, сдачу,
возврат, повторную попытку и оценку. Отдельный backend-тест проверяет настоящие
Gateway/Homework handlers и PostgreSQL; это не один общий контейнерный e2e.
