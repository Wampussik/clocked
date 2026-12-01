# Clocked

Персональный веб-трекер прохождения видеоигр («Backloggd для себя и знакомых»).
Список игр со статусами, оценки, рецензии и публичный профиль-витрина по ссылке
`/[username]`.

## Возможности

- Вход по magic-link (Supabase Auth).
- Поиск игр через RAWG API и добавление в свой список: статус, оценка, рецензия, даты.
  Одну игру можно залогировать несколько раз (перепрохождения).
- «Мой список» с мгновенной клиентской фильтрацией по статусам.
- Публичный профиль `/[username]` с SSR: статистика, гистограмма оценок, «Любимое» (до 5 игр),
  дневник с рецензиями и динамическая OG-картинка для превью в соцсетях.
- Row Level Security на всех таблицах: доступ к данным ограничен на уровне БД,
  а не только в коде приложения.
- Тёмная и светлая темы.
- e2e-скрипты проверяют бэкенд и RLS-политики.

Дорожная карта: трекинг выхода игр с письмами через Resend (см. [`docs/STATUS.md`](docs/STATUS.md)).

## Стек

- **Next.js 16 (App Router) + TypeScript**
- **Supabase** — PostgreSQL, Auth, Storage, RLS
- **Drizzle ORM** + drizzle-kit
- **Tailwind CSS v4 + shadcn/ui**
- **RAWG API** (источник данных об играх)
- Хостинг: Vercel + Supabase · email: Resend (с Этапа 3)

## Структура проекта

```
src/
  app/                     # маршруты App Router
  components/ui/           # shadcn/ui
  lib/
    env.ts                 # валидация серверного окружения (zod)
    db/
      schema.ts            # Drizzle-схема всех таблиц + RLS-политики
      index.ts             # admin-клиент (db) + RLS-scoped клиент (withRls)
    supabase/
      client.ts            # браузерный клиент
      server.ts            # серверный клиент (Server Components / Actions)
      middleware.ts        # обновление сессии
    games/
      client.ts            # RAWG-клиент: поиск + получение игры по id
      types.ts             # типы RAWG + маппер в кэш games
  proxy.ts                 # Next 16 proxy (бывш. middleware) — рефреш сессии
drizzle/                   # сгенерированные SQL-миграции
supabase/setup.sql         # триггер авто-создания профиля (применить вручную)
scripts/test-rawg.ts       # тестовый запрос к RAWG
drizzle.config.ts
```

### Слои доступа к данным и RLS

RLS включён на всех таблицах с первого дня (см. `drizzle/0000_init.sql`):

- **Публичное чтение** — `profiles`, `games`, `favorites` и `game_logs` со
  `is_public = true` видны всем (роли `anon`/`authenticated`).
- **Записи** — только владельцем (`auth.uid() = user_id`).
- **`release_tracking`** — полностью приватная (только владелец).

Клиент `db` (в `lib/db/index.ts`) подключается ролью-владельцем и **обходит RLS** —
использовать только в доверенном серверном коде (кэш RAWG, cron). Для доступа от
имени пользователя используется `withRls(userId, fn)`, который выполняет запрос в
транзакции под ролью `authenticated`/`anon`, чтобы политики применялись.

## Настройка (Этап 0)

1. Скопируй окружение и заполни значения:

   ```bash
   cp .env.example .env.local
   ```

   - **Supabase**: Project Settings → API (URL, publishable key, secret key) и
     Database → Connection string (pooled `:6543` в `DATABASE_URL`, direct `:5432`
     в `DIRECT_URL`).
   - **RAWG**: https://rawg.io/apidocs → бесплатный ключ по e-mail → `RAWG_API_KEY`.

2. Применить схему и RLS к БД:

   ```bash
   npm run db:migrate      # применяет drizzle/0000_init.sql
   ```

   Затем один раз выполнить `supabase/setup.sql` в Supabase SQL Editor
   (триггер авто-создания профиля при регистрации).

3. Проверить RAWG:

   ```bash
   npm run games:test "elden ring"
   ```

4. Запустить приложение:
   ```bash
   npm run dev
   ```

## Скрипты

| Команда               | Действие                                   |
| --------------------- | ------------------------------------------ |
| `npm run dev`         | dev-сервер                                 |
| `npm run build`       | production-сборка                          |
| `npm run db:generate` | сгенерировать миграцию из схемы            |
| `npm run db:migrate`  | применить миграции                         |
| `npm run db:push`     | синхронизировать схему без файлов миграций |
| `npm run db:studio`   | Drizzle Studio                             |
| `npm run games:test`  | тестовый поиск игры в RAWG                 |

## Чек-лист Этапа 0 — что проверить руками

- [ ] `.env.local` заполнен, `npm run build` проходит.
- [ ] `npm run db:migrate` создал 5 таблиц + enum `game_status` в Supabase.
- [ ] В Supabase → Authentication → Policies у всех таблиц включён RLS и видны
      политики (публичное чтение + owner-only записи).
- [ ] Выполнен `supabase/setup.sql`; после регистрации тестового юзера в
      `public.profiles` автоматически появляется строка.
- [ ] `npm run games:test "zelda"` возвращает список игр с обложками и годами.
