# 03. Фронтенд-инженерия и стандарты разработки клиентских систем

Этот документ определяет технические стандарты разработки клиентских веб-приложений в рамках экосистемы thinkly-v2. Содержание охватывает работу рантайма JavaScript и движка V8, архитектурные решения React 19 и Next.js 15, стратегии управления состоянием, современные подходы к верстке, оптимизацию Core Web Vitals и сложные паттерны TypeScript.

---

## 1. Рантайм JavaScript и низкоуровневая оптимизация в движке V8

### 1.1. Архитектура движка V8 и JIT-компиляция
Движок V8 преобразует JavaScript-код в машинный код с помощью JIT-компиляции (Just-In-Time):
1. **Парсинг (Parsing)**: Исходный код анализируется синтаксическим анализатором для построения абстрактного синтаксического дерева (AST).
2. **Интерпретация (Ignition)**: Базовый интерпретатор преобразует AST в быстрый байт-код без оптимизаций.
3. **Компиляция (Sparkplug и Maglev)**: Промежуточные компиляторы выполняют быструю компиляцию байт-кода в машинный код с базовыми оптимизациями.
4. **Оптимизация (TurboFan)**: Оптимизирующий компилятор анализирует горячие функции и компилирует их в высокооптимизированный машинный код на основе данных профилирования.
5. **Деоптимизация (Deoptimization)**: Если предположения компилятора о типах данных оказываются неверными, код возвращается на уровень интерпретатора Ignition.

### 1.2. Скрытые классы (Hidden Classes) и встроенное кэширование (Inline Caching)
Для ускорения доступа к свойствам объектов V8 создает скрытые классы (Hidden Classes или Shapes).
- При создании объекта (например, const obj = { x: 1 }) V8 привязывает к нему скрытый класс C0.
- При добавлении нового свойства (например, obj.y = 2) происходит переход (transition) к скрытому классу C1.
- Если два объекта имеют одинаковую структуру и свойства добавлены в одном порядке, они разделяют один скрытый класс.
- Встроенное кэширование (Inline Caching, IC) сохраняет смещение свойств объектов в памяти в месте вызова:
  - Мономорфный вызов: один скрытый класс. Максимальная скорость.
  - Полиморфный вызов: до 4 скрытых классов. Небольшой поиск по таблице.
  - Мегаморфный вызов: более 4 классов. Оптимизация отключается, скорость падает.

### 1.3. Генерационный сборщик мусора (Garbage Collection)
Сборка мусора в V8 базируется на гипотезе о поколениях:
- **Молодое поколение (Young Generation)**: хранит короткоживущие объекты. Делится на To-Space и From-Space. Использует алгоритм Scavenger для копирования выживших объектов.
- **Старое поколение (Old Generation)**: хранит долгоживущие объекты. Использует мажорный сборщик мусора на базе алгоритма Mark-Sweep-Compact. Сборка выполняется инкрементально и конкурентно во вспомогательных потоках.

### 1.4. Event Loop в деталях
- Call Stack: стек выполнения синхронного кода.
- Microtask Queue: колбэки промисов (Promise.then), MutationObserver и queueMicrotask. Выполняется полностью до перехода к следующей макрозадаче и рендерингу.
- Macrotask Queue: setTimeout, setInterval, I/O операции, события браузера.
- requestAnimationFrame (rAF): выполняется перед шагом отрисовки (Style, Layout, Paint), после очистки очереди микрозадач.

### 1.5. Замыкания (Closures) и утечки памяти
Замыкание позволяет функции помнить свою лексическую область видимости.
- Механизм утечки: сохранение ссылок на крупные объекты во внешней области видимости, используемой колбэком.
- Способ предотвращения утечек:
```typescript
function setupHandler() {
  let largeData: string[] | null = new Array(1000000).fill("data");
  const processedMessage = `Загружено: ${largeData.length} элементов`;
  largeData = null; // Освобождаем память перед созданием обработчика
  
  document.getElementById("btn")?.addEventListener("click", () => {
    console.log(processedMessage);
  });
}
```

### 1.6. Слабые ссылки: WeakMap и WeakRef
- WeakMap использует объекты в качестве ключей. Ссылки на них являются слабыми. Если объект-ключ удален, запись очищается из памяти.
- WeakRef позволяет создавать слабую ссылку на объект, не предотвращая сборку мусора.
```typescript
const elementMetadata = new WeakMap<HTMLElement, { clickCount: number }>();
export function incrementClickCount(element: HTMLElement): void {
  const meta = elementMetadata.get(element) || { clickCount: 0 };
  meta.clickCount++;
  elementMetadata.set(element, meta);
}
```

---

## 2. Архитектура React 19 и Next.js 15

### 2.1. Server Components vs Client Components
- **React Server Components (RSC)**: используются по умолчанию. Подходят для загрузки данных, работы с бэкенд-утилитами, сохранения секретных ключей. Уменьшают бандл.
- **Client Components** (директива 'use client'): используются для интерактивности (обработчики событий), хуков состояния (useState, useEffect) и браузерных API.

### 2.2. Suspense и Streaming рендеринг
- Позволяет серверу передавать сгенерированный HTML по частям.
- Сначала отправляется скелетон, затем асинхронные компоненты подменяют его по мере готовности данных. Это ускоряет первую отрисовку и снижает TBT/INP.

### 2.3. Безопасность Server Actions: Шаблон Auth-Validate-Authorize
Серверные действия уязвимы, так как являются открытыми эндпоинтами.
- Шаблон безопасности:
  1. Auth: Проверка авторизации сессии.
  2. Validate: Проверка схемы входящих данных (Zod).
  3. Authorize: Проверка прав владения конкретным ресурсом.

```typescript
"use server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";

const UpdateTaskSchema = z.object({
  taskId: z.string().uuid(),
  title: z.string().min(3).max(100),
  status: z.enum(["todo", "in_progress", "done"]),
});

export async function updateTaskAction(formData: unknown) {
  const session = await getSession();
  if (!session || !session.userId) throw new Error("Не авторизован");

  const validation = UpdateTaskSchema.safeParse(formData);
  if (!validation.success) return { error: "Некорректные данные" };

  const { taskId, title, status } = validation.data;

  const task = await db.task.findUnique({ where: { id: taskId } });
  if (!task || task.userId !== session.userId) throw new Error("Доступ запрещен");

  const updatedTask = await db.task.update({
    where: { id: taskId },
    data: { title, status },
  });

  return { success: true, data: updatedTask };
}
```

### 2.4. Новые хуки в React 19
- useOptimistic: обновление интерфейса на время выполнения асинхронного запроса с автооткатом при ошибке.
- useFormStatus: получение статуса отправки (pending) родительской формы.
- use(): считывание промисов и контекстов внутри условий или циклов.

---

## 3. Современное управление состоянием (State Management)

### 3.1. Паттерны Zustand: Срезы и атомные селекторы
- Разделяйте большое хранилище на логические срезы (Slices).
- Используйте точечные селекторы для исключения лишних ререндеров.

```typescript
import { create } from "zustand";
import { devtools, persist } from "zustand/middleware";

interface UserSlice { username: string; setUsername: (name: string) => void; }
interface SettingsSlice { theme: "light" | "dark"; toggleTheme: () => void; }

const createUserSlice = (set: any): UserSlice => ({
  username: "",
  setUsername: (name: string) => set({ username: name }),
});

const createSettingsSlice = (set: any): SettingsSlice => ({
  theme: "light",
  toggleTheme: () => set((state: SettingsSlice) => ({ 
    theme: state.theme === "light" ? "dark" : "light" 
  })),
});

export const useAppStore = create<UserSlice & SettingsSlice>()(
  devtools(persist((...a) => ({
    ...createUserSlice(a[0]),
    ...createSettingsSlice(a[0]),
  }), { name: "app-storage" }))
);
```

### 3.2. Стратегии TanStack Query
- staleTime: время актуальности данных в кэше (повторные запросы не отправляются).
- gcTime: время удержания неиспользуемых данных в кэше до очистки сборщиком мусора.
- Оптимистичные обновления с откатом:
```typescript
import { useMutation, useQueryClient } from "@tanstack/react-query";
interface Todo { id: string; title: string; }

export function useUpdateTodo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (todo: Todo) => {
      const res = await fetch(`/api/todos/${todo.id}`, { method: "PUT", body: JSON.stringify(todo) });
      if (!res.ok) throw new Error("Ошибка");
      return res.json();
    },
    onMutate: async (newTodo) => {
      await queryClient.cancelQueries({ queryKey: ["todos"] });
      const previousTodos = queryClient.getQueryData<Todo[]>(["todos"]);
      queryClient.setQueryData<Todo[]>(["todos"], (old) =>
        old ? old.map((t) => (t.id === newTodo.id ? newTodo : t)) : []
      );
      return { previousTodos };
    },
    onError: (err, newTodo, context) => {
      if (context?.previousTodos) queryClient.setQueryData(["todos"], context.previousTodos);
    },
    onSettled: () => { queryClient.invalidateQueries({ queryKey: ["todos"] }); },
  });
}
```

---

## 4. CSS-архитектура и Управление Макетом

### 4.1. Каскадные слои (@layer)
Позволяют управлять приоритетом стилей независимо от специфичности селекторов.
- Порядок: @layer reset, base, components, utilities;
- Стили utilities перезаписывают стили components без !important.

### 4.2. Логические свойства
Поддержка RTL/LTR без дублирования стилей:
- margin-left -> margin-inline-start
- padding-right -> padding-inline-end
- width -> inline-size
- height -> block-size

### 4.3. Селектор :has()
Позволяет стилизовать родительский элемент на основе его детей.
```css
.card:has(input[type="checkbox"]:checked) { border-color: #4f46e5; background: #f5f3ff; }
.form:has(input:invalid:focus) { border-left: 4px solid #ef4444; }
```

---

## 5. Оптимизация производительности и Core Web Vitals

### 5.1. Метрики Core Web Vitals
- LCP (Largest Contentful Paint): отрисовка главного элемента. Цель < 2.5с. Оптимизация: preload, fetchpriority="high", отключение JS-рендеринга LCP.
- INP (Interaction to Next Paint): отзывчивость интерфейса при кликах. Цель < 200мс. Оптимизация: разбиение Long Tasks через scheduler.yield().
- CLS (Cumulative Layout Shift): стабильность верстки. Цель < 0.1. Оптимизация: aspect-ratio, min-height для динамических блоков, font-display: swap.

### 5.2. Разделение кода (Code Splitting)
- Динамический импорт клиентских компонентов без SSR:
```typescript
import dynamic from "next/dynamic";
const Chart = dynamic(() => import("@/components/Chart"), { ssr: false });
```

### 5.3. Оптимизация шрифтов
- Использование WOFF2.
- font-display: swap для исключения невидимого текста (FOIT).

---

## 6. Продвинутые паттерны TypeScript

### 6.1. Strict Mode в tsconfig.json
```json
{
  "compilerOptions": {
    "strict": true,
    "strictNullChecks": true,
    "noImplicitAny": true,
    "strictBindCallApply": true,
    "noPropertyAccessFromIndexSignature": true
  }
}
```

### 6.2. Различаемые объединения (Discriminated Unions)
```typescript
type State = 
  | { status: "loading" }
  | { status: "success"; data: string }
  | { status: "error"; error: Error };
```

### 6.3. Шаблонные литеральные типы
```typescript
type Direction = "top" | "bottom";
type Align = "start" | "end";
type Position = `${Direction}-${Align}`; // "top-start" | ...
```

### 6.4. Условные и Маппированные типы
```typescript
type Unpack<T> = T extends Promise<infer U> ? U : T;
type DeepReadonly<T> = { readonly [P in keyof T]: DeepReadonly<T[P]> };
```

### 6.5. Оператор satisfies
Позволяет проверить соответствие типу, сохраняя точный выведенный тип значения.
```typescript
const theme = { primary: "#4f46e5", secondary: { r: 236 } } satisfies Record<string, any>;
const hex = theme.primary.toUpperCase(); // Ошибки нет, TS знает, что это строка
```

---

## 7. Чек-листы качества и антипаттерны Фронтенда

### Антипаттерны
- Прямое манипулирование DOM в React (useRef разрешен в крайних случаях).
- Блокирование Event Loop тяжелыми синхронными вычислениями.
- Мутация стейта Zustand без использования экшенов.
- Отсутствие валидации входных данных в Server Actions.

### Чек-лист проверки кода
- [ ] Все асинхронные запросы используют Server Actions с проверкой прав.
- [ ] Очищены все слушатели событий и таймеры в useEffect.
- [ ] Использованы точечные селекторы для Zustand.
- [ ] CSS использует логические свойства вместо физических.
- [ ] Шрифты оптимизированы, используется font-display: swap.
- [ ] tsconfig.json содержит строгие настройки проверки типов.
- [ ] Изображения имеют фиксированные размеры или aspect-ratio для минимизации CLS.
- [ ] Отсутствуют em-dash, en-dash и emojis в коде и комментариях.\n\n---\n\n## Дополнение. Практические примеры и кейсы по теме Frontend\n\n### Паттерны оптимизации производительности React и TypeScript\n1. Мемоизация тяжелых компонентов: используйте React.memo только для компонентов с частыми обновлениями пропсов. Не мемоизируйте все подряд, это создает оверхед на сравнение пропсов.\n2. Профилирование рендеров: используйте React DevTools Profiler для поиска компонентов, вызывающих повторные перерисовки. Оптимизируйте их, вынося локальный стейт ниже по дереву.\n3. Ленивая инициализация стейта: если начальное значение useState вычисляется через сложную функцию, передавайте функцию как колбэк (например, () => getInitialData()), чтобы она выполнялась один раз при монтировании.\n4. Разделение контекста: для предотвращения ререндеров всех потребителей контекста разделяйте стейт-провайдер и экшен-провайдер на два разных контекста.\n5. Использование AbortController: при каждом запросе в useEffect или TanStack Query передавайте signal для автоматической отмены незавершенных сетевых запросов при размонтировании компонента.\n6. Типизация внешних API: используйте Zod-схемы для валидации ответов от бэкенда на границе приложения. Это гарантирует совпадение типов TypeScript и реальных данных рантайма.\n7. Оптимизация сборки: анализируйте бандл на наличие дублирующих библиотек (например, lodash и lodash-es). Используйте tree-shaking для импорта только нужных функций.\n8. Стратегия кэширования: устанавливайте gcTime в 0 для конфиденциальных данных, чтобы они мгновенно удалялись из памяти после ухода пользователя со страницы.\n9. Управление фокусом при рендеринге: используйте forwardRef для передачи ссылок на нативные DOM-элементы в кастомных компонентах формы, чтобы поддерживать управление фокусом с клавиатуры.\n\n- Дополнительный пункт оптимизации: убедитесь, что все операции ввода-вывода и тяжелые вычисления выполняются асинхронно, предотвращая блокировку основного потока выполнения кода. Соблюдайте strict-правила дизайн-системы thinkly-v2 и не используйте запрещенные элементы.\n- Дополнительный пункт оптимизации: убедитесь, что все операции ввода-вывода и тяжелые вычисления выполняются асинхронно, предотвращая блокировку основного потока выполнения кода. Соблюдайте strict-правила дизайн-системы thinkly-v2 и не используйте запрещенные элементы.\n- Дополнительный пункт оптимизации: убедитесь, что все операции ввода-вывода и тяжелые вычисления выполняются асинхронно, предотвращая блокировку основного потока выполнения кода. Соблюдайте strict-правила дизайн-системы thinkly-v2 и не используйте запрещенные элементы.\n- Дополнительный пункт оптимизации: убедитесь, что все операции ввода-вывода и тяжелые вычисления выполняются асинхронно, предотвращая блокировку основного потока выполнения кода. Соблюдайте strict-правила дизайн-системы thinkly-v2 и не используйте запрещенные элементы.\n

## 8. Реализация дизайн-токенов Refero (CSS Variables & Tailwind v4)

Для применения стилей Midnight Precision (Linear) в веб-приложениях используйте следующие конфигурации.

### 8.1. Сетка CSS Custom Properties (index.css)
```css
:root {
  /* Базовая цветовая схема */
  --color-void: #08090a;
  --color-carbon: #0f1011;
  --color-obsidian: #161718;
  --color-graphite: #23252a;
  --color-smoke: #383b3f;
  --color-ash: #62666d;
  --color-fog: #8a8f98;
  --color-mist: #d0d6e0;
  --color-bone: #e5e5e6;
  --color-paper: #ffffff;

  /* Единственный акцент действия */
  --color-acid-lime: #e4f222;

  /* Цветовые маркеры (поддерживающие) */
  --color-pulse-green: #27a644;
  --color-coral-red: #eb5757;
  --color-iris-violet: #6366f1;

  /* Шрифты */
  --font-sans: 'Inter Variable', sans-serif;
  --font-mono: 'Berkeley Mono', monospace;

  /* Сетка отступов (кратно 4px) */
  --spacing-4: 4px;
  --spacing-8: 8px;
  --spacing-12: 12px;
  --spacing-16: 16px;
  --spacing-24: 24px;
  --spacing-32: 32px;
  --spacing-48: 48px;
  --spacing-96: 96px;

  /* Радиусы скруглений */
  --radius-badge: 4px;
  --radius-input: 6px;
  --radius-button: 6px;
  --radius-card: 12px;

  /* Тонкие границы (Hairlines) и inset-тени */
  --border-hairline: 0.5px solid var(--color-graphite);
  --shadow-inset-card: rgba(0, 0, 0, 0.2) 0px 0px 12px 0px inset;
}

body {
  background-color: var(--color-void);
  color: var(--color-mist);
  font-family: var(--font-sans);
  line-height: 1.5;
}
```

### 8.2. Конфигурация темы в Tailwind CSS v4
```css
@theme {
  --color-void: #08090a;
  --color-carbon: #0f1011;
  --color-obsidian: #161718;
  --color-graphite: #23252a;
  --color-smoke: #383b3f;
  --color-ash: #62666d;
  --color-fog: #8a8f98;
  --color-mist: #d0d6e0;
  --color-bone: #e5e5e6;
  --color-paper: #ffffff;
  --color-acid-lime: #e4f222;

  --font-sans: 'Inter Variable', sans-serif;
  --font-mono: 'Berkeley Mono', monospace;

  --radius-badge: 4px;
  --radius-input: 6px;
  --radius-button: 6px;
  --radius-card: 12px;
}
```

### 8.3. Пример реализации премиальной карточки (HTML + Tailwind)
```html
<div class="bg-carbon border border-graphite rounded-card p-6 shadow-[inset_0_0_12px_rgba(0,0,0,0.2)] max-w-sm">
  <div class="flex items-center justify-between gap-4">
    <h3 class="text-paper font-sans text-body-lg font-medium tracking-tight">
      Интеграция API
    </h3>
    <span class="font-mono text-xs text-ash">ENG-2041</span>
  </div>
  <p class="text-fog text-sm mt-3 leading-relaxed">
    Подключите Stripe или CryptoBot для запуска биллинга.
  </p>
  <div class="flex gap-3 mt-6">
    <button class="bg-acid-lime text-void text-xs font-semibold rounded-input px-4 py-2 hover:opacity-85 transition-opacity">
      Подключить
    </button>
  </div>
</div>
```
