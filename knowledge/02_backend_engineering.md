# 02. Бэкенд-инженерия и разработка распределенных систем

## Источники и справочная литература
- Node.js Design Patterns (Mario Casciaro)
- Django for APIs (William S. Vincent)
- Flask Web Development (Miguel Grinberg)
- You Don't Know JS Yet (Kyle Simpson)
- Стандарты бэкенд-разработки Thinkly

---

## 1. Архитектурные паттерны Node.js и асинхронное выполнение

### 1.1 Reactor Pattern (Паттерн Реактор)
Паттерн Реактор лежит в основе асинхронной событийно-ориентированной модели Node.js, позволяя выполнять неблокирующие операции ввода-вывода (I/O) в одном потоке.
- Event Demultiplexer (Демультиплексор): системный механизм (epoll в Linux, kqueue в macOS, IOCP в Windows), собирающий уведомления о готовности ресурсов ввода-вывода.
- Libuv: библиотека на C, реализующая Event Loop и Thread Pool для блокирующих системных вызовов.
- Handles и Requests:
  - Handles (Дескрипторы): долгоживущие ресурсы (например, `uv_tcp_t` для сокетов, `uv_timer_t` для таймеров). Они представляют активные системные ресурсы, способные многократно производить операции ввода-вывода в процессе своего жизненного цикла.
  - Requests (Запросы): краткосрочные операции на дескрипторах (например, `uv_write_t` для записи данных). Каждый запрос привязан к конкретному Handle.
- Алгоритм работы Event Loop:
  1. Timers: выполнение коллбэков, запланированных через `setTimeout()` и `setInterval()`.
  2. Pending Callbacks: выполнение системных коллбэков ввода-вывода, отложенных с предыдущей итерации.
  3. Idle, Prepare: внутреннее использование движком libuv для оптимизаций.
  4. Poll: опрос демультиплексора на предмет новых событий ввода-вывода. Если очередь пуста и нет таймеров, поток блокируется на этом этапе.
  5. Check: выполнение коллбэков, зарегистрированных с помощью `setImmediate()`.
  6. Close Callbacks: выполнение коллбэков закрытия ресурсов (например, `socket.on('close')`).

### 1.2 Observer Pattern (EventEmitter)
Класс `EventEmitter` реализует паттерн Наблюдатель. Он синхронно обходит массив зарегистрированных слушателей для конкретного события при вызове `emit()`.
- Утечки памяти: возникают, когда слушатель регистрируется на долгоживущем объекте (например, `process` или глобальном синглтоне) из контекста короткоживущего запроса и не удаляется после завершения запроса. Ссылка на обработчик не позволяет сборщику мусора освободить память короткоживущей области.
- Предотвращение утечек: использование метода `.once()` для разовых событий, принудительное удаление слушателей через `.off()` или `.removeListener()`.

Пример утечки и безопасного кода:
```javascript
const EventEmitter = require('events');
const dbMonitor = new EventEmitter();

// Утечка памяти
function handleLeaking(req, res) {
  dbMonitor.on('db_error', (err) => console.error(err));
  res.end('Leaked');
}

// Безопасно
function handleSafe(req, res) {
  const onError = (err) => console.error(err);
  dbMonitor.on('db_error', onError);
  res.on('finish', () => dbMonitor.off('db_error', onError));
  res.end('Safe');
}
```

### 1.3 Потоки (Streams) и управление Backpressure
Потоки позволяют обрабатывать данные чанками без перегрузки RAM.
- Типы: Readable (источник), Writable (приемник), Transform (изменение "на лету"), PassThrough (дублирование без изменений).
- Backpressure (Обратное давление): если Writable записывает данные медленнее, чем Readable читает, буфер переполняется и `write()` возвращает `false`. Readable должен вызвать `pause()`. При освобождении буфера Writable генерирует событие `drain`, после чего Readable вызывает `resume()`.
- Рекомендация: используйте функцию `pipeline()` из модуля `stream` вместо `.pipe()`, так как она корректно обрабатывает ошибки во всех звеньях и закрывает неиспользуемые дескрипторы.

Пример цепочки потоков:
```javascript
const { pipeline, Transform } = require('stream');
const fs = require('fs');

const upperCase = new Transform({
  transform(chunk, enc, cb) { cb(null, chunk.toString().toUpperCase()); }
});

pipeline(
  fs.createReadStream('in.txt'),
  upperCase,
  fs.createWriteStream('out.txt'),
  (err) => { if (err) console.error('Ошибка:', err); }
);
```

### 1.4 Promises и async/await
Асинхронность в V8 управляется очередями задач:
- Microtask Queue (промисы, `process.nextTick`): имеет абсолютный приоритет. Выполняется полностью перед переходом Event Loop к следующей фазе макрозадач.
- Macrotask Queue (таймеры, I/O): выполняется поочередно.
- Компиляция async/await: код компилируется в конечный автомат на базе генераторов и промисов. Каждый `await` неявно разделяет функцию, оборачивая остаток кода в коллбэк для `.then()`.

Пример desugared кода:
```javascript
function fetchDataCompiled() {
  return new Promise((resolve, reject) => {
    const generator = (function* () {
      try {
        const result = yield getPromise();
        resolve(result);
      } catch (err) {
        reject(err);
      }
    })();
    function step(nextF) {
      let next = nextF();
      if (next.done) return;
      Promise.resolve(next.value).then(
        (v) => step(() => generator.next(v)),
        (e) => step(() => generator.throw(e))
      );
    }
    step(() => generator.next());
  });
}
```

### 1.5 Модели конкурентности
- Worker Threads: выполняются в одном процессе, делят память через `SharedArrayBuffer` и общаются через `MessagePort`. Подходят для CPU-bound вычислений.
- Child Process: отдельные процессы ОС с изоляцией памяти, общающиеся через IPC. Методы: `exec` (буферизация), `spawn` (потоки), `fork` (Node-процессы с IPC).
- Cluster: создание дочерних процессов (fork) с балансировкой входящих TCP-соединений по алгоритму Round-Robin.

---

## 2. Python Asyncio и FastAPI Patterns

### 2.1 Event Loop Policy
Python `asyncio` использует политики для настройки цикла событий. По умолчанию применяется стандартный селектор. Для продакшн-систем в Linux рекомендуется переопределять политику на `uvloop` (Cython-обертка над libuv), увеличивающую пропускную способность ввода-вывода.
```python
import asyncio
import uvloop
asyncio.set_event_loop_policy(uvloop.EventLoopPolicy())
```

### 2.2 asyncio.gather против asyncio.wait
- `asyncio.gather(*tasks, return_exceptions=False)`: запускает задачи конкурентно. Если одна упала с ошибкой, остальные продолжают работу в фоне, но `gather` сразу пробрасывает исключение вверх.
- `asyncio.wait(tasks, return_when=...)`: возвращает множества `done` и `pending`. Требует ручной отмены незавершенных задач из `pending` через `task.cancel()` для предотвращения утечек памяти.

Пример безопасной отмены задач:
```python
import asyncio

async def fetch(url, t):
    await asyncio.sleep(t)
    return f"ok-{url}"

async def main():
    tasks = [asyncio.create_task(fetch("api", 1)), asyncio.create_task(fetch("db", 5))]
    done, pending = await asyncio.wait(tasks, timeout=2.0)
    for t in pending:
        t.cancel()
        try:
            await t
        except asyncio.CancelledError:
            pass
```

### 2.3 Ограничение конкурентности через Semaphores
Для исключения HTTP 429 ошибок и перегрузки СУБД количество одновременных запросов ограничивают с помощью `asyncio.Semaphore`.
```python
async def fetch_sem(sem, client, url):
    async with sem:
        return await client.get(url)
```

### 2.4 Паттерн Producer-Consumer через asyncio.Queue
Используется для сглаживания пиковых нагрузок и фоновой обработки задач.
```python
async def worker(queue):
    while True:
        item = await queue.get()
        try:
            await process(item)
        finally:
            queue.task_done()
```

### 2.5 Расчет размера пула соединений с БД
Формула для расчета оптимального размера пула:
```
connections = (cores * 2) + effective_spindle_count
```
Где `cores` - число ядер CPU СУБД, `effective_spindle_count` - число дисков в RAID (для SSD равно 1). Превышение размера ведет к деградации из-за контекстных переключений процессов базы данных.

### 2.6 Рекомендации по использованию httpx.AsyncClient
Всегда переиспользуйте один экземпляр `httpx.AsyncClient` для всего жизненного цикла приложения. Создание клиента на каждый запрос приводит к быстрому исчерпанию системных сокетов.

---

## 3. Паттерны проектирования в FastAPI

### 3.1 Цепочки внедрения зависимостей (Dependency Injection)
- FastAPI поддерживает вложенные зависимости через `Depends()`. По умолчанию результаты вызовов кэшируются в рамках запроса (`use_cache=True`). Для получения новых экземпляров при каждом вызове установите `use_cache=False`.

### 3.2 Фоновые задачи: BackgroundTasks против Celery
- `BackgroundTasks` (FastAPI): выполняются в том же процессе после отправки ответа. Подходят для быстрого I/O (отправка писем, логирование). Не имеют персистентности (задачи теряются при краше процесса).
- Celery / BullMQ: распределенные очереди с персистентностью в брокере (Redis/RabbitMQ). Подходят для тяжелых CPU-задач и гарантированной обработки.

### 3.3 Порядок выполнения Middleware
Middleware выполняются по принципу луковицы: на этапе запроса - снизу вверх (от первых зарегистрированных к последним), на этапе ответа - сверху вниз. Неверный порядок может нарушить работу CORS или аутентификации.

### 3.4 Обработчики исключений и lifespan
- Переопределяйте встроенный `RequestValidationError` для возврата кастомной структуры ошибок.
- Используйте контекстный менеджер `@asynccontextmanager lifespan` для инициализации клиентов БД/кэша при старте и корректного закрытия соединений при завершении процесса приложения.

### 3.5 Валидация Pydantic v2 и Response Models
- `@field_validator` проверяет отдельные поля.
- `@model_validator(mode="after")` используется для валидации зависимых полей.
- Параметр `response_model` в роутах гарантирует очистку ответа от лишних данных. Использование `response_model_exclude` отсекает приватные поля.

---

## 4. Django ORM и Оптимизация Запросов

### 4.1 select_related против prefetch_related
- `select_related`: делает SQL `JOIN` для связей ForeignKey и OneToOne. Выполняется один запрос.
- `prefetch_related`: делает дополнительный запрос с оператором `IN` для ManyToMany и обратных связей, соединяя объекты в памяти Python. Решает проблему N+1 запросов.

### 4.2 annotate против aggregate
- `annotate`: добавляет вычисляемое поле к каждой строке QuerySet (генерирует SQL `GROUP BY`).
- `aggregate`: рассчитывает итоговые значения (Avg, Sum) по всей выборке, возвращая словарь.

### 4.3 Q-объекты и F-выражения
- Q-объекты: позволяют строить сложные фильтры с логическими операторами AND, OR, NOT.
- F-выражения: позволяют ссылаться на поля модели прямо в БД, предотвращая race conditions при конкурентных обновлениях.
```python
Product.objects.filter(id=1).update(stock=F('stock') - 1)
```

### 4.4 Database Routers, Custom Managers и QuerySets
- Database Routers: разделяют чтение и запись (отправка GET в Read Replica, POST/PUT в Master).
- Custom QuerySets: позволяют инкапсулировать логику выборки (например, `Post.objects.published()`).

### 4.5 Сигналы Django и их подводные камни
Сигналы (`pre_save`, `post_save`) усложняют отладку из-за неявного вызова. Они не срабатывают при вызовах `bulk_create` и `update`. Вызов `.save()` внутри `post_save` может вызвать бесконечную рекурсию. Рекомендуется заменять их методами моделей или сервисными функциями.

---

## 5. Интеграция платежных систем

### 5.1 Stripe (https://stripe.com/) Webhook Verification и Idempotency Keys
- Бэкенд обязан проверять подпись вебхуков через `stripe.Webhook.construct_event` для защиты от ложных запросов.
- Idempotency Key: клиент передает UUID в заголовке `Idempotency-Key`. Результат выполнения транзакции кэшируется в Redis на 24 часа. При повторном запросе возвращается кэшированный ответ.

### 5.2 Stripe Checkout против Payment Intents
- Stripe Checkout: перенаправляет на страницу оплаты Stripe. Безопасно, не требует PCI-DSS сертификации.
- Payment Intents: API для создания кастомных платежных форм на фронтенде с полным контролем шагов оплаты.

### 5.3 Telegram Crypto Pay Bot API / CryptoBot (https://help.send.tg/en/articles/10279948-crypto-pay-api)
- `createInvoice`: генерация счета для оплаты криптовалютой через официальный API.
- Вебхуки: проверяются расчетом HMAC-SHA256 подписи от тела запроса с использованием хэша токена бота в качестве секретного ключа.

Пример проверки подписи вебхука Crypto Pay:
```python
import hmac, hashlib
def verify_crypto_webhook(body, signature, token):
    secret = hashlib.sha256(token.encode()).digest()
    expected = hmac.new(secret, body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature)
```

### 5.4 anore.cc / Platega (https://platega.io/)
- Агрегатор платежных решений для быстрой интеграции альтернативных способов оплаты.
- Бэкенд-интеграция выполняется по протоколу API Platega. Обязательна верификация подписи входящих коллбэков об изменении статуса счета для исключения уязвимостей типа ложных успешных оплат.

### 5.5 Subscription Lifecycle
Бэкенд должен обрабатывать события изменения статуса подписок (`trialing`, `active`, `past_due`, `unpaid`, `canceled`) для автоматического управления доступом пользователей.

---

## 6. Очереди фоновых задач

### 6.1 Архитектура Celery
- Broker: транспорт сообщений (RabbitMQ, Redis).
- Result Backend: хранилище результатов выполнения задач (Redis, PostgreSQL).
- Workers: процессы, выполняющие задачи из очередей.
- Celery Beat: планировщик периодических задач.

### 6.2 Retries и routing в Celery
- Повторные попытки: настраиваются через `autoretry_for` с экспоненциальным бэкоффом.
- Маршрутизация: медленные задачи (генерация PDF) направляются в отдельные очереди во избежание блокировки быстрых задач (отправка SMS).
- Flower: веб-интерфейс для мониторинга очередей и лимитов выполнения.

### 6.3 BullMQ для Node.js
Очередь на базе Redis. Поддерживает приоритеты задач, лимитирование частоты выполнения (rate limiting) и иерархические зависимости выполнения задач (Parent-Child).

---

## 7. Стратегии кэширования

### 7.1 Redis структуры данных
- String: кэш JSON-строк.
- Hash: хранение профилей объектов с возможностью точечного обновления полей.
- Sorted Set: реализация Rate Limiter и лидербордов.
- HyperLogLog: подсчет уникальных пользователей (DAU) с минимальным расходом памяти.

### 7.2 TTL и Cache Invalidation
- TTL: предотвращает устаревание кэша. Во избежание лавины запросов (Cache Stampede) к TTL добавляют случайный сдвиг (jitter).
- Паттерны: Cache-Aside (ленивая загрузка), Write-Through (синхронная запись в кэш и БД), Write-Behind (асинхронная запись в БД).

### 7.3 Redis Sentinel против Redis Cluster
- Sentinel: обеспечивает отказоустойчивость (High Availability) через автовыбор нового Master при падении.
- Cluster: обеспечивает горизонтальное масштабирование и автоматическое распределение данных (Sharding) по хэш-слотам.

---

## 8. Контрольный список качества бэкенда (QA Checklist)
- [ ] Все вызовы внешних API ограничены таймаутами.
- [ ] Проблема N+1 запросов решена через select_related / prefetch_related.
- [ ] При асинхронном выполнении незавершенные задачи отменяются корректно.
- [ ] Все вебхуки платежей проходят криптографическую проверку подписи.
- [ ] Задан TTL для всех ключей кэширования с добавлением случайного сдвига (jitter).
- [ ] Фоновые задачи вынесены в Celery или BullMQ.
