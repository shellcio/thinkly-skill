# Motion (Анимации)

---

## Кривые плавности

| Переменная | Значение | Когда использовать |
|---|---|---|
| `--ease` | `cubic-bezier(0.4, 0, 0.2, 1)` | Стандартные переходы (hover, fade) |
| `--ease-out` | `cubic-bezier(0, 0, 0.2, 1)` | Появление элементов (enter) |
| `--ease-in` | `cubic-bezier(0.4, 0, 1, 1)` | Только для исчезновения (exit/leave) |
| `--ease-spring` | `cubic-bezier(0.34, 1.56, 0.64, 1)` | Упругий эффект (модалки, тосты) |

**Запрещено**: использовать `ease-in` для hover и появляющихся элементов — это создает ощущение «тормоза».

---

## Тайминги

| Переменная | Длительность | Применение |
|---|---|---|
| `--dur-fast` | 150ms | Hover, focus, маленькие изменения цвета |
| `--dur-base` | 250ms | Стандартные переходы, раскрытие |
| `--dur-slow` | 400ms | Модалки, drawer, сложные анимации |
| `--dur-xslow` | 600ms | Page transitions, hero animations |

---

## Паттерны использования

### Hover на карточке
```css
.card {
  transition: transform var(--dur-fast) var(--ease),
              box-shadow var(--dur-fast) var(--ease);
}
.card:hover {
  transform: translateY(-2px);
  box-shadow: var(--shadow-lg);
}
/* НЕ использовать scale — вызывает layout shift */
```

### Кнопка — клик (active state)
```css
.btn {
  transition: background-color var(--dur-fast) var(--ease),
              transform var(--dur-fast) var(--ease);
}
.btn:active {
  transform: scale(0.98) translateY(1px);
}
```

### Fade in (появление)
```css
@keyframes fadeIn {
  from { opacity: 0; transform: translateY(8px); }
  to   { opacity: 1; transform: translateY(0); }
}
.animate-in {
  animation: fadeIn var(--dur-base) var(--ease-out) both;
}
```

### Модальное окно
```css
@keyframes modalIn {
  from { opacity: 0; transform: scale(0.95) translateY(12px); }
  to   { opacity: 1; transform: scale(1) translateY(0); }
}
.modal {
  animation: modalIn var(--dur-slow) var(--ease-spring) both;
}
```

### Skeleton (загрузка)
```css
@keyframes shimmer {
  0%   { background-position: -200% 0; }
  100% { background-position: 200% 0; }
}
.skeleton {
  background: linear-gradient(
    90deg,
    var(--surface) 25%,
    var(--surface-2) 50%,
    var(--surface) 75%
  );
  background-size: 200% 100%;
  animation: shimmer 1.5s var(--ease) infinite;
}
```

---

## Scroll Animations (GSAP)

Только через GSAP ScrollTrigger или Motion `useScroll()`. **Никогда** через `addEventListener('scroll')`.

```tsx
// GSAP пример — sticky stack карточек
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
gsap.registerPlugin(ScrollTrigger);

// Появление секции при скролле
gsap.from(".section-card", {
  opacity: 0,
  y: 40,
  duration: 0.6,
  ease: "power2.out",
  stagger: 0.1,
  scrollTrigger: {
    trigger: ".section-card",
    start: "top 80%",
  }
});
```

---

## Чеклист анимаций

- [ ] `prefers-reduced-motion` обработан (все анимации деградируют).
- [ ] Нет `ease-in` на hover/enter переходах.
- [ ] Длительности: hover ≤ 150ms, стандарт ≤ 250ms, модалки ≤ 400ms.
- [ ] Нет `addEventListener('scroll')` в React-компонентах.
- [ ] Skeleton-лоадеры вместо спиннеров для контентных блоков.
- [ ] Active state у всех кликабельных элементов.
