# База знаний. Хранилище дизайн-токенов и эталонных дизайн-систем

Этот документ содержит точные спецификации, дизайн-токены (CSS Custom Properties и Tailwind v4), правила верстки и примеры компонентов для эталонных дизайн-систем, воссозданных по стандартам Refero Styles.

---

## 1. Apple (España) — Light Mode (Огромные заголовки и воздух)

Эстетика чистого, просторного галерейного пространства с гигантской контрастной типографикой и минималистичными элементами. Цвета присутствуют только в изображениях продуктов, интерфейс строго монохромен.

### 1.1. CSS Custom Properties (index.css)
```css
:root {
  /* Colors */
  --color-primary-ink: #1d1d1f;
  --gradient-primary-ink: linear-gradient(184deg, #1d1d1f 20%, #0000f9 76%, #252525 95%);
  --color-mid-gray: #707070;
  --color-deep-gray: #474747;
  --color-hairline: #d6d6d6;
  --color-canvas: #f5f5f7;
  --color-paper: #ffffff;
  --color-cool-wash: #e8e8ed;
  --color-faded-surface: #fafafc;
  --color-quiet-dot: #777779;
  --color-electric-blue: #0071e3;
  --color-link-blue: #0066cc;
  --color-ember: #b64400;

  /* Typography — Font Families */
  --font-sf-pro-display: 'SF Pro Display', ui-sans-serif, system-ui, sans-serif;
  --font-sf-pro-text: 'SF Pro Text', ui-sans-serif, system-ui, sans-serif;

  /* Type Scale & Letter Spacing */
  --text-micro: 12px;
  --text-caption: 14px;
  --text-body-sm: 17px;
  --text-body: 21px;
  --text-body-lg: 28px;
  --text-subheading: 32px;
  --text-heading-sm: 40px;
  --text-heading: 56px;
  --text-heading-lg: 80px;
  --text-display: 96px;

  /* Spacing */
  --spacing-4: 4px;
  --spacing-8: 8px;
  --spacing-12: 12px;
  --spacing-16: 16px;
  --spacing-20: 20px;
  --spacing-24: 24px;
  --spacing-32: 32px;
  --spacing-40: 40px;
  --spacing-48: 48px;
  --spacing-80: 80px;
  --spacing-120: 120px;

  /* Border Radii */
  --radius-cards: 28px;
  --radius-links: 10px;
  --radius-badges: 36px;
  --radius-buttons: 980px;
}
```

### 1.2. Tailwind v4 Theme Configuration
```css
@theme {
  --color-primary-ink: #1d1d1f;
  --color-mid-gray: #707070;
  --color-deep-gray: #474747;
  --color-hairline: #d6d6d6;
  --color-canvas: #f5f5f7;
  --color-paper: #ffffff;
  --color-cool-wash: #e8e8ed;
  --color-electric-blue: #0071e3;
  --color-link-blue: #0066cc;
  --color-ember: #b64400;

  --font-display: 'SF Pro Display', ui-sans-serif, system-ui, sans-serif;
  --font-sans: 'SF Pro Text', ui-sans-serif, system-ui, sans-serif;

  --radius-cards: 28px;
  --radius-buttons: 980px;
}
```

### 1.3. Ключевые правила верстки (Do's & Don'ts)
*   **Do**:
    *   Для заголовков от 56px и выше ставьте отрицательный трекинг до `-0.025em` (`tracking-tighter`), создавая фирменную плотность текста.
    *   Чередуйте фоны секций между чистым белым (`#ffffff`) и мягким серым (`#f5f5f7`) для разделения контента.
    *   Все кнопки CTA должны иметь форму вытянутой пилюли (`rounded-full` или `980px`).
*   **Don't**:
    *   Никаких внешних теней у карточек. Объекты отделяются цветом фона и скруглениями 28px.
    *   Не используйте другие акцентные цвета кроме синего (`#0071e3`). Ссылки в тексте должны быть цвета `#0066cc`.
    *   Не центрируйте параграфы текста. Заголовки могут быть по центру, но описания выравниваются по левому краю.

---

## 2. Linear — Dark Mode (Midnight Precision)

Интерфейс профессионального инструмента разработчика. Предельная строгость, отсутствие декоративных градиентов, глубина за счет наложения сланцевых поверхностей и тонких границ.

### 2.1. CSS Custom Properties (index.css)
```css
:root {
  /* Colors */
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
  
  /* Primary Active Accent */
  --color-acid-lime: #e4f222;
  --color-pulse-green: #27a644;
  --color-coral-red: #eb5757;

  /* Typography */
  --font-sans: 'Inter Variable', sans-serif;
  --font-mono: 'Berkeley Mono', monospace;

  /* Radii */
  --radius-small: 2px;
  --radius-badge: 4px;
  --radius-input: 6px;
  --radius-button: 6px;
  --radius-card: 12px;
}
```

### 2.2. Tailwind v4 Theme Configuration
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
  --color-acid-lime: #e4f222;

  --font-sans: 'Inter Variable', sans-serif;
  --font-mono: 'Berkeley Mono', monospace;

  --radius-card: 12px;
  --radius-button: 6px;
}
```

### 2.3. Ключевые правила верстки (Do's & Don'ts)
*   **Do**:
    *   Разделяйте области тонкими рамками 0.5px цвета Graphite (`#23252a`).
    *   Используйте моноширинный шрифт Berkeley Mono для шорткатов и мелких ID (размер 12-13px).
    *   Добавляйте кнопочным элементам внутреннюю inset-тень для создания эффекта гравировки.
*   **Don't**:
    *   Не используйте скругления карточек более 12px.
    *   Не ставьте кислотный лайм (`#e4f222`) более одного раза на экран.
    *   Избегайте цветного текста. Весь контент находится на шкале серого от `#d0d6e0` до `#62666d`.

---

## 3. Stripe — Light Mode (Indigo-Ink Ledger)

Эстетика финансового отчета высокой точности. Чистые белые плоскости с чернильным синим текстом и выразительными акцентами индиго.

### 3.1. CSS Custom Properties (index.css)
```css
:root {
  /* Colors */
  --color-indigo-ink: #533afd;
  --color-indigo-hover: #7389ff;
  --color-midnight-ink: #061b31;
  --color-slate: #64748d;
  --color-steel: #50617a;
  --color-smoke: #839bc8;
  --color-canvas: #ffffff;
  --color-band: #f8fafd;
  --color-frost: #e5edf5;
  --color-lavender-border: #b9b9f9;
  --color-lilac-border: #d6d9fc;
  --color-periwinkle-wash: #e8e9ff;
  --color-deep-violet: #182659;

  /* Typography */
  --font-sohne-var: 'sohne-var', sans-serif;

  /* Radii */
  --radius-cards: 4px;
  --radius-inputs: 4px;
  --radius-buttons: 4px;
  --radius-tags: 9999px;
}
```

### 3.2. Tailwind v4 Theme Configuration
```css
@theme {
  --color-indigo-ink: #533afd;
  --color-indigo-hover: #7389ff;
  --color-midnight-ink: #061b31;
  --color-slate: #64748d;
  --color-steel: #50617a;
  --color-smoke: #839bc8;
  --color-mist: #f8fafd;
  --color-frost: #e5edf5;

  --font-sans: 'sohne-var', sans-serif;

  --radius-card: 4px;
  --radius-button: 4px;
}
```

### 3.3. Ключевые правила верстки (Do's & Don'ts)
*   **Do**:
    *   Используйте очень тонкие начертания (weight 300) для заголовков.
    *   Создавайте строгие кнопки с радиусом скругления строго 4px.
    *   Используйте фон подложки `#f8fafd` для контрастного разделения крупных логических блоков.
*   **Don't**:
    *   Никаких круглых или сильно скругленных кнопок (кроме тегов).
    *   Запрещено центрировать текст в абзацах и списках. Все выравнивается по левому краю.
    *   Не заливайте цветом индиго большие фоновые площади. Индиго — только для кнопок, иконок и ссылок.

---

## 4. Reflect Notes — Dark Mode (Cosmic Violet)

Атмосферный темный дизайн с глубоким фиолетовым отливом, имитирующий ночное звездное небо. Подходит для личных дневников и творческих приложений.

### 4.1. CSS Custom Properties (index.css)
```css
:root {
  /* Colors */
  --color-cosmic-void: #0a0712;
  --color-cosmic-surface: #120e1e;
  --color-cosmic-elevated: #1b162b;
  --color-cosmic-border: #2c2445;
  --color-violet-accent: #a78bfa;
  --color-violet-hover: #c4b5fd;
  --color-cosmic-text: #e2e0e7;
  --color-cosmic-muted: #9ca3af;

  /* Typography */
  --font-sans: 'Inter', sans-serif;

  /* Radii */
  --radius-cards: 16px;
  --radius-buttons: 8px;
}
```

### 4.2. Tailwind v4 Theme Configuration
```css
@theme {
  --color-cosmic-void: #0a0712;
  --color-cosmic-surface: #120e1e;
  --color-cosmic-border: #2c2445;
  --color-violet-accent: #a78bfa;
  --color-cosmic-text: #e2e0e7;

  --radius-card: 16px;
  --radius-button: 8px;
}
```

### 4.3. Ключевые правила верстки
*   **Do**: Использование мягких фиолетовых рамок и полупрозрачных заливок для карточек.
*   **Don't**: Избегайте резкого белого цвета для текста, используйте мягкие серые тона с фиолетовым подтоном (`#e2e0e7`).

---

## 5. Notion — Warm Mode (Cozy Paper Workspace)

Эстетика рабочей тетради. Теплые желтовато-серые оттенки бумаги, простые рамки и функциональность.

### 5.1. CSS Custom Properties (index.css)
```css
:root {
  /* Colors */
  --color-notion-paper: #fbfbfa;
  --color-notion-ink: #37352f;
  --color-notion-muted: #7a7a78;
  --color-notion-border: #e3e2e0;
  --color-notion-select: #f1f1ef;
  
  /* Typography */
  --font-sans: 'Inter', sans-serif;
  --font-serif: 'Lyon-Text', Georgia, serif;

  /* Radii */
  --radius-cards: 3px;
  --radius-buttons: 3px;
}
```

### 5.2. Tailwind v4 Theme Configuration
```css
@theme {
  --color-notion-paper: #fbfbfa;
  --color-notion-ink: #37352f;
  --color-notion-border: #e3e2e0;

  --font-sans: 'Inter', sans-serif;
  --font-serif: Georgia, serif;

  --radius-card: 3px;
  --radius-button: 3px;
}
```

### 5.3. Ключевые правила верстки
*   **Do**: Используйте шрифты с засечками (Serif) для длинных текстов статей, Sans-Serif — для элементов управления.
*   **Don't**: Никаких размытых теней и градиентов. Плоские заливки и тонкие контуры.