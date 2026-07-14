# Шаблон Telegram-бота на Aiogram 3.x (templates/telegram_bot_template.md)

Готовый каркас папок и обработчиков для быстрой сборки Telegram-ботов.

## 1. Архитектура бота

```text
bot-project/
├── handlers/
│   ├── __init__.py
│   ├── start.py           - Обработка команды /start и главного меню
│   └── email.py           - Работа с временной почтой (FSM)
├── middlewares/
│   └── logging.py         - Логирование входящих обновлений
├── states/
│   └── email_states.py    - Состояния FSM диалога
├── utils/
│   └── thinkly_api.py     - Клиент взаимодействия с thinkly.lol
├── config.py              - Конфигурационные файлы
├── requirements.txt       - Зависимости проекта
└── main.py                - Точка входа, запуск бота (polling/webhooks)
```
