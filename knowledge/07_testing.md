# 07. Системное Тестирование и Обеспечение Качества (Testing and QA)

Руководство базируется на принципах ускорения обратной связи, описанных в "The Phoenix Project" и "The Unicorn Project". Автоматизированное тестирование снижает объем незапланированной работы (Unplanned Work). Проектирование тестов опирается на требования к ПО (Software Requirements), сценарии использования (Writing Effective Use Cases) и модели взаимодействия компонентов из UML Distilled.

Источники:
- How Google Tests Software (Джеймс Уиттакер, Джейсон Арбон, Джефф Каролло)
- Specification by Example (Гойко Аджич)
- xUnit Test Patterns (Джерард Месарош)
- Effective Software Testing (Маурисио Анише)
- Explore It! (Элизабет Хендриксон)
- Agile Testing и More Agile Testing (Лиза Криспин, Джанет Грегори)
- Growing Object-Oriented Software, Guided by Tests (Стив Фримен, Крис Прайс)
- Lessons Learned in Software Testing (Джем Канер, Джеймс Бах, Брет Петтичорд)

---

## 1. Пирамида тестирования и контрактные тесты

### 1.1. Распределение тестов в пирамиде (70% / 20% / 10%)
Пирамида определяет соотношение тестов для баланса скорости обратной связи и надежности:
- **Unit-тесты (70%)**: Тестируют изолированные функции и классы. Выполняются за миллисекунды, изолированы от внешних систем через заглушки. Обеспечивают состояние потока (Flow) разработчиков за счет мгновенной проверки бизнес-логики.
- **Integration-тесты (20%)**: Проверяют взаимодействие модулей, баз данных, очередей и внешних API. Предотвращают несовместимость схем данных и сбои интеграции.
- **E2E-тесты (10%)**: Имитируют действия пользователей через UI/API. Тестируют всю систему, медленные в прогоне и дорогие в поддержке. Проверяют критические сценарии (оплата, регистрация).

### 1.2. Контрактное тестирование микросервисов (Pact)
Контрактные тесты заменяют хрупкие E2E-тесты при проверке совместимости API независимых сервисов.
- **Принцип**: Consumer-Driven Contracts. Потребитель (Consumer) генерирует pact-файл (JSON-спецификацию запросов и ответов). Поставщик (Provider) проверяет свой код на соответствие этому файлу.
- **Алгоритм**:
  1. Consumer пишет тест контракта и генерирует JSON-файл (pact).
  2. Pact загружается в Pact Broker.
  3. CI-пайплайн Provider скачивает контракт и запускает его верификацию на своем API.
  4. Инструмент can-i-deploy проверяет статус верификации перед деплоем Consumer.

```mermaid
sequenceDiagram
    participant Consumer as Consumer
    participant Broker as Pact Broker
    participant Provider as Provider
    Consumer->>Consumer: Тесты и генерация pact
    Consumer->>Broker: Публикация контракта
    Provider->>Broker: Скачивание контракта
    Provider->>Provider: Верификация на API
    Provider->>Broker: Отправка результатов
    Consumer->>Broker: Запрос can-i-deploy
    Broker-->>Consumer: Разрешение деплоя
```

Пример теста Consumer на Python:
```python
from pact import Consumer, Provider
pact = Consumer('WebClient').has_pact_with(Provider('UserService'))
def test_get_user_details():
    (pact.given('User with ID 100 exists')
     .upon_receiving('A request for user 100')
     .with_request(method='GET', path='/users/100', headers={'Authorization': 'Bearer token'})
     .will_respond_with(status=200, body={'id': 100, 'name': 'John Doe'}))
    with pact:
        client = UserClient(pact.uri)
        user = client.get_user(100, token='token')
        assert user['name'] == 'John Doe'
```

Пример верификации Provider:
```python
from pact import Verifier
def test_verify_provider():
    verifier = Verifier(provider='UserService', provider_base_url='http://localhost:8000')
    success, logs = verifier.verify_pacts(
        pact_urls=['http://pact-broker.local/pacts/provider/UserService/consumer/WebClient/latest']
    )
    assert success == 0
```

---

## 2. Роли и классификация тестов в Google (How Google Tests Software)

В Google используется четкое разделение ролей инженеров и физическая классификация тестов с жесткими ограничениями среды исполнения.

### 2.1. Роли инженеров: SWE, SET, TE
- **SWE (Software Engineer)**. Разработчик. Пишет код фич и малые (Small) тесты. Отвечает за качество создаваемого им кода.
- **SET (Software Engineer in Test)**. Разработчик в тестировании. Фокусируется на тестируемости (testability) кода и инструментах автоматизации. Создает фреймворки, мок-библиотеки, пишет средние (Medium) тесты.
- **TE (Test Engineer)**. Инженер по тестированию. Фокусируется на качестве продукта с точки зрения пользователя. Проводит исследовательское тестирование, создает сценарии крупных (Large) тестов и оценивает релизные риски.

### 2.2. Классификация тестов по размеру (Small, Medium, Large)
В Google тесты делятся по физическому размеру и ограничениям песочницы (sandbox):

| Ограничение | Small (Малые) | Medium (Средние) | Large (Крупные) |
| :--- | :--- | :--- | :--- |
| Сетевые вызовы | Запрещены | Только localhost | Разрешены любые |
| База данных | Только in-memory | Локальная (localhost) | Реальная внешняя |
| Процессы | Запрещены сторонние | Локальные процессы | Разрешены любые |
| Время работы | < 100 мс | < 2-5 секунд | До нескольких часов |
| Стабильность | Максимальная | Высокая | Низкая (flaky) |

- **Small тесты**: Выполняются в одном процессе. Сеть заблокирована на уровне ядра ОС. Любые обращения к диску или внешним API заменяются моками.
- **Medium тесты**: Могут запускать локальные процессы и общаться по сети в пределах localhost (например, работа с БД в Docker-контейнере).
- **Large тесты**: Работают на реальных тестовых стендах, проверяют интеграцию между системами и сетевые соединения.

### 2.3. Метрики качества Google
- **Code Coverage**: Процент покрытия кода малыми и средними тестами.
- **Transition Metrics**: Скорость перехода багов между состояниями и коэффициент повторного открытия (reopen rate).
- **Bug Density**: Число дефектов на тысячу строк кода (KLOC) для локализации проблемных зон.
- **Quality Dashboards**: Инструменты агрегации стабильности тестов и готовности релиза.

---

## 3. Методология Agile Testing и квадранты

Agile Testing строится на непрерывном тестировании силами всей команды на протяжении всего жизненного цикла разработки.

### 3.1. Квадранты гибкого тестирования (Q1 - Q4)

```mermaid
graph TD
    subgraph "Бизнес-ориентированные (Business-Facing)"
        Q2["Квадрант Q2 (Поддержка команды)<br/>- Функциональные тесты<br/>- Сценарии использования<br/>- Прототипы"]
        Q3["Квадрант Q3 (Оценка продукта)<br/>- Исследовательское тестирование<br/>- Юзабилити-тесты<br/>- Приемочные тесты (UAT)"]
    end
    subgraph "Технологически-ориентированные (Technology-Facing)"
        Q1["Квадрант Q1 (Поддержка команды)<br/>- Unit-тесты<br/>- Компонентные тесты<br/>- Автоматизация TDD"]
        Q4["Квадрант Q4 (Оценка продукта)<br/>- Нагрузочные тесты (k6)<br/>- Тесты безопасности<br/>- Надежность"]
    end
    classDef default fill:#f9f9f9,stroke:#333,stroke-width:1px;
```

- **Q1 (Технологические, поддержка команды)**: Юнит- и компонентные тесты. Полностью автоматизированы, встроены в CI/CD, дают быструю обратную связь разработчикам.
- **Q2 (Бизнес-тесты, поддержка команды)**: Функциональные проверки пользовательских историй, прототипы. Проверяют соответствие требованиям бизнеса.
- **Q3 (Бизнес-тесты, оценка продукта)**: Исследовательское тестирование, юзабилити-тесты, UAT. Выполняются вручную для оценки удобства и поиска сложных логических багов.
- **Q4 (Технологические, оценка продукта)**: Производительность, нагрузка, безопасность, масштабируемость. Выполняются с помощью инструментов (k6, OWASP).

### 3.2. Автоматизация и ручное тестирование
Автоматизация (Q1, Q2) предотвращает регрессию, а ручное тестирование (Q3) направлено на исследование поведения системы и поиск скрытых аномалий.

---

## 4. Спецификация на примерах (Specification by Example - SBE)

SBE - методология разработки, переводящая требования в точные исполняемые спецификации, служащие одновременно тестами и живой документацией.

### 4.1. Живая документация (Living Documentation)
Спецификации пишутся на языке бизнеса, запускаются в CI/CD и всегда отражают текущую логику системы. Документация не устаревает, так как любое расхождение кода с требованиями вызывает падение тестов.

### 4.2. Исполняемые спецификации (Gherkin и Glue Code)
Спецификации пишутся по шаблону Given-When-Then.

Пример спецификации (`features/discount.feature`):
```gherkin
Feature: Расчет скидки покупателя
  Scenario Outline: Применение скидки в зависимости от статуса и суммы
    Given клиент имеет статус "<status>"
    When сумма покупки составляет <amount> рублей
    Then итоговая скидка должна быть <discount>%

    Examples:
      | status  | amount | discount |
      | Gold    | 1000   | 10       |
      | Silver  | 1000   | 5        |
```

Связывание на Python (библиотека `behave`):
```python
from behave import given, when, then
from app.calculator import calculate_discount

@given('клиент имеет статус "{status}"')
def step_impl_status(context, status):
    context.client_status = status

@when('сумма покупки составляет {amount:d} рублей')
def step_impl_amount(context, amount):
    context.purchase_amount = amount

@then('итоговая скидка должна быть {discount:d}%')
def step_impl_discount(context, discount):
    result = calculate_discount(context.client_status, context.purchase_amount)
    assert result == discount
```

### 4.3. Ключевые паттерны процесса SBE
1. **Collaborating**: Обсуждение требований разработчиками, тестировщиками и бизнесом (Three Amigos) для выявления пробелов до написания кода.
2. **Illustrating**: Использование конкретных примеров вместо абстрактных формулировок.
3. **Refining**: Очистка примеров от технических деталей реализации и дубликатов.
4. **Automating**: Преобразование примеров в исполняемые тесты без изменения бизнес-текста.
5. **Validating**: Регулярный запуск тестов в CI/CD для поддержания актуальности живой документации.

---

## 5. xUnit Test Patterns: паттерны фикстур, заглушек и запахи тестов

Систематизирует шаблоны проектирования тестов и способы борьбы с дефектами их структуры (запахами).

### 5.1. Запахи тестов (Test Smells)
- **Obscure Test (Непонятный тест)**: Сложная для понимания логика теста.
  - *Mystery Guest*: Зависимость от внешних файлов/БД, не создаваемых внутри теста.
  - *General Fixture*: Фикстура настраивает избыточные объекты, не нужные для теста.
  - *Eager Test*: Тест проверяет несколько независимых методов или функций сразу.
- **Flaky Test (Нестабильный тест)**: Тест дает случайный результат при неизменном коде. Причины: гонки потоков, системное время, побочные эффекты от общей базы данных.
- **Slow Test (Медленный тест)**: Задерживает цикл обратной связи, отучает запускать тесты локально.
- **Hard-to-Test Code**: Сигнализирует о высокой связанности кода и нарушении принципов SOLID.

### 5.2. Управление фикстурами (Test Fixtures)
- **Transient Fresh Fixture**: Фикстура создается заново для каждого теста и очищается в teardown. Исключает взаимное влияние тестов, но работает медленнее.
- **Shared Fixture**: Инициализируется один раз для группы тестов (модуль/сессия). Экономит время, но создает риск побочных эффектов.
- **Persistent Fresh Fixture**: Создается в стороннем хранилище (БД) и требует обязательной очистки после каждого теста.

### 5.3. Классификация тестовых заглушек (Test Doubles)
- **Fake (Подделка)**. Упрощенная рабочая реализация бизнес-логики (например, in-memory база данных SQLite).
- **Stub (Заглушка)**. Возвращает жестко закодированные ответы на вызовы методов без проверки аргументов.
- **Spy (Шпион)**. Оборачивает реальный объект и записывает параметры вызовов методов для последующей проверки в блоке Assert.
- **Mock (Имитация)**. Объект с преднастроенными ожиданиями вызовов, проверяющий правильность аргументов и порядок вызовов самостоятельно.

### 5.4. Примеры реализации заглушек на Python
```python
# Класс для тестирования
class OrderService:
    def __init__(self, gateway, notifier):
        self.gateway = gateway
        self.notifier = notifier

    def process(self, order_id, amount, email):
        status = self.gateway.charge(order_id, amount)
        if status == "success":
            self.notifier.send(email, "Success")
            return True
        return False

# STUB (фиксированный ответ)
class StubGateway:
    def charge(self, order_id, amount):
        return "success"

# SPY (запись вызовов)
class SpyNotifier:
    def __init__(self):
        self.calls = []
    def send(self, email, msg):
        self.calls.append((email, msg))

def test_order_service():
    gateway = StubGateway()
    notifier = SpyNotifier()
    service = OrderService(gateway, notifier)
    
    assert service.process("id1", 100, "a@b.com") is True
    assert len(notifier.calls) == 1
    assert notifier.calls[0][0] == "a@b.com"
```

---

## 6. Проектирование тестов и критерии адекватности (Effective Software Testing)

Позволяет находить критические дефекты с использованием математических и структурных методов.

### 6.1. Граничные значения (BVA) и эквивалентные классы (EP)
- **Equivalence Partitioning (EP)**: Входные данные делятся на диапазоны, где поведение системы одинаково. Из каждого диапазона берется одно тестовое значение.
- **Boundary Value Analysis (BVA)**: Тестирование точек на границах диапазонов (чуть меньше, граница, чуть больше), где чаще всего совершаются ошибки.

*Пример*: Возрастной диапазон $[18, 65]$.
- Классы: $<18$ (невалидный), $18-65$ (валидный), $>65$ (невалидный).
- Точки BVA: $17$, $18$, $19$ и $64$, $65$, $66$.

### 6.2. Структурное тестирование (MC/DC, Path Coverage)
- **Path Coverage**: Покрытие всех возможных независимых путей выполнения программы.
- **MC/DC (Modified Condition/Decision Coverage)**: Требует проверки каждого условия в сложном решении независимо от других. Обязателен в критически важных системах.

Достижение MC/DC для решения `Decision = (A or B) and C`:

| Тест | A | B | C | Decision | Назначение |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2 | 0 | 0 | 1 | 0 | Базовый тест |
| 3 | 0 | 1 | 0 | 0 | Показывает влияние C (сравнить с 4) |
| 4 | 0 | 1 | 1 | 1 | Показывает влияние B (сравнить с 2) |
| 6 | 1 | 0 | 1 | 1 | Показывает влияние A (сравнить с 2) |

Набор из тестов 2, 3, 4, 6 полностью покрывает критерий MC/DC, заменяя полный перебор из 8 комбинаций.
- Влияние A: Тест 2 vs 6 (B=0, C=1 константы, A меняется с 0 на 1, результат меняется с 0 на 1).
- Влияние B: Тест 2 vs 4 (A=0, C=1 константы, B меняется с 0 на 1, результат меняется с 0 на 1).
- Влияние C: Тест 3 vs 4 (A=0, B=1 константы, C меняется с 0 на 1, результат меняется с 0 на 1).

### 6.3. Критерии адекватности тестирования
- **Покрытие кода**: процент покрытия строк и ветвей (Statement & Branch coverage).
- **Мутационное покрытие**: процент убитых мутантов.
- **Покрытие требований**: трассируемость тестов на бизнес-требования.

---

## 7. Исследовательское тестирование (Exploratory Testing / Explore It!)

Подход объединяет изучение системы, проектирование тестов и их выполнение в один процесс.

### 7.1. Исследовательские хартии (Test Charters)
Определяют цели и границы проверки без пошаговых сценариев.
Шаблон: `Исследовать [цель] с помощью [ресурсы] для обнаружения [информация]`.
*Пример*: `Исследовать форму оплаты с помощью эмуляции разрывов связи для обнаружения дублирующихся списаний`.

### 7.2. Управление на основе сессий (SBTM)
SBTM структурирует исследовательское тестирование во времени:
- **Длительность**: Короткие (30-45 мин), Средние (60-90 мин), Длинные (120-180 мин) сессии с жестким ограничением времени (timeboxing).
- **Дебрифинг (PROOF)**:
  - **P**ast: Выполненные действия.
  - **R**esults: Найденные баги и артефакты.
  - **O**bstacles: Проблемы со стендом или тестовыми данными.
  - **O**utlook: Планы на следующие проверки.
  - **F**eelings: Оценка стабильности продукта.

### 7.3. Эвристики исследовательского тестирования
- **Goldilocks (Три медведя)**: Проверка значений "слишком мало" (пусто), "слишком много" (10 ГБ файл) и "в самый раз" (валидные данные).
- **CRUD**: Проверка жизненного цикла сущностей.
- **Galumphing**: Намеренное усложнение пользовательских путей и обход стандартных воронок.
- **Force Multipliers**: Стресс-факторы среды (отключение интернета, нехватка RAM/CPU).

---

## 8. Глубокое погружение в pytest

pytest - основной инструмент тестирования в экосистеме Python.

### 8.1. Фикстуры и их области видимости (Scopes)
Фикстуры обеспечивают подготовку окружения и очистку. Scopes: `function` (по умолчанию), `class`, `module`, `session`.
Использование `yield` гарантирует очистку после завершения теста:
```python
import pytest
@pytest.fixture(scope="module")
def db_connection():
    conn = establish_connection()
    yield conn
    conn.close()
```

### 8.2. Параллельное выполнение тестов (pytest-xdist)
При `pytest -n auto` тесты идут параллельно. Для предотвращения конфликтов в БД используются файловые блокировки:
```python
import pytest
from filelock import FileLock
@pytest.fixture(scope="session", autouse=True)
def setup_database(tmp_path_factory, worker_id):
    if worker_id == "master":
        run_migrations()
        yield
        return
    root_tmp_dir = tmp_path_factory.getbasetemp().parent
    fn = root_tmp_dir / "db_setup.lock"
    with FileLock(str(fn)):
        if not (root_tmp_dir / "db_setup.done").exists():
            run_migrations()
            (root_tmp_dir / "db_setup.done").write_text("done")
    yield
```

### 8.3. Декоратор parametrize
Запускает один тест с разными входными данными:
```python
@pytest.mark.parametrize("val, expected", [(1, 2), (5, 6)], ids=["small", "medium"])
def test_increment(val, expected):
    assert val + 1 == expected
```

### 8.4. Структура conftest.py
Используется для автоимпорта фикстур и настройки конфигурации:
```python
# conftest.py
import pytest
def pytest_addoption(parser):
    parser.addoption("--runslow", action="store_true", default=False)
def pytest_configure(config):
    config.addinivalue_line("markers", "slow: slow test")
```

### 8.5. Mock vs Monkeypatch
- `monkeypatch`: Встроенный механизм для простой замены переменных окружения, атрибутов.
- `unittest.mock` (`MagicMock`, `patch`): Для проверки вызовов методов, аргументов.
```python
def test_env(monkeypatch):
    monkeypatch.setenv("DB_URL", "sqlite://")
    assert get_db_url() == "sqlite://"
```

### 8.6. Асинхронное тестирование (pytest-asyncio)
```python
import pytest
pytestmark = pytest.mark.asyncio
async def test_async_fetch():
    result = await fetch_data()
    assert result == "data"
```

### 8.7. Настройка покрытия (Coverage)
Покрытие ветвей (Branch Coverage) настраивается в `.coveragerc`:
```ini
[run]
branch = True
source = app
```
Запуск: `pytest --cov=app --cov-report=html`.

---

## 9. Тестирование на TypeScript: Jest и Vitest

### 9.1. Структура describe-it-test и жизненный цикл
```typescript
describe("UserManager", () => {
    beforeAll(() => { /* Инициализация */ });
    beforeEach(() => { /* Подготовка */ });
    afterEach(() => { /* Очистка */ });
    it("should create user", () => { /* Тест */ });
});
```

### 9.2. Стратегии мока: jest.fn() vs jest.spyOn() vs jest.mock()
- `jest.fn()`: Создает изолированную заглушку функции.
- `jest.spyOn()`: Оборачивает существующий метод объекта с отслеживанием вызовов.
- `jest.mock()`: Подменяет целый модуль.

Пример мока модуля в `src/__mocks__/stripe.ts`:
```typescript
export const stripe = {
    charges: { create: jest.fn().mockResolvedValue({ id: 'ch_1', status: 'succeeded' }) }
};
export default stripe;
```
Использование:
```typescript
jest.mock('stripe');
import stripe from 'stripe';
test('payment', async () => {
    await processPayment('u1', 100);
    expect(stripe.charges.create).toHaveBeenCalledWith(expect.objectContaining({ amount: 100 }));
});
```

### 9.3. Snapshot-тестирование
- *Польза*: Сохранение и проверка структуры данных, разметки, автогенерируемых конфигов.
- *Вред*: Частые изменения интерфейса приводят к слепому обновлению снимков (`jest -u`), маскирующему баги.

### 9.4. React Testing Library (RTL)
Ориентировано на поведение пользователя. Приоритет локаторов: `getByRole` (доступность), `getByLabelText`, `getByPlaceholderText`, `getByText`, `getByTestId`.
Используйте `@testing-library/user-event` вместо `fireEvent` для эмуляции полных сценариев взаимодействия (фокус, клик).
```typescript
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
test('submits form', async () => {
    const user = userEvent.setup();
    render(<LoginForm onSubmit={handleSubmit} />);
    await user.type(screen.getByRole('textbox', { name: /email/i }), 'a@b.com');
    await user.click(screen.getByRole('button', { name: /submit/i }));
    expect(handleSubmit).toHaveBeenCalled();
});
```

---

## 10. Сквозное тестирование (Playwright E2E)

### 10.1. Page Object Model (POM)
Изолирует локаторы элементов интерфейса от логики сценариев.
```typescript
import { Page, Locator } from '@playwright/test';
export class LoginPage {
    private readonly page: Page;
    private readonly username: Locator;
    private readonly submit: Locator;
    constructor(page: Page) {
        this.page = page;
        this.username = page.locator('input[name="user"]');
        this.submit = page.locator('button[type="submit"]');
    }
    async login(user: string) {
        await this.username.fill(user);
        await this.submit.click();
    }
}
```

### 10.2. Авторизация через Storage State
Вход выполняется один раз, куки и локальное хранилище сохраняются в JSON:
```typescript
// global-setup.ts
import { chromium, FullConfig } from '@playwright/test';
async function globalSetup(config: FullConfig) {
    const browser = await chromium.launch();
    const page = await browser.newPage();
    await page.goto('https://example.com/login');
    await page.fill('input[name="user"]', 'admin');
    await page.click('button[type="submit"]');
    await page.context().storageState({ path: 'state.json' });
    await browser.close();
}
export default globalSetup;
```
В файле `playwright.config.ts` подключается через `use: { storageState: 'state.json' }`.

### 10.3. Визуальное регрессионное тестирование
Сравнение скриншотов с эталоном с маскированием динамических блоков:
```typescript
test('visual check', async ({ page }) => {
    await page.goto('https://example.com');
    await expect(page).toHaveScreenshot('landing.png', {
        maxDiffPixels: 100,
        threshold: 0.2,
        mask: [page.locator('.clock')]
    });
});
```

### 10.4. Перехват сети (Network Interception)
```typescript
test('mocks API', async ({ page }) => {
    await page.route('**/api/v1/data', async (route) => {
        await route.fulfill({ status: 200, body: JSON.stringify({ val: 'mocked' }) });
    });
    await page.goto('https://example.com/dash');
    await expect(page.locator('.data')).toHaveText('mocked');
});
```

### 10.5. Несколько браузерных контекстов
Полезно для проверки сценариев взаимодействия в реальном времени (чаты, документы):
```typescript
test('chat message', async ({ browser }) => {
    const pageA = await (await browser.newContext()).newPage();
    const pageB = await (await browser.newContext()).newPage();
    await pageA.goto('https://example.com/chat');
    await pageB.goto('https://example.com/chat');
    await pageA.fill('.input', 'Hello');
    await pageA.click('.send');
    await expect(pageB.locator('.list')).toContainText('Hello');
});
```

### 10.6. CI и шардирование тестов
Распараллеливание тестов в CI: `npx playwright test --shard=1/3`.

---

## 11. Паттерны интеграционного тестирования

### 11.1. Управление тестовой базой данных
1. **Миграции**: Накатываются один раз перед запуском тестов.
2. **Сидирование (Seeding)**: Заполнение статическими справочниками.
3. **Очистка (Teardown)**: Использование транзакций с откатом (`ROLLBACK` после каждого теста) или полная очистка (`TRUNCATE` таблиц).

### 11.2. Использование Testcontainers
Запуск реальных зависимостей (баз данных, очередей) в Docker во время тестов:
```python
from testcontainers.postgres import PostgresContainer
import psycopg2
def test_db_insert():
    with PostgresContainer("postgres:15-alpine") as pg:
        conn = psycopg2.connect(
            host=pg.get_container_host_ip(),
            port=pg.get_exposed_port(5432),
            user=pg.username,
            password=pg.password,
            database=pg.dbname
        )
        cursor = conn.cursor()
        cursor.execute("CREATE TABLE t (id SERIAL, name VARCHAR);")
        cursor.execute("INSERT INTO t (name) VALUES ('Alice');")
        cursor.execute("SELECT name FROM t;")
        assert cursor.fetchone()[0] == 'Alice'
        conn.close()
```

### 11.3. Паттерн Фабрики для тестовых данных
Генерация тестовых сущностей в кодовой базе:
```python
import factory
from myapp.models import User
class UserFactory(factory.Factory):
    class Meta:
        model = User
    id = factory.Sequence(lambda n: n)
    name = factory.Faker("name")
    role = "user"
```

---

## 12. Нагрузочное тестирование с k6

k6 позволяет писать тесты производительности на JavaScript и задавать профили нагрузки.

### 12.1. Виртуальные пользователи (VUs) и стадии (Stages)
```javascript
import http from 'k6/http';
import { check, sleep } from 'k6';
export const options = {
    stages: [
        { duration: '30s', target: 50 }, // Ramp-up
        { duration: '1m', target: 50 },  // Steady
        { duration: '30s', target: 0 },  // Ramp-down
    ],
    thresholds: {
        http_req_duration: ['p(95)<200'], // 95% запросов быстрее 200 мс
        http_req_failed: ['rate<0.01'],   // ошибок < 1%
    },
};
export default function () {
    const res = http.post('https://test-api.example.com/v1/auth', JSON.stringify({ email: 'a@b.com' }));
    check(res, { 'status is 200': (r) => r.status === 200 });
    sleep(1);
}
```

---

## 13. Мутационное тестирование

Мутационное тестирование оценивает качество тестов путем внесения небольших изменений (мутаций) в продуктовый код.
- **Принцип**: Если после изменения оператора (`>` на `>=`, `+` на `-`) тесты падают, мутант убит (Mutant Killed). Если тесты проходят успешно, мутант выжил (Mutant Survived), что указывает на недостаточную чувствительность тестов.
- **Инструменты**: `pitest` (Java), `mutmut` (Python).

Пример мутации:
Код реализации:
```python
def is_adult(age):
    return age >= 18
```
Мутант изменяет код на:
```python
def is_adult(age):
    return age > 18
```
Если тесты проверяли только возраст 10 и 20 лет, они пройдут в обоих случаях (мутант выживет). Для убийства мутанта необходим тест пограничного состояния (возраст 18).

---

## 14. Разработка через тестирование (TDD)

TDD - дисциплинированный подход к проектированию ПО, где тесты пишутся до реализации.

### 14.1. Цикл Red-Green-Refactor
1. **Red**: Написание минимального теста, проверяющего отсутствующую логику. Тест должен завершиться ошибкой.
2. **Green**: Написание минимально необходимого продуктового кода для успешного прохождения теста.
3. **Refactor**: Оптимизация структуры написанного кода без изменения его внешнего поведения при сохранении зеленого статуса тестов.

### 14.2. Тест как спецификация
Тестировать необходимо публичный контракт модуля (поведение), избегая проверок приватных методов и внутреннего состояния, что предотвращает хрупкость тестов при рефакторинге.
*Когда TDD неэффективно*: при исследовательском прототипировании (Spike), интеграции со сторонними нестабильными сервисами и написании простого CRUD-кода.

---

## 15. Ворота качества (Quality Gates) в CI/CD

Quality Gates блокируют автоматический релиз и слияние кода при несоответствии установленным метрикам.

### 15.1. Компоненты ворот качества
- Минимальный процент тестового покрытия (например, Branch Coverage > 80%).
- Прохождение статического анализа и линтинга без ошибок (ESLint, flake8, mypy).
- Отсутствие критических уязвимостей безопасности (Bandit, GitGuardian).
- Соблюдение бюджета производительности (Performance Budget).

### 15.2. Пример конфигурации шага CI (GitHub Actions)
```yaml
name: Quality Gate
on: [push, pull_request]
jobs:
  validate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - name: Set up Python
        uses: actions/setup-python@v4
        with:
          python-version: '3.11'
      - name: Install dependencies
        run: |
          pip install uv
          uv pip install -r requirements.txt
      - name: Run Linter
        run: flake8 app/
      - name: Run Security Scan
        run: bandit -r app/
      - name: Run Tests with Coverage Check
        run: |
          pytest --cov=app --cov-fail-under=80
```

---

## 16. Итоговый чек-лист обеспечения качества

- [ ] Тесты покрывают основные сценарии использования (Use Cases) и граничные условия.
- [ ] Все внешние API изолированы с помощью контрактных тестов (Pact) или перехвата сети (Playwright route).
- [ ] Интеграционные тесты используют Testcontainers для работы с реальными БД и очередями.
- [ ] В кодовой базе отсутствуют хрупкие тесты, завязанные на приватные методы.
- [ ] Настроен линтинг, статический анализ типов и сканирование безопасности в CI.
- [ ] Мутационное тестирование запущено для критически важных модулей бизнес-логики.
- [ ] Покрытие логических решений удовлетворяет критериям MC/DC для особо важных участков кода.
- [ ] Исследовательские сессии проводятся регулярно в соответствии с хартией тестирования и SBTM.
- [ ] Классификация тестов соответствует модели Google (Small, Medium, Large) с соблюдением ограничений на сетевой и файловый доступ.
- [ ] Спецификации на примерах согласованы со всеми участниками процесса Three Amigos и оформлены в формате исполняемых тестов (Living Documentation).
