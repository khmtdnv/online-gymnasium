[![Орбита — онлайн-гимназия. Один учебный день, четыре взгляда на него.](docs/orbita/cover.jpg)](https://online-education.fun/)

<div align="center">

[**Открыть демо ↗**](https://online-education.fun/)　·　[Галерея](#галерея)　·　[Архитектура](#архитектура)　·　[Запуск](#запуск)

[![CI](https://github.com/khmtdnv/online-gymnasium/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/khmtdnv/online-gymnasium/actions/workflows/ci.yml)
![Python](https://img.shields.io/badge/Python-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![Django](https://img.shields.io/badge/Django-124737?logo=django&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)

</div>

# Орбита · Online Gymnasium

Ученик сдаёт фото решения, преподаватель оставляет комментарий, а родитель видит оценку в дневнике. Администратор может перейти от процента сданных работ к списку учеников конкретного класса.

В репозитории две части: **[интерактивная витрина](showcase/)** и **[сервисы гимназии](services/)**. На сайте работает витрина с вымышленными данными. Она не подключается к школьному API, не отправляет файлы на сервер и не запрашивает доступ к камере или микрофону.

## Как попробовать

Откройте [online-education.fun](https://online-education.fun/) и выберите роль. Регистрация не нужна.

| Роль | Что посмотреть |
| :--- | :--- |
| **Ученик** | Войти на физику, поднять руку, открыть расписание, приложить тестовый файл к ДЗ. |
| **Преподаватель** | Начать геометрию, рисовать на доске, сверить автоотметки, выдать задание классу. |
| **Родитель** | Открыть дневник ребёнка, найти оценку и прочитать комментарий преподавателя. |
| **Администратор** | Управлять классами и демодоступами, сравнить успеваемость, выгрузить отчёт в CSV. |

**Один сценарий для трёх ролей.** Сдайте работу по алгебре за Артёма → «Сменить роль» → «Преподаватель» → «Проверка» → поставьте оценку → «Сменить роль» → «Родитель» → «Дневник». Используйте одну вкладку: обновление страницы или выход из демо сбрасывает изменения.

## Галерея

[![Главная ученика: текущий урок, задания, расписание и оценки](docs/orbita/day.jpg)](docs/orbita/day.jpg)

| Комната урока | Проверка работы |
| :---: | :---: |
| [![Презентация, участники и чат](docs/orbita/lesson.jpg)](docs/orbita/lesson.jpg) | [![Работа ученика и форма оценки](docs/orbita/review.jpg)](docs/orbita/review.jpg) |
| **Семейный дневник** | **Аналитика школы** |
| [![Оценки и комментарии](docs/orbita/diary.jpg)](docs/orbita/diary.jpg) | [![Показатели школы и графики](docs/orbita/reports.jpg)](docs/orbita/reports.jpg) |

<details>
<summary>Выбор роли и мобильные экраны</summary>

![Выбор демоаккаунта](docs/orbita/login.jpg)

<p align="center">
  <img src="docs/orbita/phone.jpg" width="34%" alt="Главная на телефоне">
  <img src="docs/orbita/phone-room.jpg" width="34%" alt="Урок на телефоне">
</p>

</details>

## Архитектура

Схема относится к локальному стеку. Публичная витрина запускается отдельно и не требует Docker или баз данных.

[Как оценка попадает из Gateway в журнал →](docs/backend-architecture.md) На примере одной записи разобраны проверка прав, разделение команд и запросов, внедрение зависимостей через Dishka и маппинг доменных сущностей в SQLAlchemy.

```mermaid
flowchart LR
    UI["React · TypeScript"] --> GW["API Gateway"]
    BO["Django Backoffice"] --> GW
    GW --> Study["Расписание · Журнал · ДЗ"]
    GW --> Extra["Документы · Платежи · Ручка"]
    GW --> Reports["Аналитика"]
    Study --> Bus["Kafka"]
    Bus --> Reports
    Bus --> Alerts["Уведомления"]
    Reports --> CH[(ClickHouse)]
```

| Область | Код |
| :--- | :--- |
| Портал и доступ | [Frontend](services/frontend/) · [Gateway](services/gateway/) · [Backoffice](services/backoffice/) |
| Учебный процесс | [Schedule](services/schedule/) · [Journal](services/journal/) · [Homework](services/homework/) · [Pen](services/pen/) |
| События и отчётность | [Analytics](services/analytics/) · [Notifications](services/notifications/) |
| Документооборот и расчёты | [Documents](services/documents/) · [Billing](services/billing/) |

## Запуск

### Витрина без сервера приложения

Из корня репозитория, с Node.js 24 и Python 3:

```bash
node showcase/build.mjs
python3 -m http.server 4173 --bind 127.0.0.1 --directory showcase/dist
```

Откройте [127.0.0.1:4173](http://127.0.0.1:4173/). Для сборки не нужен `npm install`. [Браузерные проверки и границы демо →](showcase/README.md)

### Портал и микросервисы

Для **новой локальной установки** без прежних `.env` и Docker-томов:

```bash
python3 tools/init_local_env.py
docker compose up --build -d
```

Портал: [localhost:8080](http://localhost:8080/). Это конфигурация для разработки. Не выставляйте её напрямую в интернет и не используйте реальные данные учеников.

[Настройка и тестирование](docs/development.md) · [Веб-контур](deploy/web/README.md) · [Журнал](services/journal/README.md) · [Миграция уроков](docs/legacy-lessons-migration.md)
