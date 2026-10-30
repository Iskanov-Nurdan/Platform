# Конструктивный учитель

Образовательная платформа по ТЗ (P0 + P1 + P2) на кыргызском и русском:

- **Генераторы для учителей:** план урока (4 модели), КТП, УМК, силлабус, презентации (3 стиля), тесты (8 форматов, до 4 вариантов), экзаменационные билеты, модульные работы, рабочие листы, карточки.
- **Помощь студентам:** сокращение текста (из вашего текста или файла), реферат, СРС, 10 деловых документов, подготовка выступления.
- **Редактор:** автосохранение, версии, сравнение и восстановление, шаблоны, печать карточек, экспорт DOCX / PDF / PPTX / XLSX.
- **Образование:** курсы с уроками, заданиями, итоговым тестом и сертификатом; бесплатные тесты самооценки; консультации по медиаграмотности.
- **Коммерция и организации:** тарифы, оплата с подписанными вебхуками, кабинеты организаций с общим лимитом, аналитика, общая библиотека с модерацией.

```
платформа/
├── backend/    Django 5.2 + DRF, Celery, PostgreSQL, Redis
├── frontend/   React 18 + TypeScript + Vite + Tailwind
├── docker-compose.yml
├── scripts/backup.sh
└── docs/superpowers/   ТЗ и план реализации
```

## Запуск одной командой

```bash
cp .env.example .env        # при необходимости поменяйте SECRET_KEY и пароли
docker compose up --build -d
```

Откройте http://localhost:8080. При первом старте backend сам применяет миграции и создаёт демо-данные.

| Кто | Логин | Пароль |
|---|---|---|
| Учитель (3 готовых документа) | `teacher@demo.kg` | `Demo12345!` |
| Администратор (`/admin/`) | `admin@demo.kg` | `Admin12345!` |

Swagger: http://localhost:8080/api/v1/docs/ · OpenAPI: `/api/v1/schema/`

## Разработка без Docker

```bash
# backend (SQLite, генерация выполняется сразу без Celery-воркера)
cd backend
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/python manage.py migrate && .venv/bin/python manage.py seed_demo
CELERY_TASK_ALWAYS_EAGER=true .venv/bin/python manage.py runserver

# frontend (в другом терминале): http://localhost:5173, /api проксируется на :8000
cd frontend && npm install && npm run dev
```

## Тесты

```bash
cd backend && .venv/bin/pytest -q                 # 312 тестов API и бизнес-логики
cd backend && .venv/bin/python manage.py eval_generators   # эталонные сценарии генераторов (ky + ru)
cd frontend && npx vitest run                     # 75 тестов компонентов
cd frontend && npx playwright test                # 7 E2E-сценариев против http://localhost:8080
python loadtest/loadtest.py --base http://localhost:8080 --users 50   # нагрузочный тест (docs/load-testing.md)
# против dev-серверов: E2E_BASE_URL=http://localhost:5173 npx playwright test
```

## Как устроена генерация

1. `POST /api/v1/generation-jobs/` проверяет параметры, тариф и лимит, создаёт задачу `queued` и списывает одну генерацию. Заголовок `Idempotency-Key` защищает от двойного списания.
2. Celery-воркер вызывает провайдера ИИ через слой `backend/ai/`. Временные ошибки повторяются (3 попытки). При окончательной ошибке задача получает статус `failed`, генерация возвращается в лимит.
3. Результат проверяется и сохраняется как документ (версия 1). Frontend опрашивает статус и открывает редактор.

Сейчас активен **`MockProvider`**: он собирает материал из шаблонов (`backend/ai/templates/`) с подстановкой предмета, класса и темы. Часы и даты КТП, распределение минут по этапам урока и равноценность вариантов теста считаются детерминированно, а не «на глаз».

### Подключение настоящего ИИ

1. Создайте `backend/ai/<provider>.py` с классом-наследником `ai.base.Provider` и методом `generate(req: GenerationRequest) -> dict`. Он должен возвращать то же, что и шаблоны в `ai/templates/` (`{"content": ..., "meta": ...}`).
2. Зарегистрируйте его в `ai/registry.py:get_provider()` и задайте `AI_PROVIDER=<provider>` в `.env`.

Генераторы, редактор и экспорт менять не нужно.

## Резервное копирование

```bash
./scripts/backup.sh        # pg_dump → backups/ГГГГ-ММ-ДД_ЧЧ-ММ.sql.gz, хранит 14 последних
```

Ошибки сервера пишутся в `backend/logs/errors.log` (в Docker это том `backend_logs`). Действия пользователей (вход, экспорт, восстановление версии, удаление) пишутся в журнал аудита в админке.

## Админ-панель (`/admin/`)

Пользователи и роли, тарифы и лимиты (число генераций в месяц), модели уроков (названия и этапы модели **3E** задаются здесь), задачи генерации, документы, опубликованные тесты, журнал аудита.

## Документация

`docs/architecture.md`, `docs/admin-guide.md`, `docs/ai-integration.md`, `docs/deployment.md` (HTTPS, CI/CD), `docs/services-and-costs.md`, `docs/known-limitations.md`, `docs/load-testing.md`.

## Известные ограничения демо

- Ответы ИИ заготовлены шаблонами. Тексты правдоподобны, но не написаны под конкретную программу. Каждый документ помечен «требует проверки педагогом».
- Оплата идёт через тестовый провайдер (страница «Тестовая оплата»); реальный провайдер подключается классом в `backend/payments/providers/`.
- Письма восстановления пароля выводятся в лог backend (`EMAIL_BACKEND` = console). Для реальной почты задайте в `.env`: `EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend`, `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`.
