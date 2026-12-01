# Clocked — статус проекта

> Последнее обновление: 2026-07-14
> Полное ТЗ и поэтапный план: [`docs/TZ.md`](./TZ.md)

Персональный трекер прохождения игр («Backloggd для себя»). Публичные профили `/[username]`,
статусы / оценки / рецензии. Центральная сущность — `game_logs` (лог, не запись 1:1: одну игру
можно залогировать несколько раз). Интерфейс на русском, аудитория RU+EN.

Работаем по этапам: план → код → что проверить, и **ждём «ок» перед переходом на следующий этап**.

---

## Стек

| Слой        | Технология |
|-------------|------------|
| Framework   | Next.js 16 (App Router, Turbopack) + TypeScript |
| БД / Auth   | Supabase (Postgres + Auth + Storage + RLS) |
| ORM         | Drizzle ORM + drizzle-kit |
| UI          | Tailwind CSS v4 + shadcn/ui (пресет base-nova, на `@base-ui/react`) |
| Игры        | **RAWG API** (не IGDB — см. ниже) |
| Хостинг     | Vercel + Supabase |
| Email       | Resend (Этап 3) |

**Ключевые отклонения от привычного Next.js (версия 16 — ломающие изменения):**
- Конвенция `middleware.ts` → **`proxy.ts`** (экспорт `proxy`).
- `cookies()`, `params`, `searchParams` — асинхронные (Promise).
- ESLint-правило `react-hooks/set-state-in-effect` — это **ошибка**, не предупреждение.
- shadcn base-nova строится на `@base-ui/react` (не Radix): компоненты используют `render`,
  а не `asChild`; но Dialog/Select берут `open`/`onOpenChange`/`value`/`onValueChange` как в Radix.

**Отклонение от ТЗ:** вместо IGDB используем **RAWG API**. Причина — регистрация приложения на
Twitch (нужна для IGDB OAuth) заблокирована: требует 2FA, а 2FA не ставится (не принимает номер).
RAWG: ключ через query-параметр `?key=`, `background_image` — это скриншот 16:9 (не бокс-арт).

---

## Инфраструктура

- **Supabase:** регион `aws-0-eu-west-1` (project ref — в `.env.local`).
- **Новый формат ключей:** `sb_publishable_...` / `sb_secret_...` (не старые anon/service JWT).
- **Соединения с БД:** pooled `DATABASE_URL` (порт 6543, `prepare:false`) для приложения;
  direct `DIRECT_URL` (5432) для миграций. Пул `db/index.ts` — `max:5`
  (пулер Supabase общий, лимит ~200; не плодить соединения, фоновые `next dev/start`
  убивать после тестов).
- **RLS с первого дня:** политики выражены прямо в Drizzle-схеме через `drizzle-orm/supabase`.
  - `db` (admin-клиент) — обходит RLS.
  - `withRls(userId | null, fn)` — открывает транзакцию, ставит `request.jwt.claims` +
    `set local role authenticated/anon`, так что `auth.uid()` работает и RLS применяется
    на уровне БД. `withRls(null)` = анонимная публичная витрина.
- `.env.local` (в .gitignore) — реальные креды; `.env.example` — в репозитории.

---

## Прогресс по этапам

### ✅ Этап 0 — фундамент (готов)
- Схема Drizzle, RLS в схеме, триггер `handle_new_user` (сидит профиль с username `user_<8chars>`)
  применены к Supabase.
- RAWG-клиент работает (`npm run games:test`).

### ✅ Этап 1 — MVP (готов, протестирован)
- Auth (magic-link).
- Поиск игр в RAWG → добавление лога в модалке.
- «Мой список» `/library` с фильтром по статусу.
- Редактирование / удаление лога.
- `/settings` — установка username.

### ✅ Этап 2 — публичные профили (готов, протестирован)
- `/[username]` — SSR, читается через `withRls(null)` (анонимная витрина).
- Плитки статистики, гистограмма оценок.
- Ряд «Любимое» (тумблер «в избранное» в модалке лога, до 5 игр).
- Дневник с рецензиями.
- `generateMetadata` + динамическая OG-картинка `opengraph-image.tsx` (next/og, латиница).
- Резерв системных username.

### 🎨 Дизайн
- Фиолетовый акцент (oklch, hue 290), утилиты `.bg-glow` / `.bg-grid` / `.text-gradient`.
- Шрифт **Inter** (единый, с кириллицей). Перебирали по вкусу: Manrope → Unbounded → Rubik → Inter.
- Заголовки `font-bold`, тёмная тема по умолчанию (next-themes, `.dark` class-based).
- Постер-сетка карточек, свечение.

### 🔧 Пост-Этап-2 доработки (2026-07-14)
- **Качество картинок:** `next/image` недобирал ширину → щедрый `sizes` + `quality={90}` +
  `next.config.ts` `images.qualities: [75, 90, 95]`.
- **Скорость фильтров в `/library`:** было медленно, т.к. каждый клик = полный SSR-переход
  (сетевая валидация сессии в middleware + странице + транзакции к БД в eu-west-1). Переделал на
  **клиентскую фильтрацию:**
  - `app/library/page.tsx` грузит все логи один раз (`getMyLogs` + `getMyFavoriteGameIds` +
    `getMyProfile` в `Promise.all`).
  - `components/library-games.tsx` (client) держит state статуса, фильтрует массив в браузере,
    считает счётчики через `useMemo`.
  - `components/status-filter.tsx` — теперь client-компонент с `onChange` (кнопки, не `<Link>`).
  - Результат: переключение мгновенное, без похода на сервер.

### 📋 Этап 3 — трекинг релизов (следующий, ждёт «ок»)
- Флаг «следить за выходом» на запланированных играх.
- Vercel Cron / Supabase Edge Function раз в сутки сверяет даты выхода из RAWG.
- Уведомление письмом через Resend.

### 📋 Этап 4 — опциональное (по ТЗ)

---

## Тесты (все зелёные)

| Команда           | Что проверяет | Примечание |
|-------------------|---------------|------------|
| `npm run test:e2e`    | бэкенд Этапа 1 + RLS | — |
| `npm run test:stage2` | публичный профиль + RLS-на-чужом + OG | нужен сервер на :3100 |
| `scripts/ui-render-test.ts` | реальный вход через GoTrue + рендер страниц | порт 3100, bcryptjs |
| `npm run games:test`  | RAWG-клиент | — |

Хедлесс-тестирование при magic-link барьере решено так: создаём подтверждённые строки
`auth.users` на уровне БД с bcrypt-паролями, входим через реальный GoTrue, снимаем cookie
через `@supabase/ssr` `setSession`.

---

## Известные грабли / TODO-мелочи

- `package.json` `name` всё ещё **`questlog`** (старое имя проекта). Не синхронизировали — не просили.
- Общая задержка на **первой** загрузке страниц и при добавлении/редактировании лога — это регион
  БД (eu-west-1), не архитектурная проблема. На UX списка уже не влияет.
- После UI-тестов не забывать убивать фоновые `next dev`/`next start` (иначе исчерпание
  соединений пулера, EMAXCONN).
