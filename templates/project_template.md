# Шаблон Структуры Проекта (templates/project_template.md)

Базовый каркас папок и конфигурационных файлов для новых проектов.

## 1. Дерево каталогов (Workspace Tree)

```text
my-app/
├── .github/
│   └── workflows/
│       └── ci-cd.yml      - Пайплайн линтинга, проверок и деплоя
├── config/
│   ├── settings.py        - Парсинг env-переменных, настройки приложения
│   └── db.py              - Инициализация подключения к БД
├── docker/
│   ├── Dockerfile.dev     - Сборка образа для локальной разработки
│   └── Dockerfile.prod    - Финальный оптимизированный prod-образ
├── docs/
│   ├── decisions/         - Папка для ADR (Architectural Decision Records)
│   ├── api.md             - Описание API контрактов
│   └── database.md        - Схемы таблиц базы данных
├── src/
│   ├── app/               - Точки входа, роутинг, глобальные провайдеры
│   ├── features/          - Фичи приложения (Feature-Based Modular)
│   │   ├── auth/          - Фича авторизации
│   │   └── users/         - Фича управления пользователями
│   └── shared/            - Общие хелперы, утилиты
├── tests/
│   ├── unit/              - Модульные тесты
│   └── integration/       - Интеграционные тесты с базой
├── .env.example           - Шаблон переменных окружения
├── docker-compose.yml     - Локальный запуск зависимостей (PostgreSQL, Redis)
└── README.md              - Описание проекта для разработчиков
```
