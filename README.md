# Бэкенд для приложения «Что я ем.»

Фронтенд: [MyFoodWeb](https://github.com/beardlessman/MyFoodWeb)

Сервер на Node.js и TypeScript. Пока умеет одно: отдать список блюд из `data/meals.json`.

## Запуск локально

Нужен Node.js 22 или новее.

```bash
npm install
npm run dev
```

По умолчанию сервер слушает `0.0.0.0:3000`. Список блюд локально:

```bash
curl http://127.0.0.1:3000/dishes
```

Документация API: [http://127.0.0.1:3000/docs](http://127.0.0.1:3000/docs)

Адрес и порт можно задать переменными `HOST` и `PORT`.

## Запуск как на хостинге

```bash
npm run build
npm start
```

`npm start` запускает уже собранный JavaScript из `dist/`, без `tsx`.

## Проверка

```bash
npm test
npm run typecheck
```
