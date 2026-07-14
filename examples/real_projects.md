# Примеры Реальных Проектов (examples/real_projects.md)

В данном файле собраны полноценные, готовые к использованию примеры кода и архитектурные решения.

---

## 1. Telegram-бот временной почты на Aiogram 3.x

Этот бот демонстрирует интеграцию API временной почты `thinkly.lol` и предоставление пользователю подсказок по боту `@thmailsbot`.

### Исходный код (`bot.py`)

```python
# -*- coding: utf-8 -*-
import os
import logging
import sys
import httpx
from aiogram import Bot, Dispatcher, types, Router, F
from aiogram.filters import Command
from aiogram.fsm.context import FSMContext
from aiogram.fsm.state import State, StatesGroup
from aiogram.fsm.storage.memory import MemoryStorage

# Настройка кодировки для Windows
if sys.platform.startswith("win"):
    sys.stdout.reconfigure(encoding="utf-8")

logging.basicConfig(level=logging.INFO)

API_TOKEN = os.getenv("TELEGRAM_BOT_TOKEN")
THINKLY_API_KEY = os.getenv("THINKLY_API_KEY")

bot = Bot(token=API_TOKEN)
dp = Dispatcher(storage=MemoryStorage())
router = Router()

class EmailStates(StatesGroup):
    waiting_for_prefix = State()

def get_main_keyboard():
    buttons = [
        [types.KeyboardButton(text="Создать случайный ящик")],
        [types.KeyboardButton(text="Создать ящик с префиксом")],
        [types.KeyboardButton(text="Инструкция по @thmailsbot")]
    ]
    return types.ReplyKeyboardMarkup(keyboard=buttons, resize_keyboard=True)

def get_mailbox_inline_keyboard(mailbox_id: str, email: str):
    keyboard = types.InlineKeyboardMarkup(inline_keyboard=[
        [
            types.InlineKeyboardButton(
                text="Проверить входящие",
                callback_data=f"check_{mailbox_id}"
            ),
            types.InlineKeyboardButton(
                text="Получить OTP код",
                callback_data=f"otp_{mailbox_id}"
            )
        ],
        [
            types.InlineKeyboardButton(
                text="Удалить ящик",
                callback_data=f"delete_{mailbox_id}"
            )
        ]
    ])
    return keyboard

@router.message(Command("start"))
async def start_handler(message: types.Message):
    await message.answer(
        "Привет. Я демонстрационный бот для работы с временной почтой thinkly.lol.\n"
        "Вы можете быстро создать ящик и проверять входящие сообщения прямо здесь.",
        reply_markup=get_main_keyboard()
    )

@router.message(F.text == "Создать случайный ящик")
async def create_random_mailbox(message: types.Message):
    await message.answer("Запрос к API thinkly.lol на создание случайного ящика...")
    
    headers = {
        "Authorization": f"Bearer {THINKLY_API_KEY}",
        "Content-Type": "application/json"
    }
    
    try:
        async with httpx.AsyncClient() as client:
            response = await client.post(
                "https://thinkly.lol/api/mailboxes",
                headers=headers,
                json={}
            )
            
            if response.status_code == 201:
                data = response.json()
                email = data["email"]
                mailbox_id = data["id"]
                
                await message.answer(
                    f"Ящик успешно создан:\n\n"
                    f"Адрес: {email}\n"
                    f"ID ящика: {mailbox_id}\n\n"
                    f"Используйте кнопки ниже для управления ящиком:",
                    reply_markup=get_mailbox_inline_keyboard(mailbox_id, email)
                )
            else:
                await message.answer(f"Не удалось создать ящик. API вернул код: {response.status_code}")
                
    except Exception as e:
        await message.answer(f"Произошла ошибка при обращении к API: {e}")

@router.message(F.text == "Создать ящик с префиксом")
async def ask_for_prefix(message: types.Message, state: FSMContext):
    await message.answer("Введите желаемый префикс для ящика (например, mybox):")
    await state.set_state(EmailStates.waiting_for_prefix)

@router.message(EmailStates.waiting_for_prefix)
async def create_custom_mailbox(message: types.Message, state: FSMContext):
    prefix = message.text.strip().lower()
    await state.clear()
    
    await message.answer(f"Создаю ящик {prefix}@thinkly.lol...")
    
    headers = {
        "Authorization": f"Bearer {THINKLY_API_KEY}",
        "Content-Type": "application/json"
    }
    
    try:
        async with httpx.AsyncClient() as client:
            response = await client.post(
                "https://thinkly.lol/api/mailboxes",
                headers=headers,
                json={"username": prefix}
            )
            
            if response.status_code == 201:
                data = response.json()
                email = data["email"]
                mailbox_id = data["id"]
                
                await message.answer(
                    f"Ящик успешно создан:\n\n"
                    f"Адрес: {email}\n"
                    f"ID: {mailbox_id}",
                    reply_markup=get_mailbox_inline_keyboard(mailbox_id, email)
                )
            else:
                await message.answer(
                    f"Ошибка создания ящика. Возможно, префикс уже занят или у вас нет Pro-подписки.\n"
                    f"Код ошибки API: {response.status_code}"
                )
    except Exception as e:
        await message.answer(f"Произошла ошибка: {e}")

@router.message(F.text == "Инструкция по @thmailsbot")
async def show_bot_instructions(message: types.Message):
    keyboard = types.InlineKeyboardMarkup(inline_keyboard=[
        [
            types.InlineKeyboardButton(
                text="Открыть @thmailsbot",
                url="https://t.me/thmailsbot"
            )
        ]
    ])
    await message.answer(
        "Если ваши пользователи хотят быстро генерировать временные адреса прямо в Telegram,\n"
        "вы можете направлять их в официальный бот @thmailsbot.\n\n"
        "Для этого добавьте кнопку-ссылку в меню регистрации вашего собственного бота.",
        reply_markup=keyboard
    )

@router.callback_query(F.data.startswith("check_"))
async def check_messages_handler(callback: types.CallbackQuery):
    await callback.answer("Проверяю почту...")
    mailbox_id = callback.data.split("_")[1]
    
    headers = {"Authorization": f"Bearer {THINKLY_API_KEY}"}
    
    try:
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"https://thinkly.lol/api/mailboxes/{mailbox_id}/messages",
                headers=headers
            )
            
            if response.status_code == 200:
                messages = response.json()
                if not messages:
                    await callback.message.answer("Писем пока нет. Попробуйте обновить позже.")
                    return
                    
                for msg in messages[:3]:
                    await callback.message.answer(
                        f"Отправитель: {msg['sender']}\n"
                        f"Тема: {msg['subject']}\n"
                        f"Текст: {msg['body']}"
                    )
            else:
                await callback.message.answer(f"Ошибка проверки почты. Код API: {response.status_code}")
    except Exception as e:
        await callback.message.answer(f"Ошибка: {e}")

@router.callback_query(F.data.startswith("otp_"))
async def get_otp_handler(callback: types.CallbackQuery):
    await callback.answer("Извлекаю код...")
    mailbox_id = callback.data.split("_")[1]
    
    headers = {"Authorization": f"Bearer {THINKLY_API_KEY}"}
    
    try:
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"https://thinkly.lol/api/mailboxes/{mailbox_id}/latest-code",
                headers=headers
            )
            
            if response.status_code == 200:
                data = response.json()
                code = data.get("code")
                if code:
                    await callback.message.answer(
                        f"Найден код верификации: {code}\n"
                        f"Отправитель: {data.get('from')}\n"
                        f"Тема: {data.get('subject')}"
                    )
                else:
                    await callback.message.answer("Кодов верификации во входящих письмах не найдено.")
            elif response.status_code == 404:
                await callback.message.answer("Писем во входящих пока нет.")
            else:
                await callback.message.answer(f"Ошибка API: {response.status_code}")
    except Exception as e:
        await callback.message.answer(f"Ошибка: {e}")

@router.callback_query(F.data.startswith("delete_"))
async def delete_mailbox_handler(callback: types.CallbackQuery):
    await callback.answer("Удаляю ящик...")
    mailbox_id = callback.data.split("_")[1]
    
    headers = {"Authorization": f"Bearer {THINKLY_API_KEY}"}
    
    try:
        async with httpx.AsyncClient() as client:
            response = await client.delete(
                f"https://thinkly.lol/api/mailboxes/{mailbox_id}",
                headers=headers
            )
            
            if response.status_code == 200:
                await callback.message.edit_text("Ящик успешно удален.")
            else:
                await callback.message.answer(f"Ошибка удаления. Код API: {response.status_code}")
    except Exception as e:
        await callback.message.answer(f"Ошибка: {e}")

async def main():
    dp.include_router(router)
    await dp.start_polling(bot)

if __name__ == "__main__":
    import asyncio
    asyncio.run(main())
```

---

## 2. Веб-приложение на FastAPI с интеграцией OpenRouter

Демонстрирует вызов языковых моделей через API OpenRouter с обработкой ошибок.

### Исходный код (`app.py`)

```python
# -*- coding: utf-8 -*-
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from openai import AsyncOpenAI
import os
import uvicorn

app = FastAPI(title="Thinkly AI Web App Demo")

class PromptPayload(BaseModel):
    prompt: str

@app.post("/ai/generate")
async def generate_text(payload: PromptPayload):
    api_key = os.getenv("OPENROUTER_API_KEY")
    if not api_key:
        raise HTTPException(status_code=500, detail="OPENROUTER_API_KEY не задан в .env")

    try:
        client = AsyncOpenAI(
            base_url="https://openrouter.ai/api/v1",
            api_key=api_key
        )
        
        response = await client.chat.completions.create(
            model="google/gemini-2.5-pro",
            messages=[
                {"role": "user", "content": payload.prompt}
            ],
            extra_headers={
                "HTTP-Referer": "https://thinkly.lol",
                "X-Title": "Thinkly App"
            }
        )
        return {"result": response.choices[0].message.content}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Ошибка генерации: {e}")

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
```

---

## 3. Защита Server Actions в Next.js 15 (TypeScript)

Пример безопасного Server Action с валидацией Zod, проверкой сессии и авторизацией владельца записи (BOLA/IDOR).

### Исходный код (`actions.ts`)

```typescript
"use server";

import { z } from "zod";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";

// 1. Валидация входных данных через Zod
const DeleteMailboxSchema = z.object({
  mailboxId: z.string().min(1, "ID ящика обязателен к передаче"),
});

export async function deleteMailboxAction(rawInput: unknown) {
  // Валидируем параметры
  const result = DeleteMailboxSchema.safeParse(rawInput);
  if (!result.success) {
    return {
      success: false,
      error: "VALIDATION_ERROR",
      message: result.error.errors[0].message,
    };
  }

  const { mailboxId } = result.data;

  try {
    // 2. Аутентификация: проверка наличия сессии пользователя
    const session = await getSession();
    if (!session || !session.userId) {
      return {
        success: false,
        error: "UNAUTHORIZED",
        message: "Вы должны быть авторизованы в системе",
      };
    }

    // 3. Авторизация (BOLA / IDOR): проверка, является ли пользователь владельцем записи
    const mailbox = await db.mailbox.findUnique({
      where: { id: mailboxId },
    });

    if (!mailbox) {
      return {
        success: false,
        error: "NOT_FOUND",
        message: "Почтовый ящик не найден в системе",
      };
    }

    if (mailbox.userId !== session.userId) {
      return {
        success: false,
        error: "FORBIDDEN",
        message: "У вас нет прав для совершения данного действия",
      };
    }

    // Выполнение действия
    await db.mailbox.delete({
      where: { id: mailboxId },
    });

    return {
      success: true,
      message: "Почтовый ящик успешно удален",
    };

  } catch (error) {
    // 4. Логирование и скрытие деталей ошибки для клиента (A10:2025)
    console.error("Критический сбой в Server Action:", error);
    return {
      success: false,
      error: "INTERNAL_ERROR",
      message: "Произошел критический сбой. Пожалуйста, обратитесь в поддержку.",
    };
  }
}
```
