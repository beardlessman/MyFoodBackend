# MyFoodBackend

Каталог блюд для фронтенда MyFoodWeb вместо Google Sheets: SQLite в одном файле и HTTP API на Fastify. Чтение открыто и отдаёт тот же CSV, что раньше отдавала таблица. Правка — JSON-методы под Bearer-токеном.

Подробности контракта — в [`docs/specs/MVP.md`](docs/specs/MVP.md).

## Запуск локально

Нужен Node.js 22.9 или новее.

```bash
npm install
cp .env.example .env            # и вписать ADMIN_TOKEN: openssl rand -hex 32
```

Загрузить текущую таблицу (файл в git не попадает):

```bash
curl -fsSL -o data/catalog.csv \
  "https://docs.google.com/spreadsheets/d/1swqIKO3lQM5mm-BOoYLQ6gKTLGAZDAPWBLhpmyxts80/export?format=csv&gid=0"
npm run import -- ./data/catalog.csv   # created=… updated=… skipped=…
```

Повторный импорт обновляет блюда по имени и не удаляет те, которых нет в файле.

Сервер:

```bash
npm run dev                     # из исходников, перезапуск при правках
npm run build && npm start      # собранный JS из dist/, так же в проде
```

Процесс слушает `HOST:PORT` из `.env` и корректно закрывает базу по Ctrl+C и `SIGTERM`.

## Окружение

| Переменная | Смысл | По умолчанию |
|---|---|---|
| `HOST` | Адрес прослушивания, в проде за прокси `0.0.0.0` | `127.0.0.1` |
| `PORT` | Порт, 1–65535 | `3000` |
| `DATABASE_PATH` | Файл SQLite | `./data/myfood.sqlite` |
| `ADMIN_TOKEN` | Секрет записи, от 16 символов | нет, без него сервер не стартует |

`.env` читается флагом Node `--env-file-if-exists`. Переменные окружения процесса важнее значений из файла.

## API

| Метод | Путь | Доступ | Успех |
|---|---|---|---|
| `GET` | `/health` | открыт | `200` `{"ok":true}` |
| `GET` | `/dishes.csv` | открыт | `200`, CSV для фронтенда |
| `GET` | `/dishes` | открыт | `200`, массив блюд |
| `POST` | `/dishes` | токен | `201`, созданное блюдо |
| `PATCH` | `/dishes/:id` | токен | `200`, блюдо после правки |
| `DELETE` | `/dishes/:id` | токен | `204` |

Ошибки — JSON `{"error": "…"}`: 400 некорректные данные, 401 нет токена, 404 нет блюда или пути, 409 имя занято.

```bash
set -a; source .env; set +a

curl -sS -X POST http://127.0.0.1:3000/dishes \
  -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" \
  -d '{"name":"Омлет","ccal":154,"protein":11,"fat":12,"carbs":1.5,"category":"завтрак"}'

curl -sS -X PATCH http://127.0.0.1:3000/dishes/45 \
  -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" \
  -d '{"ccal":160}'

curl -sS -X DELETE http://127.0.0.1:3000/dishes/45 -H "Authorization: Bearer $ADMIN_TOKEN"
```

Калории и БЖУ — числа от 0 до 100000 или `null`. Имя хранится с заглавной первой буквой: «омлет» и «Омлет» — одно блюдо.

## Подключить фронтенд

Код Vue не меняется. В MyFoodWeb задать адрес CSV и пересобрать:

```text
VITE_SHEET_URL=http://127.0.0.1:3000/dishes.csv      # локально, в .env MyFoodWeb
VITE_SHEET_URL=https://<хост-бэкенда>/dishes.csv     # в настройках Vercel
```

## Прод

Один процесс Node.js 22.9+, постоянный диск под `DATABASE_PATH`, HTTPS перед процессом (Caddy, nginx или хостинг). Функции Vercel не подходят: файл базы между вызовами не сохраняется.

Команда импорта на сервере без `tsx`: `node --env-file-if-exists=.env dist/cli/import-csv.js ./data/catalog.csv`.

Резервная копия на ходу: `sqlite3 data/myfood.sqlite ".backup backup.sqlite"`. Простое копирование файла во время работы может потерять данные из `-wal`.

## Разработка

```bash
npm test             # node:test через tsx
npm run typecheck
npm run demo:db      # data/demo.sqlite с примерами блюд
```
