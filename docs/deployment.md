# Развёртывание

## Локально / демо

```bash
cp .env.example .env
docker compose up --build -d     # http://localhost:8080
```

## Продакшн (HTTPS)

1. Сервер с Docker, DNS-запись домена на сервер.
2. `.env`: `DOMAIN`, длинный случайный `SECRET_KEY`, `POSTGRES_PASSWORD`, `PAYMENT_DEMO_ENABLED=false` (после подключения реального провайдера), SMTP (`EMAIL_*`).
3. Первый сертификат:
   ```bash
   docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d proxy frontend backend worker db redis
   docker compose -f docker-compose.yml -f docker-compose.prod.yml run --rm certbot certonly --webroot -w /var/www/certbot -d $DOMAIN --email you@example.com --agree-tos
   docker compose -f docker-compose.yml -f docker-compose.prod.yml restart proxy
   ```
4. Сертификат обновляется контейнером `certbot` каждые 12 часов.

При `DEBUG=false` backend отказывается стартовать со слабым `SECRET_KEY`, включает HSTS, secure-cookies и редирект на HTTPS (`HTTPS=true`).

## CI/CD

`.github/workflows/ci.yml`: тесты backend, проверка миграций, `eval_generators`, тесты и сборка frontend, сборка Docker-образов. Деплой — `git pull && docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build` на сервере (или шаг в CI с SSH-ключом).

## Файлы

Загрузки хранятся как извлечённый текст в БД; экспорт формируется на лету. Для S3-совместимого хранилища задайте `AWS_STORAGE_BUCKET_NAME`, `AWS_S3_ENDPOINT_URL` и установите `django-storages[s3]`.
